namespace Accessors;
/*
 *   Responsible for persisting and retrieving leaderboard data, such as 
 *   user wins in each game.
 */
public class LeaderboardAccessor
{
    /*
     *  Adds one win for a user in the given game
     */
    public async Task RecordWinAsync(int userId, string gameName, string connectionString)
    {
        // The locks make a second win at the same moment wait, so it doesn't add a duplicate row
        var query = @"
                UPDATE l SET Wins = l.Wins + 1
                FROM Leaderboards l WITH (UPDLOCK, HOLDLOCK)
                INNER JOIN Games g ON g.GameId = l.GameId
                WHERE l.UserId = @UserId AND g.GameName = @GameName;

                IF @@ROWCOUNT = 0
                    INSERT INTO Leaderboards (UserId, GameId, Wins)
                    SELECT @UserId, GameId, 1 FROM Games WHERE GameName = @GameName;";
        var parameters = new Dictionary<string, object>
        {
            {"@UserId", userId},
            {"@GameName", gameName}
        };

        await DatabaseUtilities.ExecuteNonQueryAsync(query, parameters, connectionString);
    }

    /*
     *  Grabs the top 5 players of each game to use on leaderboard in frontend
     */
    public async Task<List<Dictionary<string, object>>> GrabLeaderboardDataAsync(string connectionString)
    {
        var query = @"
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
                ORDER BY GameName, Place";

        return await DatabaseUtilities.ExecuteQueryAsync(query, null, connectionString);
    }
}
