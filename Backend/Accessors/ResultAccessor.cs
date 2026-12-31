namespace Accessors;

public record ResultRow(string GameName, bool Won, int? Moves, DateOnly? DailyDate, DateOnly PlayedOn);

/// <summary>Every game that a logged-in player finished, for their record and the daily deal's scores</summary>
public class ResultAccessor
{
    public Task AddAsync(int userId, ResultRow result, string connectionString) => DatabaseUtilities.ExecuteNonQueryAsync(@"
        INSERT INTO GameResults (UserId, GameId, Won, Moves, DailyDate, PlayedOn)
        SELECT @UserId, GameId, @Won, @Moves, @DailyDate, @PlayedOn FROM Games WHERE GameName = @GameName;",
        new()
        {
            { "@UserId", userId },
            { "@GameName", result.GameName },
            { "@Won", result.Won },
            { "@Moves", (object?)result.Moves ?? DBNull.Value },
            { "@DailyDate", (object?)result.DailyDate ?? DBNull.Value },
            { "@PlayedOn", result.PlayedOn }
        }, connectionString);

    /// <summary>A player's results, oldest first</summary>
    public async Task<List<ResultRow>> GetAsync(int userId, string connectionString)
    {
        var rows = await DatabaseUtilities.ExecuteQueryAsync(@"
            SELECT g.GameName, r.Won, r.Moves, r.DailyDate, r.PlayedOn
            FROM GameResults r INNER JOIN Games g ON g.GameId = r.GameId
            WHERE r.UserId = @UserId ORDER BY r.ResultId", new() { { "@UserId", userId } }, connectionString);
        return rows.Select(row => new ResultRow((string)row["GameName"], (bool)row["Won"], row["Moves"] as int?,
            row["DailyDate"] is DateTime daily ? DateOnly.FromDateTime(daily) : null, DateOnly.FromDateTime((DateTime)row["PlayedOn"]))).ToList();
    }

    /// <summary>The names of all games, and how often the player won each according to the leaderboard</summary>
    public async Task<Dictionary<string, int>> GetWinsAsync(int userId, string connectionString)
    {
        var rows = await DatabaseUtilities.ExecuteQueryAsync(@"
            SELECT g.GameName, COALESCE(SUM(l.Wins), 0) AS Wins
            FROM Games g LEFT JOIN Leaderboards l ON l.GameId = g.GameId AND l.UserId = @UserId
            GROUP BY g.GameId, g.GameName ORDER BY g.GameId", new() { { "@UserId", userId } }, connectionString);
        return rows.ToDictionary(row => (string)row["GameName"], row => (int)row["Wins"]);
    }

    /// <summary>The five players who won the daily deal in the fewest moves</summary>
    public Task<List<Dictionary<string, object>>> GetDailyScoresAsync(DateOnly day, string connectionString) => DatabaseUtilities.ExecuteQueryAsync(@"
        SELECT TOP 5 u.Username AS username, MIN(r.Moves) AS moves
        FROM GameResults r INNER JOIN Users u ON u.UserId = r.UserId
        WHERE r.DailyDate = @Day AND r.Won = 1
        GROUP BY u.UserId, u.Username ORDER BY moves, MIN(r.ResultId)", new() { { "@Day", day } }, connectionString);
}
