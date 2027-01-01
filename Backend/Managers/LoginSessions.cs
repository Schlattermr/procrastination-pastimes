using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;

namespace Managers;

/// <summary>
/// The logins that are still valid. A session cookie only works while its id is in here, so a copied cookie
/// stops working when its owner logs out. Only hashes of the ids are kept, so nobody can log in with what is saved.
/// </summary>
public class LoginSessions(TimeProvider time) : IPersistent
{
    public static readonly TimeSpan IdleLimit = TimeSpan.FromHours(8);

    private readonly ConcurrentDictionary<string, (int UserId, DateTimeOffset LastUsed)> sessions = new(); // By hash
    private DateTimeOffset lastTaken;

    public string Kind => "Login";

    public string Create(int userId)
    {
        foreach (var (id, session) in sessions)
        {
            if (HasExpired(session.LastUsed))
            {
                sessions.TryRemove(id, out _);
            }
        }

        var newId = RandomNumberGenerator.GetHexString(32);
        sessions[Hash(newId)] = (userId, time.GetUtcNow());
        return newId;
    }

    /// <summary>Whether this login is still valid. If it is, its idle time starts over.</summary>
    public bool Use(string? id) =>
        // TryUpdate, so a request that arrives during logout can't bring the session back
        id != null && Hash(id) is var hash && sessions.TryGetValue(hash, out var session) && !HasExpired(session.LastUsed)
        && (sessions.TryUpdate(hash, (session.UserId, time.GetUtcNow()), session) || sessions.ContainsKey(hash));

    public void End(string? id)
    {
        if (id != null)
        {
            sessions.TryRemove(Hash(id), out _);
        }
    }

    /// <summary>Logs a user out on every device</summary>
    public void EndAll(int userId)
    {
        foreach (var (id, session) in sessions)
        {
            if (session.UserId == userId)
            {
                sessions.TryRemove(id, out _);
            }
        }
    }

    public IReadOnlyList<SavedEntry> TakeUsed()
    {
        var since = lastTaken;
        lastTaken = time.GetUtcNow();
        // The data only changes every ten minutes, which is often enough to save the time
        return sessions.Where(entry => entry.Value.LastUsed >= since)
            .Select(entry => new SavedEntry(entry.Key, [.. BitConverter.GetBytes(entry.Value.UserId), .. BitConverter.GetBytes(entry.Value.LastUsed.ToUnixTimeSeconds() / 600)])).ToList();
    }

    public bool Contains(string id) => sessions.ContainsKey(id);

    public bool Restore(string id, byte[] data, DateTime savedAt)
    {
        if (data.Length != sizeof(int) + sizeof(long)) return false; // From before the user was saved with it
        var used = new DateTimeOffset(DateTime.SpecifyKind(savedAt, DateTimeKind.Utc));
        return !HasExpired(used) && sessions.TryAdd(id, (BitConverter.ToInt32(data), used));
    }

    private static string Hash(string id) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(id)));

    private bool HasExpired(DateTimeOffset used) => time.GetUtcNow() - used > IdleLimit;
}
