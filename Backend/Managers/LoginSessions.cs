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

    private readonly ConcurrentDictionary<string, DateTimeOffset> lastUsed = new(); // By hash
    private DateTimeOffset lastTaken;

    public string Kind => "Login";

    public string Create()
    {
        foreach (var (id, used) in lastUsed)
        {
            if (HasExpired(used))
            {
                lastUsed.TryRemove(id, out _);
            }
        }

        var newId = RandomNumberGenerator.GetHexString(32);
        lastUsed[Hash(newId)] = time.GetUtcNow();
        return newId;
    }

    /// <summary>Whether this login is still valid. If it is, its idle time starts over.</summary>
    public bool Use(string? id) =>
        // TryUpdate, so a request that arrives during logout can't bring the session back
        id != null && Hash(id) is var hash && lastUsed.TryGetValue(hash, out var used) && !HasExpired(used)
        && (lastUsed.TryUpdate(hash, time.GetUtcNow(), used) || lastUsed.ContainsKey(hash));

    public void End(string? id)
    {
        if (id != null)
        {
            lastUsed.TryRemove(Hash(id), out _);
        }
    }

    public IReadOnlyList<SavedEntry> TakeUsed()
    {
        var since = lastTaken;
        lastTaken = time.GetUtcNow();
        // The data only changes every ten minutes, which is often enough to save the time
        return lastUsed.Where(entry => entry.Value >= since)
            .Select(entry => new SavedEntry(entry.Key, BitConverter.GetBytes(entry.Value.ToUnixTimeSeconds() / 600))).ToList();
    }

    public bool Contains(string id) => lastUsed.ContainsKey(id);

    public bool Restore(string id, byte[] data, DateTime savedAt)
    {
        var used = new DateTimeOffset(DateTime.SpecifyKind(savedAt, DateTimeKind.Utc));
        return !HasExpired(used) && lastUsed.TryAdd(id, used);
    }

    private static string Hash(string id) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(id)));

    private bool HasExpired(DateTimeOffset used) => time.GetUtcNow() - used > IdleLimit;
}
