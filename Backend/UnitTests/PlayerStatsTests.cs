using Engines;

namespace UnitTests;

public class PlayerStatsTests
{
    private static readonly DateOnly Today = new(2027, 3, 10);
    private static readonly string[] Games = ["Solitaire", "Poker"];

    private static PlayedGame Win(int daysAgo, string game = "Poker", int? moves = null, bool daily = false) =>
        new(game, true, moves, daily ? Today.AddDays(-daysAgo) : null, Today.AddDays(-daysAgo));

    private static PlayerStats Stats(params PlayedGame[] results) => new(Games, results, new Dictionary<string, int>(), Today);

    [Fact]
    public void StreakCountsDaysInARowAndSurvivesUntilTheDayIsOver()
    {
        Assert.Equal(3, Stats(Win(2), Win(1), Win(1), Win(0)).DayStreak);
        var yesterday = Stats(Win(2), Win(1));
        Assert.Equal((2, false), (yesterday.DayStreak, yesterday.WonToday));
        var broken = Stats(Win(6), Win(5), Win(4), Win(2));
        Assert.Equal((0, 3), (broken.DayStreak, broken.BestDayStreak));
        Assert.Equal(0, Stats().DayStreak);
        Assert.Equal(0, Stats(new PlayedGame("Poker", false, null, null, Today)).DayStreak);
    }

    [Fact]
    public void RecordsIncludeEarlierWins()
    {
        var stats = new PlayerStats(Games, [Win(0, "Solitaire", 140), Win(0, "Solitaire", 120), new("Poker", false, null, null, Today)],
            new Dictionary<string, int> { ["Poker"] = 4 }, Today);

        Assert.Equal([new GameRecord("Solitaire", 2, 2, 120), new GameRecord("Poker", 4, 5, null)], stats.Games);
        Assert.True(stats.Achievements.Single(a => a.Name == "Full tour").IsEarned);
    }

    [Fact]
    public void AnAchievementIsNewOnlyRightAfterItWasEarned()
    {
        Assert.Contains(Stats(Win(0)).Achievements, a => a is { Name: "First token", IsNew: true });
        Assert.DoesNotContain(Stats(Win(0), Win(0)).Achievements, a => a.IsNew);
        Assert.Contains(Stats(Win(0, "Solitaire", 90, daily: true)).Achievements, a => a is { Name: "Daily special", IsNew: true });
    }

    [Fact]
    public void DailyDealIsTheSameAllDayAndDiffersBetweenDays()
    {
        static string Cards(SolitaireGame game) => string.Join(' ', game.Tableaus.SelectMany(p => p.cards).Concat(game.Stock.cards).Select(c => $"{c.CardNumber}{c.CardSuit}"));

        var first = Cards(DailyDeal.For(Today));
        Assert.NotEqual(first, Cards(DailyDeal.For(Today.AddDays(1))));
        Assert.Equal(first, Cards(DailyDeal.For(Today)));
        Assert.Equal(Today, DailyDeal.For(Today).Daily);
        Assert.Equal(52, first.Split(' ').Distinct().Count());
    }
}
