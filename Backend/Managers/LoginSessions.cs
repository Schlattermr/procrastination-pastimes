using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace Managers;

/// <summary>
/// The logins that are still valid. A session cookie only works while its id is in here, so a copied cookie
/// stops working when its owner logs out. Kept in memory: restarting the API logs everyone out.
/// </summary>
public class LoginSessions(TimeProvider time)
{
    public static readonly TimeSpan IdleLimit = TimeSpan.FromHours(8);

    private readonly ConcurrentDictionary<string, DateTimeOffset> lastUsed = new();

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
        lastUsed[newId] = time.GetUtcNow();
        return newId;
    }

    /// <summary>Whether this login is still valid. If it is, its idle time starts over.</summary>
    public bool Use(string? id) =>
        // TryUpdate, so a request that arrives during logout can't bring the session back
        id != null && lastUsed.TryGetValue(id, out var used) && !HasExpired(used)
        && (lastUsed.TryUpdate(id, time.GetUtcNow(), used) || lastUsed.ContainsKey(id));

    public void End(string? id)
    {
        if (id != null)
        {
            lastUsed.TryRemove(id, out _);
        }
    }

    private bool HasExpired(DateTimeOffset used) => time.GetUtcNow() - used > IdleLimit;
}
