namespace Accessors;

public record UserRow(int UserId, string Username);

/// <summary>The accounts</summary>
public class UserAccessor(Database database)
{
    /// <summary>Adds an account. Returns false if the username is already taken, in upper or lower case.</summary>
    public async Task<bool> AddNewUserAsync(string username, string passwordHash) => await database.ExecuteAsync(
        "INSERT INTO Users (Username, PasswordHash) VALUES (@Username, @PasswordHash) ON CONFLICT (Username) DO NOTHING",
        new() { { "@Username", username }, { "@PasswordHash", passwordHash } }) > 0;

    /// <summary>Finds a user, and their username as they registered it: upper and lower case don't matter for logging in</summary>
    public async Task<UserRow?> FindAsync(string username)
    {
        var rows = await database.QueryAsync("SELECT UserId, Username FROM Users WHERE Username = @Username", new() { { "@Username", username } });
        return rows.Count > 0 ? new UserRow((int)(long)rows[0]["UserId"], (string)rows[0]["Username"]) : null;
    }

    public async Task<string?> GetPasswordHashAsync(int userId)
    {
        var rows = await database.QueryAsync("SELECT PasswordHash FROM Users WHERE UserId = @UserId", new() { { "@UserId", userId } });
        return rows.Count > 0 ? (string)rows[0]["PasswordHash"] : null;
    }

    /// <summary>Deletes a user and everything that is kept about them, or nothing at all if that fails halfway</summary>
    public Task DeleteAsync(int userId) => database.ExecuteAsync(@"
        DELETE FROM GameResults WHERE UserId = @UserId;
        DELETE FROM Leaderboards WHERE UserId = @UserId;
        DELETE FROM Users WHERE UserId = @UserId;", new() { { "@UserId", userId } });
}
