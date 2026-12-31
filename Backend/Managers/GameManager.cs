using System.Collections.Concurrent;

namespace Managers;

/// <summary>
/// Keeps games in progress in memory. The random id is what gives a browser access to its game.
/// Idle games expire, and the oldest are dropped if there are too many.
/// </summary>
public class GameManager<TGame> : IPersistent where TGame : class, new()
{
    private const int MaxGames = 1000;
    private static readonly TimeSpan IdleLimit = TimeSpan.FromDays(7);

    private readonly ConcurrentDictionary<Guid, (TGame Game, DateTime LastUsed)> games = new();
    private DateTime lastTaken;

    public string Kind => typeof(TGame).Name;

    public (Guid Id, TGame Game) Create() => Add(new TGame());

    public (Guid Id, TGame Game) Add(TGame game)
    {
        foreach (var (id, entry) in games)
        {
            if (DateTime.UtcNow - entry.LastUsed > IdleLimit)
            {
                games.TryRemove(id, out _);
            }
        }

        if (games.Count >= MaxGames)
        {
            games.TryRemove(games.MinBy(pair => pair.Value.LastUsed).Key, out _);
        }

        var newId = Guid.NewGuid();
        games[newId] = (game, DateTime.UtcNow);
        return (newId, game);
    }

    public TGame? Find(Guid id)
    {
        if (!games.TryGetValue(id, out var entry))
        {
            return null;
        }

        games[id] = (entry.Game, DateTime.UtcNow);
        return entry.Game;
    }

    public IReadOnlyList<SavedEntry> TakeUsed()
    {
        var since = lastTaken;
        lastTaken = DateTime.UtcNow;
        var used = new List<SavedEntry>();
        foreach (var (id, entry) in games)
        {
            if (entry.LastUsed < since) continue;
            lock (entry.Game)
            {
                used.Add(new SavedEntry(id.ToString(), Snapshot.Save(entry.Game)));
            }
        }
        return used;
    }

    public bool Contains(string id) => games.ContainsKey(Guid.Parse(id));

    public bool Restore(string id, byte[] data, DateTime savedAt)
    {
        if (DateTime.UtcNow - savedAt > IdleLimit || Snapshot.Load<TGame>(data) is not { } game) return false;
        games[Guid.Parse(id)] = (game, savedAt);
        return true;
    }
}
