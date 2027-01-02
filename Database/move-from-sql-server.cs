// Copies accounts, wins and results from the SQL Server database this project used before. Run it once, with the API stopped:
//   dotnet run Database/move-from-sql-server.cs
// The old database is only read. If it isn't "Arcade" in LocalDB, put its connection string behind "--". Set DatabaseFile
// first if the API uses it. Logins and games in progress don't come along.
#:package Microsoft.Data.SqlClient@7.1.2
#:project ../Backend/Accessors/Accessors.csproj
#:property RestorePackagesWithLockFile=false
#:property PublishAot=false
#:property NoWarn=$(NoWarn);CA2100
using Accessors;
using Microsoft.Data.SqlClient;

var source = args.Length > 0 ? args[0] : @"Server=(localdb)\MSSQLLocalDB;Database=Arcade;Integrated Security=True";
using var target = new Database(Environment.GetEnvironmentVariable("DatabaseFile") is { Length: > 0 } file ? file : Database.DefaultFile);
await target.CreateAsync();
if ((await target.QueryAsync("SELECT 1 FROM Users LIMIT 1")).Count > 0)
{
    Console.Error.WriteLine($"{target.File} already has accounts, so nothing was copied.");
    return 1;
}

await using var connection = new SqlConnection(source);
await connection.OpenAsync();

// Some games had other names before
const string Name = "CASE g.GameName WHEN 'Connect Four' THEN 'Connect 4' WHEN 'Four in a Row' THEN 'Connect 4' WHEN 'Hidden Fleet' THEN 'Battleship' WHEN 'House of Anderson' THEN 'Anderson UNO' ELSE g.GameName END";
var users = await ReadAsync("SELECT UserId AS [@UserId], Username AS [@Username], PasswordHash AS [@PasswordHash] FROM Users");
var wins = await ReadAsync($@"SELECT l.UserId AS [@UserId], {Name} AS [@GameName], SUM(l.Wins) AS [@Wins]
    FROM Leaderboards l INNER JOIN Games g ON g.GameId = l.GameId WHERE l.Wins > 0 AND l.UserId IS NOT NULL GROUP BY l.UserId, {Name}");
var hasResults = (await ReadAsync("SELECT 1 AS [@Yes] WHERE OBJECT_ID('GameResults') IS NOT NULL")).Count > 0;
var results = !hasResults ? [] : await ReadAsync($@"SELECT r.UserId AS [@UserId], {Name} AS [@GameName], r.Won AS [@Won], r.Moves AS [@Moves],
    CONVERT(CHAR(10), r.DailyDate, 23) AS [@DailyDate], CONVERT(CHAR(10), r.PlayedOn, 23) AS [@PlayedOn]
    FROM GameResults r INNER JOIN Games g ON g.GameId = r.GameId ORDER BY r.ResultId");

try
{
    await target.ExecuteManyAsync("INSERT INTO Users (UserId, Username, PasswordHash) VALUES (@UserId, @Username, @PasswordHash)", users);
    var copiedWins = await target.ExecuteManyAsync("INSERT INTO Leaderboards (UserId, GameId, Wins) SELECT @UserId, GameId, @Wins FROM Games WHERE GameName = @GameName", wins);
    var copiedResults = await target.ExecuteManyAsync(@"INSERT INTO GameResults (UserId, GameId, Won, Moves, DailyDate, PlayedOn)
        SELECT @UserId, GameId, @Won, @Moves, @DailyDate, @PlayedOn FROM Games WHERE GameName = @GameName", results);
    if (copiedWins != wins.Count || copiedResults != results.Count) throw new InvalidOperationException("The old database has a game that this version doesn't know.");
}
catch
{
    // It had no accounts before, so this leaves it as it was
    await target.ExecuteAsync("DELETE FROM GameResults; DELETE FROM Leaderboards; DELETE FROM Users;");
    throw;
}

Console.WriteLine($"Copied {users.Count} accounts, the wins of {wins.Count} leaderboard rows and {results.Count} results to {target.File}");
return 0;

async Task<List<Dictionary<string, object>>> ReadAsync(string query)
{
    await using var command = new SqlCommand(query, connection);
    await using var reader = await command.ExecuteReaderAsync();
    var rows = new List<Dictionary<string, object>>();
    while (await reader.ReadAsync()) rows.Add(Enumerable.Range(0, reader.FieldCount).ToDictionary(reader.GetName, reader.GetValue));
    return rows;
}
