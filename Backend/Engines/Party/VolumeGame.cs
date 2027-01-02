namespace Engines;

/// <summary>What somebody had to say, how loud, and how loud it was, on a scale from 0 (silence) to 100 (their loudest shout)</summary>
public record VolumeShot(int Seat, int Target, int Level, int Points);

/// <summary>How the last thief got on</summary>
public record Theft(int Seat, bool Caught);

/// <summary>
/// Two kinds of rounds take turns. In one, everybody says something at exactly the loudness they are given. In the other, a phone
/// sleeps on the table and listens, while the others do noisy things next to it in turn. Whoever wakes it is out of that round.
/// Phones measure the sound themselves, so nothing anybody says is sent anywhere.
/// </summary>
public class VolumeGame : ITableGame<VolumeGame>
{
    private const int Laps = 2;
    private static readonly int[] Targets = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

    private readonly int[] scores;
    private readonly int[] guards;
    private readonly string[] lines;
    private readonly string[] dares;
    private readonly bool[] caught;
    private readonly StageClock clock = new();
    private int step; // How many turns of this round are over
    private int ideas; // How many lines or dares have been used

    private VolumeGame(int players)
    {
        scores = new int[players];
        caught = new bool[players];
        guards = Shuffled(Enumerable.Range(0, players));
        lines = Shuffled(VolumeIdeas.Lines);
        dares = Shuffled(VolumeIdeas.Dares);
        Target = Targets[Random.Shared.Next(Targets.Length)];
    }

    public static int MinSeats => 2;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static VolumeGame Create(int players, int firstSeat) => new(players);

    public int Players => scores.Length;
    public int RoundCount => 6;
    public int Round { get; private set; } = 1;
    public bool IsPlaying { get; private set; } // If not, somebody has to start the round
    public bool IsSnackRound => Round % 2 == 0;

    /// <summary>The player whose phone is asleep on the table</summary>
    public int? Guard => IsSnackRound ? guards[(Round / 2 - 1) % Players] : null;

    /// <summary>Goes up with every turn, so what was meant for the last one doesn't count for the next</summary>
    public int Turn { get; private set; }
    public int Target { get; private set; }
    public string Idea => IsSnackRound ? dares[ideas % dares.Length] : lines[ideas % lines.Length];

    /// <summary>Whether the thief has begun, and the phone listens</summary>
    public bool IsSneaking { get; private set; }
    public VolumeShot? LastShot { get; private set; }
    public Theft? LastTheft { get; private set; }
    public IReadOnlyList<int> Scores => scores;
    public bool IsCaught(int seat) => caught[seat];
    public int? SecondsLeft => clock.SecondsLeft;

    public int? CurrentSeat => IsPlaying && !IsOver ? SeatAt(step) : null;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver ? [.. Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max())] : [];
    public bool IsActive(int seat) => true;

    public bool Begin(int round)
    {
        if (IsPlaying || IsOver || round != Round) return false;
        IsPlaying = true;
        LastShot = null;
        LastTheft = null;
        StartTurn();
        return true;
    }

    /// <summary>The player has spoken, and their phone heard this</summary>
    public bool Speak(int seat, int level)
    {
        if (IsSnackRound || CurrentSeat != seat || level is < 0 or > 100) return false;
        var points = Math.Abs(level - Target) switch { <= 4 => 5, <= 10 => 3, <= 20 => 1, _ => 0 };
        scores[seat] += points;
        LastShot = new VolumeShot(seat, Target, level, points);
        NextTurn();
        return true;
    }

    public bool Sneak(int seat)
    {
        if (!IsSnackRound || CurrentSeat != seat || IsSneaking) return false;
        IsSneaking = true;
        clock.Start(20);
        return true;
    }

    /// <summary>The thief got away with it</summary>
    public bool Escape(int seat)
    {
        if (CurrentSeat != seat || !IsSneaking) return false;
        scores[seat]++;
        LastTheft = new Theft(seat, false);
        NextTurn();
        return true;
    }

    /// <summary>The sleeping phone heard the thief</summary>
    public bool Wake(int seat, int turn)
    {
        if (Guard != seat || !IsSneaking || turn != Turn) return false;
        CatchThief();
        return true;
    }

    public void PlayComputerTurn() => NextTurn(); // Somebody who left

    public void Tick(Func<int, bool> isAutomatic)
    {
        clock.Tick();
        if (!IsPlaying || IsOver) return;
        if (Guard is { } guard && isAutomatic(guard)) EndRound(); // Nobody is listening anymore
        else if (clock.IsUp && IsSneaking) CatchThief(); // Too slow
        else if (clock.IsUp) NextTurn();
    }

    public void PassTime(TimeSpan time) => clock.PassTime(time);

    private static T[] Shuffled<T>(IEnumerable<T> items) => [.. items.OrderBy(_ => Random.Shared.Next())];

    // Everyone is first in turn. The guard's place is skipped.
    private int SeatAt(int number) => (Round - 1 + number) % Players;

    private void CatchThief()
    {
        var thief = CurrentSeat!.Value;
        caught[thief] = true;
        scores[Guard!.Value]++;
        LastTheft = new Theft(thief, true);
        NextTurn();
    }

    private void NextTurn()
    {
        step++;
        ideas++;
        StartTurn();
    }

    private void StartTurn()
    {
        var steps = IsSnackRound ? Players * Laps : Players;
        while (step < steps && (SeatAt(step) == Guard || caught[SeatAt(step)])) step++;
        if (step >= steps)
        {
            EndRound();
            return;
        }
        Turn++;
        IsSneaking = false;
        var others = Targets.Where(target => target != Target).ToList();
        Target = others[Random.Shared.Next(others.Count)];
        clock.Start(60);
    }

    private void EndRound()
    {
        IsPlaying = false;
        IsSneaking = false;
        step = 0;
        Array.Clear(caught);
        clock.Start(null);
        if (Round == RoundCount) IsOver = true;
        else Round++;
    }
}
