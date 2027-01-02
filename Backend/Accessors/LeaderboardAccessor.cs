namespace Accessors;

/// <summary>How often each player won each game</summary>
public class LeaderboardAccessor(Database database)
{
    /// <summary>Adds one win for a player in the given game</summary>
    public Task RecordWinAsync(int userId, string gameName) => database.ExecuteAsync(@"
        INSERT INTO Leaderboards (UserId, GameId, Wins)
        SELECT @UserId, GameId, 1 FROM Games WHERE GameName = @GameName
        ON CONFLICT (UserId, GameId) DO UPDATE SET Wins = Wins + 1",
        new() { { "@UserId", userId }, { "@GameName", gameName } });

    /// <summary>The five best players of each game</summary>
    public Task<List<Dictionary<string, object>>> GrabLeaderboardDataAsync() => database.QueryAsync(@"
        SELECT GameName, Username, Wins
        FROM (
            SELECT g.GameName, u.Username, l.Wins,
                ROW_NUMBER() OVER (PARTITION BY g.GameId ORDER BY l.Wins DESC, u.Username) AS Place
            FROM Leaderboards l
            INNER JOIN Users u ON l.UserId = u.UserId
            INNER JOIN Games g ON l.GameId = g.GameId
            WHERE l.Wins > 0
        ) ranked
        WHERE Place <= 5
        ORDER BY GameName, Place");
}
