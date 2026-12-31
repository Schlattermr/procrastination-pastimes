using System.Security.Cryptography;

namespace Managers;

/// <summary>
/// Keeps Standoff rooms in memory. Idle rooms expire, and the oldest is dropped if there are too many.
/// </summary>
public class StandoffRoomManager
{
    private const int MaxRooms = 500;
    private const string CodeLetters = "ABCDEFGHJKMNPQRSTUVWXYZ"; // Without I, L and O, which look like digits
    private static readonly TimeSpan IdleLimit = TimeSpan.FromHours(6);

    private readonly Dictionary<string, StandoffRoom> rooms = [];
    private readonly Lock roomsLock = new();

    public StandoffRoom Create(bool isSolo)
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

            return rooms[code] = new StandoffRoom(code, isSolo);
        }
    }

    public StandoffRoom? Find(string code)
    {
        lock (roomsLock)
        {
            return rooms.GetValueOrDefault(code.Trim().ToUpperInvariant());
        }
    }
}
