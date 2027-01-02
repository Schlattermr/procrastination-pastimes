using Accessors;

namespace UnitTests;

public sealed class DatabaseTests : IDisposable
{
    private static readonly DateOnly Today = new(2026, 12, 31);

    private readonly string folder = Path.Combine(Path.GetTempPath(), Path.GetRandomFileName());
    private readonly Database database;
    private readonly UserAccessor users;
    private readonly LeaderboardAccessor leaderboard;
    private readonly ResultAccessor results;

    public DatabaseTests()
    {
        database = new Database(Path.Combine(folder, "arcade.db"));
        (users, leaderboard, results) = (new(database), new(database), new(database));
    }

    public void Dispose()
    {
        database.Dispose();
        if (Directory.Exists(folder)) Directory.Delete(folder, recursive: true);
    }

    private async Task<int> AddUserAsync(string name)
    {
        Assert.True(await users.AddNewUserAsync(name, "hash of " + name));
        return (await users.FindAsync(name))!.UserId;
    }

    [Fact]
    public async Task StartingAgainKeepsEverything()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");
        await leaderboard.RecordWinAsync(sam, "Hearts");

        await database.CreateAsync();

        var wins = await results.GetWinsAsync(sam);
        Assert.Equal(1, wins["Hearts"]);
        Assert.Equal("Solitaire", wins.Keys.First());
        Assert.Equal(wins.Count, wins.Keys.Distinct().Count());
    }

    [Theory]
    [InlineData("Four in a Row", "Connect 4")]
    [InlineData("Hidden Fleet", "Battleship")]
    [InlineData("House of Anderson", "Anderson UNO")]
    public async Task RenamedGamesKeepTheirWins(string before, string now)
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");
        await leaderboard.RecordWinAsync(sam, now);
        await database.ExecuteAsync("UPDATE Games SET GameName = @Before WHERE GameName = @Now", new() { ["@Before"] = before, ["@Now"] = now });

        await database.CreateAsync();

        var wins = await results.GetWinsAsync(sam);
        Assert.Equal(1, wins[now]);
        Assert.DoesNotContain(before, wins.Keys);
    }

    [Fact]
    public async Task UsernamesIgnoreUpperAndLowerCase()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");

        Assert.False(await users.AddNewUserAsync("SAM", "other"));
        Assert.Equal(new UserRow(sam, "Sam"), await users.FindAsync("sAM"));
        Assert.Equal("hash of Sam", await users.GetPasswordHashAsync(sam));
        Assert.Null(await users.FindAsync("' OR 1=1 --"));
    }

    [Fact]
    public async Task WinsAtTheSameTimeAllCount()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");

        await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => Task.Run(() => leaderboard.RecordWinAsync(sam, "Poker"))));

        Assert.Equal(50, (await results.GetWinsAsync(sam))["Poker"]);
    }

    [Fact]
    public async Task TheLeaderboardHasTheFiveBest()
    {
        await database.CreateAsync();
        foreach (var number in Enumerable.Range(1, 6))
        {
            var player = await AddUserAsync("player" + number);
            for (var i = 0; i < number; i++) await leaderboard.RecordWinAsync(player, "42");
        }

        var rows = await leaderboard.GrabLeaderboardDataAsync();
        Assert.Equal(["player6", "player5", "player4", "player3", "player2"], rows.Select(row => row["Username"]));
        Assert.Equal(6L, rows[0]["Wins"]);
    }

    [Fact]
    public async Task ResultsComeBackAsTheyWere()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");
        ResultRow[] played = [new("Solitaire", true, 120, Today, Today), new("Hearts", false, null, null, Today.AddDays(1))];
        foreach (var result in played) await results.AddAsync(sam, result);

        Assert.Equal(played, await results.GetAsync(sam));
    }

    [Fact]
    public async Task DailyScoresCountTheFewestMovesOfEachPlayer()
    {
        await database.CreateAsync();
        var (sam, kim) = (await AddUserAsync("Sam"), await AddUserAsync("Kim"));
        foreach (var (player, won, moves, day) in new[] { (sam, true, 150, Today), (sam, true, 110, Today), (kim, true, 130, Today), (kim, false, 5, Today), (kim, true, 6, Today.AddDays(-1)) })
        {
            await results.AddAsync(player, new("Solitaire", won, moves, day, day));
        }

        var scores = await results.GetDailyScoresAsync(Today);
        Assert.Equal([("Sam", 110L), ("Kim", 130L)], scores.Select(row => ((string)row["username"], (long)row["moves"])));
    }

    [Fact]
    public async Task DeletingAnAccountLeavesNothingAndNeverReusesItsId()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");
        await leaderboard.RecordWinAsync(sam, "Hearts");
        await results.AddAsync(sam, new("Hearts", true, null, null, Today));

        await users.DeleteAsync(sam);

        Assert.Null(await users.FindAsync("Sam"));
        Assert.Empty(await leaderboard.GrabLeaderboardDataAsync());
        Assert.Empty(await results.GetAsync(sam));
        Assert.NotEqual(sam, await AddUserAsync("Sam"));
    }

    [Fact]
    public async Task SavedGamesAreReplacedAndDeleted()
    {
        await database.CreateAsync();
        var saved = new SavedGameAccessor(database);
        var now = DateTime.UtcNow;
        await saved.SaveAsync([new("Hearts", "A", [1, 2], now), new("Hearts", "B", [3], now)]);
        await saved.SaveAsync([new("Hearts", "A", [4], now)]);
        await saved.DeleteAsync([("Hearts", "B")]);

        var row = Assert.Single(await saved.LoadAllAsync());
        Assert.Equal(("A", now, DateTimeKind.Utc), (row.Id, row.SavedAt, row.SavedAt.Kind));
        Assert.Equal([4], row.Data);
    }

    [Fact]
    public async Task AFailureHalfwayChangesNothing()
    {
        await database.CreateAsync();
        var sam = await AddUserAsync("Sam");
        await Assert.ThrowsAnyAsync<Exception>(() => database.ExecuteAsync("DELETE FROM Users; INSERT INTO Leaderboards VALUES (999, 1, 1);"));
        Assert.Equal(sam, (await users.FindAsync("Sam"))?.UserId);
    }
}
