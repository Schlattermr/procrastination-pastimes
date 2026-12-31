namespace Engines;

/// <param name="Daily">The day of the daily deal, if it was one</param>
/// <param name="PlayedOn">The day the game was finished</param>
public record PlayedGame(string Game, bool Won, int? Moves, DateOnly? Daily, DateOnly PlayedOn);

public record GameRecord(string Game, int Wins, int Finished, int? FewestMoves);

/// <param name="IsNew">Earned with the very last game</param>
public record Achievement(string Name, string Description, int Progress, int Goal, bool IsNew)
{
    public bool IsEarned => Progress >= Goal;
}

/// <summary>What a player has done so far: wins per game, days in a row with a win, and achievements</summary>
public class PlayerStats
{
    public IReadOnlyList<GameRecord> Games { get; }
    public int DayStreak { get; }
    public int BestDayStreak { get; }
    public bool WonToday { get; }
    public IReadOnlyList<Achievement> Achievements { get; }

    /// <param name="results">Oldest first</param>
    /// <param name="earlierWins">Wins from before results were kept, by game</param>
    public PlayerStats(IReadOnlyList<string> games, IReadOnlyList<PlayedGame> results, IReadOnlyDictionary<string, int> earlierWins, DateOnly today)
    {
        Games = games.Select(game =>
        {
            var played = results.Where(result => result.Game == game).ToList();
            var earlier = earlierWins.GetValueOrDefault(game);
            return new GameRecord(game, played.Count(result => result.Won) + earlier, played.Count + earlier,
                played.Where(result => result.Won).Min(result => result.Moves));
        }).ToList();

        var days = WinningDays(results);
        BestDayStreak = Streaks(days).DefaultIfEmpty().Max();
        WonToday = days.Count > 0 && days[^1] == today;
        // Yesterday's streak isn't lost until today is over
        DayStreak = days.Count > 0 && today.DayNumber - days[^1].DayNumber <= 1 ? Streaks(days).Last() : 0;

        var before = Progress(games, results.SkipLast(1).ToList(), earlierWins);
        Achievements = Progress(games, results, earlierWins)
            .Zip(before, (now, then) => now with { IsNew = now.IsEarned && !then.IsEarned }).ToList();
    }

    private static List<DateOnly> WinningDays(IEnumerable<PlayedGame> results) =>
        results.Where(result => result.Won).Select(result => result.PlayedOn).Distinct().Order().ToList();

    // How many days in a row there had been a win, on each of those days
    private static IEnumerable<int> Streaks(List<DateOnly> days)
    {
        var streak = 0;
        for (var i = 0; i < days.Count; i++)
        {
            streak = i > 0 && days[i] == days[i - 1].AddDays(1) ? streak + 1 : 1;
            yield return streak;
        }
    }

    private static List<Achievement> Progress(IReadOnlyList<string> games, IReadOnlyList<PlayedGame> results, IReadOnlyDictionary<string, int> earlierWins)
    {
        var won = results.Where(result => result.Won).ToList();
        var wins = won.Count + earlierWins.Values.Sum();
        var gamesWon = games.Count(game => earlierWins.GetValueOrDefault(game) > 0 || won.Any(result => result.Game == game));
        var dailies = won.Where(result => result.Daily != null).Select(result => result.Daily).Distinct().Count();
        var fewest = won.Where(result => result.Game == "Solitaire").Min(result => result.Moves);
        var bestStreak = Streaks(WinningDays(results)).DefaultIfEmpty().Max();
        var busiestDay = won.GroupBy(result => result.PlayedOn).Select(day => day.Count()).DefaultIfEmpty().Max();

        return
        [
            Goal("First token", "Win any game", wins, 1),
            Goal("Regular", "Win 10 games", wins, 10),
            Goal("High roller", "Win 50 games", wins, 50),
            Goal("Full tour", "Win every game in the arcade", gamesWon, games.Count),
            Goal("On a roll", "Win on 3 days in a row", bestStreak, 3),
            Goal("Unstoppable", "Win on 7 days in a row", bestStreak, 7),
            Goal("Daily special", "Win a daily deal", dailies, 1),
            Goal("Creature of habit", "Win 10 daily deals", dailies, 10),
            Goal("Serious procrastinator", "Win 5 games in one day", busiestDay, 5),
            Goal("Sharp eye", "Win Solitaire in 110 moves or fewer", fewest <= 110 ? 1 : 0, 1)
        ];

        static Achievement Goal(string name, string description, int progress, int goal) =>
            new(name, description, Math.Min(progress, goal), goal, false);
    }
}
