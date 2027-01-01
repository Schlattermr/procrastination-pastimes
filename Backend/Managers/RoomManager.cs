using System.Security.Cryptography;
using Engines;

namespace Managers;

/// <summary>
/// Keeps one game's rooms in memory. Idle rooms expire, and the oldest is dropped if there are too many.
/// </summary>
public class RoomManager<TGame> : IPersistent where TGame : class, ITableGame<TGame>
{
    private const int MaxRooms = 5000; // For each game. Anyone playing in a room that is dropped loses their game, so leave plenty.
    private const string CodeLetters = "ABCDEFGHJKMNPQRSTUVWXYZ"; // Without I, L and O, which look like digits
    private static readonly TimeSpan IdleLimit = TimeSpan.FromHours(6);

    private readonly Dictionary<string, GameRoom<TGame>> rooms = [];
    private readonly Lock roomsLock = new();
    private DateTime lastTaken;

    public string Kind => typeof(TGame).Name;

    public GameRoom<TGame> Create(bool isSolo)
    {
        lock (roomsLock)
        {
            foreach (var idle in rooms.Values.Where(room => DateTime.UtcNow - room.LastUsed > IdleLimit).ToList())
            {
                rooms.Remove(idle.Code);
            }

            if (rooms.Count >= MaxRooms)
            {
                rooms.Remove(rooms.Values.MinBy(room => room.LastUsed)!.Code);
            }

            string code;
            do
            {
                code = RandomNumberGenerator.GetString(CodeLetters, 4);
            } while (rooms.ContainsKey(code));

            return rooms[code] = new GameRoom<TGame>(code, isSolo);
        }
    }

    public GameRoom<TGame>? Find(string code)
    {
        lock (roomsLock)
        {
            return rooms.GetValueOrDefault(code.Trim().ToUpperInvariant());
        }
    }

    public IReadOnlyList<SavedEntry> TakeUsed()
    {
        List<GameRoom<TGame>> used;
        lock (roomsLock)
        {
            used = rooms.Values.Where(room => room.LastUsed >= lastTaken).ToList();
            lastTaken = DateTime.UtcNow;
        }

        return used.Select(room =>
        {
            lock (room)
            {
                return new SavedEntry(room.Code, Snapshot.Save(room));
            }
        }).ToList();
    }

    public bool Contains(string id)
    {
        lock (roomsLock)
        {
            return rooms.ContainsKey(id);
        }
    }

    public bool Restore(string id, byte[] data, DateTime savedAt)
    {
        if (DateTime.UtcNow - savedAt > IdleLimit || Snapshot.Load<GameRoom<TGame>>(data) is not { } room) return false;
        room.Resume(savedAt);
        lock (roomsLock)
        {
            rooms[id] = room;
        }
        return true;
    }
}
