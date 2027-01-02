using System.Globalization;

namespace Accessors;

public record ResultRow(string GameName, bool Won, int? Moves, DateOnly? DailyDate, DateOnly PlayedOn);

/// <summary>Every game that a logged-in player finished, for their record and the daily deal's scores</summary>
public class ResultAccessor(Database database)
{
    public Task AddAsync(int userId, ResultRow result) => database.ExecuteAsync(@"
        INSERT INTO GameResults (UserId, GameId, Won, Moves, DailyDate, PlayedOn)
        SELECT @UserId, GameId, @Won, @Moves, @DailyDate, @PlayedOn FROM Games WHERE GameName = @GameName",
        new()
        {
            { "@UserId", userId },
            { "@GameName", result.GameName },
            { "@Won", result.Won },
            { "@Moves", (object?)result.Moves ?? DBNull.Value },
            { "@DailyDate", (object?)result.DailyDate ?? DBNull.Value },
            { "@PlayedOn", result.PlayedOn }
        });

    /// <summary>A player's results, oldest first</summary>
    public async Task<List<ResultRow>> GetAsync(int userId)
    {
        var rows = await database.QueryAsync(@"
            SELECT g.GameName, r.Won, r.Moves, r.DailyDate, r.PlayedOn
            FROM GameResults r INNER JOIN Games g ON g.GameId = r.GameId
            WHERE r.UserId = @UserId ORDER BY r.ResultId", new() { { "@UserId", userId } });
        return rows.Select(row => new ResultRow((string)row["GameName"], (long)row["Won"] != 0, (int?)(row["Moves"] as long?),
            DateOf(row["DailyDate"]), DateOf(row["PlayedOn"])!.Value)).ToList();
    }

    /// <summary>The names of all games, and how often the player won each according to the leaderboard</summary>
    public async Task<Dictionary<string, int>> GetWinsAsync(int userId)
    {
        var rows = await database.QueryAsync(@"
            SELECT g.GameName, COALESCE(l.Wins, 0) AS Wins
            FROM Games g LEFT JOIN Leaderboards l ON l.GameId = g.GameId AND l.UserId = @UserId
            ORDER BY g.GameId", new() { { "@UserId", userId } });
        return rows.ToDictionary(row => (string)row["GameName"], row => (int)(long)row["Wins"]);
    }

    /// <summary>The five players who won the daily deal in the fewest moves</summary>
    public Task<List<Dictionary<string, object>>> GetDailyScoresAsync(DateOnly day) => database.QueryAsync(@"
        SELECT u.Username AS username, MIN(r.Moves) AS moves
        FROM GameResults r INNER JOIN Users u ON u.UserId = r.UserId
        WHERE r.DailyDate = @Day AND r.Won = 1
        GROUP BY u.UserId, u.Username ORDER BY MIN(r.Moves), MIN(r.ResultId) LIMIT 5", new() { { "@Day", day } });

    private static DateOnly? DateOf(object value) => value is string text ? DateOnly.ParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture) : null;
}
