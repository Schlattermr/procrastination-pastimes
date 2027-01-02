namespace Engines;

/// <summary>Where somebody pointed: how many degrees to the right (or left, if negative) of what they were looking for</summary>
public record Aim(int Seat, string Target, int Degrees, int Points);

/// <summary>
/// One player at a time points their phone at something in the house, closes their eyes, spins around, and has to point at it again.
/// The phone measures how far off they are. With every round there are more spins, and something to make it harder.
/// </summary>
public class FridgeGame : ITableGame<FridgeGame>
{
    private const int TurnSeconds = 90;
    private static readonly int[] SpinsByRound = [1, 2, 2, 3];

    private readonly int[] scores;
    private readonly string[] targets;
    private readonly string[] twists;
    private readonly List<Aim> aims = []; // The last one of each player who had a turn
    private readonly StageClock clock = new();
    private int targetNumber;

    private FridgeGame(int players)
    {
        scores = new int[players];
        targets = Shuffled(FridgeIdeas.Targets);
        twists = Shuffled(FridgeIdeas.Twists);
        clock.Start(TurnSeconds);
    }

    public static int MinSeats => 2;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static FridgeGame Create(int players, int firstSeat) => new(players);

    public int Players => scores.Length;
    public int RoundCount => Players <= 5 ? 4 : 3;

    /// <summary>How many turns are over</summary>
    public int Turn { get; private set; }
    public int Round => Math.Min(Turn / Players + 1, RoundCount);
    public int Spins => SpinsByRound[Round - 1];
    public string? Twist => Round == 1 ? null : twists[(Turn + Round) % twists.Length];
    public string Target => targets[targetNumber % targets.Length];
    public IReadOnlyList<Aim> Aims => aims;
    public IReadOnlyList<int> Scores => scores;
    public int? SecondsLeft => IsOver ? null : clock.SecondsLeft;

    public int? CurrentSeat => IsOver ? null : (Turn + Turn / Players) % Players; // Somebody else begins each round
    public bool IsOver => Turn == RoundCount * Players;
    public IReadOnlyList<int> Winners => IsOver ? [.. Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max())] : [];
    public bool IsActive(int seat) => true;

    /// <summary>For houses without this thing</summary>
    public bool ChangeTarget(int seat)
    {
        if (CurrentSeat != seat) return false;
        targetNumber++;
        return true;
    }

    public bool Point(int seat, int turn, int degrees)
    {
        if (CurrentSeat != seat || turn != Turn || degrees is < -180 or > 180) return false;
        var points = Math.Abs(degrees) switch { <= 10 => 5, <= 20 => 3, <= 45 => 1, _ => 0 };
        scores[seat] += points;
        aims.RemoveAll(aim => aim.Seat == seat);
        aims.Add(new Aim(seat, Target, degrees, points));
        NextTurn();
        return true;
    }

    public void PlayComputerTurn() => NextTurn(); // Somebody who left

    public void Tick(Func<int, bool> isAutomatic)
    {
        clock.Tick();
        if (!IsOver && clock.IsUp) NextTurn();
    }

    public void PassTime(TimeSpan time) => clock.PassTime(time);

    private static T[] Shuffled<T>(IEnumerable<T> items) => [.. items.OrderBy(_ => Random.Shared.Next())];

    private void NextTurn()
    {
        Turn++;
        targetNumber++;
        clock.Start(TurnSeconds);
    }
}
