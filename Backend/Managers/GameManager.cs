using System.Collections.Concurrent;

namespace Managers;

/// <summary>
/// Keeps games in progress in memory. The random id is what gives a browser access to its game.
/// Idle games expire, and the oldest are dropped if there are too many.
/// </summary>
public class GameManager<TGame> where TGame : class, new()
{
    private const int MaxGames = 1000;
    private static readonly TimeSpan IdleLimit = TimeSpan.FromHours(6);

    private readonly ConcurrentDictionary<Guid, (TGame Game, DateTime LastUsed)> games = new();

    public (Guid Id, TGame Game) Create()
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
        var game = new TGame();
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
}
