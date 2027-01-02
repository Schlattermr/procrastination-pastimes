using System.Diagnostics;
using System.Security.Cryptography;
using Accessors;
using Managers;

namespace BackendAPI.Services;

/// <summary>
/// Copies games in progress and logins to the database every other second, and loads them when the API starts.
/// Without a working database the games can still be played; they just don't survive a restart.
/// </summary>
public class GameSaver(IEnumerable<IPersistent> stores, SavedGameAccessor accessor, ILogger<GameSaver> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(2);

    private readonly Dictionary<(IPersistent Store, string Id), string> saved = []; // Hashes of what is in the database
    private readonly Dictionary<(IPersistent Store, string Id), byte[]> waiting = []; // Still to be saved
    private bool isFailing;

    // The first request has to find its game, so load them before the API starts listening
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            var unreadable = (await accessor.LoadAllAsync()).Where(row => !Restore(row)).Select(row => (row.Kind, row.Id)).ToList();
            if (unreadable.Count > 0) await accessor.DeleteAsync(unreadable);
            logger.LogInformation("Restored {Count} games and logins", saved.Count);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Couldn't load saved games.");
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
        try
        {
            foreach (var store in stores)
            {
                foreach (var (id, data) in store.TakeUsed())
                {
                    if (saved.GetValueOrDefault((store, id)) != Hash(data)) waiting[(store, id)] = data;
                    else waiting.Remove((store, id));
                }
            }

            // All at once, because every transaction is a write to the disk
            var changed = waiting.Where(entry => entry.Key.Store.Contains(entry.Key.Id)).ToList();
            if (changed.Count > 0) await accessor.SaveAsync(changed.Select(entry => new SavedGameRow(entry.Key.Store.Kind, entry.Key.Id, entry.Value, DateTime.UtcNow)));
            foreach (var (key, data) in changed) saved[key] = Hash(data);
            waiting.Clear();

            var gone = saved.Keys.Where(key => !key.Store.Contains(key.Id)).ToList();
            if (gone.Count > 0) await accessor.DeleteAsync(gone.Select(key => (key.Store.Kind, key.Id)));
            foreach (var key in gone) saved.Remove(key);
            isFailing = false;
            logger.LogDebug("Saved {Count} games and logins in {Milliseconds} ms", changed.Count, clock.ElapsedMilliseconds);
        }
        catch (Exception ex)
        {
            if (!isFailing) logger.LogError(ex, "Couldn't save the games in progress. Trying again every {Seconds} seconds.", Interval.TotalSeconds);
            isFailing = true;
        }
    }

    private static string Hash(byte[] data) => Convert.ToHexString(SHA256.HashData(data));
}
