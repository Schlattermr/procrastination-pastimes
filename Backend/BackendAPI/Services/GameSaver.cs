using System.Collections.Concurrent;
using System.Diagnostics;
using System.Security.Cryptography;
using Accessors;
using Managers;

namespace BackendAPI.Services;

/// <summary>
/// Copies games in progress and logins to the database every other second, and loads them when the API starts.
/// Without a working database the games can still be played; they just don't survive a restart.
/// </summary>
public class GameSaver(IEnumerable<IPersistent> stores, SavedGameAccessor accessor, IConfiguration configuration, ILogger<GameSaver> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(2);

    private readonly string connectionString = configuration.GetConnectionString("DefaultConnection")!;
    private static readonly ParallelOptions AFewAtOnce = new() { MaxDegreeOfParallelism = 8 };

    private readonly ConcurrentDictionary<(IPersistent Store, string Id), string> saved = []; // Hashes of what is in the database
    private readonly ConcurrentDictionary<(IPersistent Store, string Id), byte[]> waiting = []; // Still to be saved
    private bool isFailing;

    // The first request has to find its game, so load them before the API starts listening
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            foreach (var row in await accessor.LoadAllAsync(connectionString))
            {
                if (!Restore(row)) await accessor.DeleteAsync(row.Kind, row.Id, connectionString);
            }
            logger.LogInformation("Restored {Count} games and logins", saved.Count);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Couldn't load saved games. If the SavedGames table is missing, run Database/updates.sql.");
        }
        await base.StartAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken)) await SaveAsync();
        }
        catch (OperationCanceledException)
        {
            // The API is stopping
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        await base.StopAsync(cancellationToken);
        await SaveAsync();
    }

    private bool Restore(SavedGameRow row)
    {
        try
        {
            if (stores.FirstOrDefault(store => store.Kind == row.Kind) is not { } store || !store.Restore(row.Id, row.Data, row.SavedAt)) return false;
            saved[(store, row.Id)] = Hash(row.Data);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Dropped a saved {Kind} that can't be read", row.Kind);
            return false;
        }
    }

    private async Task SaveAsync()
    {
        var clock = Stopwatch.StartNew();
        var writes = 0;
        try
        {
            foreach (var store in stores)
            {
                foreach (var (id, data) in store.TakeUsed())
                {
                    if (saved.GetValueOrDefault((store, id)) != Hash(data)) waiting[(store, id)] = data;
                    else waiting.TryRemove((store, id), out _);
                }
            }

            await Parallel.ForEachAsync(waiting.ToList(), AFewAtOnce, async (entry, token) =>
            {
                var (key, data) = entry;
                if (key.Store.Contains(key.Id))
                {
                    await accessor.SaveAsync(key.Store.Kind, key.Id, data, connectionString);
                    saved[key] = Hash(data);
                    Interlocked.Increment(ref writes);
                }
                waiting.TryRemove(key, out _);
            });

            await Parallel.ForEachAsync(saved.Keys.Where(key => !key.Store.Contains(key.Id)).ToList(), AFewAtOnce, async (key, token) =>
            {
                await accessor.DeleteAsync(key.Store.Kind, key.Id, connectionString);
                saved.TryRemove(key, out _);
            });
            isFailing = false;
            logger.LogDebug("Saved {Count} games and logins in {Milliseconds} ms", writes, clock.ElapsedMilliseconds);
        }
        catch (Exception ex)
        {
            if (!isFailing) logger.LogError(ex, "Couldn't save the games in progress. Trying again every {Seconds} seconds.", Interval.TotalSeconds);
            isFailing = true;
        }
    }

    private static string Hash(byte[] data) => Convert.ToHexString(SHA256.HashData(data));
}
