namespace Engines;

public enum CourtStage { Ready, FirstPlea, Swap, SecondPlea, Vote, Result }

/// <summary>
/// Two players argue out loud about a silly question, each for the side they were given, and the others are the jury.
/// Each of the two also gets a secret word to slip into their plea. Once both have spoken, the jury hears the words,
/// votes for the better plea and says who really used their word. There are several kinds of cases, every second one has
/// a twist in how to speak, and during each plea one juror can object. Everyone argues equally often, and as often first as second.
/// </summary>
public class JuryGame : ITableGame<JuryGame>
{
    public const int WordBonus = 1;
    private static readonly TimeSpan PleaTime = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan ObjectionTime = TimeSpan.FromSeconds(10);
    private static readonly TimeSpan OtherTime = TimeSpan.FromSeconds(45); // To get ready, or to vote

    private readonly CourtCase[] cases;
    private readonly string[] words;
    private readonly string[] twists;
    private readonly string[] objections; // One for each plea, in case somebody objects
    private readonly int[] scores;
    private readonly int?[] votes; // The side that each juror voted for
    private readonly bool[] firstUsed; // Whether each juror heard the words
    private readonly bool[] secondUsed;

    // The clock isn't saved. After a restart the stage gets its whole time again.
    [NonSerialized] private DateTime endsAt;
    [NonSerialized] private DateTime lastTick;

    private JuryGame(int players)
    {
        var count = players < 5 ? players * 2 : players;
        cases = PickCases(count);
        words = PickWords(cases);
        twists = Shuffled(JuryIdeas.Twists)[..(count / 2)];
        objections = Shuffled(JuryIdeas.Objections)[..(count * 2)];
        scores = new int[players];
        votes = new int?[players];
        firstUsed = new bool[players];
        secondUsed = new bool[players];
        StartClock();
    }

    public static int MinSeats => 3;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static JuryGame Create(int players, int firstSeat) => new(players);

    public int Players => scores.Length;
    public int CaseCount => cases.Length;
    public int CaseNumber { get; private set; } = 1;
    public CourtStage Stage { get; private set; }
    public CourtCase Case => cases[CaseNumber - 1];

    /// <summary>How both have to speak. The first case is without, so everyone can get used to it.</summary>
    public string? Twist => CaseNumber % 2 == 0 ? twists[CaseNumber / 2 - 1] : null;

    /// <summary>The juror who objected to this plea</summary>
    public int? Objector { get; private set; }
    public string? Objection => Objector == null ? null : objections[(CaseNumber - 1) * 2 + (Stage == CourtStage.FirstPlea ? 0 : 1)];
    public bool IsPlea => Stage is CourtStage.FirstPlea or CourtStage.SecondPlea;
    public IReadOnlyList<int> Scores => scores;

    /// <summary>The players who argue for the first and second side. They speak in this order.</summary>
    public IReadOnlyList<int> Lawyers
    {
        get
        {
            var number = CaseNumber - 1;
            return [number % Players, (number + 1 + number / Players) % Players]; // The second time around they meet somebody else
        }
    }

    public string WordOf(int side) => words[(CaseNumber - 1) * 2 + side];
    public bool IsJuror(int seat) => !Lawyers.Contains(seat);
    public bool HasVoted(int seat) => votes[seat] != null;
    public int VotesFor(int side) => votes.Count(vote => vote == side);

    /// <summary>Whether most of the jury says that this side used its secret word</summary>
    public bool UsedWord(int side) => Enumerable.Range(0, Players).Count(seat => HasVoted(seat) && (side == 0 ? firstUsed : secondUsed)[seat]) * 2 > votes.Count(vote => vote != null);

    /// <summary>The player who has the floor, or has to take it</summary>
    public int? Speaker => Stage switch
    {
        CourtStage.Ready or CourtStage.FirstPlea => Lawyers[0],
        CourtStage.Swap or CourtStage.SecondPlea => Lawyers[1],
        _ => null
    };
    public TimeSpan? TimeLeft => Stage == CourtStage.Result ? null : endsAt < DateTime.UtcNow ? TimeSpan.Zero : endsAt - DateTime.UtcNow;

    public int? CurrentSeat => null;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver ? [.. Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max())] : [];
    public bool IsActive(int seat) => true;

    /// <summary>The speaker starts their plea, or ends it early</summary>
    /// <param name="stage">What the player saw, so a second click doesn't also end what it started</param>
    public bool Go(int seat, CourtStage stage)
    {
        if (stage != Stage || Speaker != seat) return false;
        NextStage();
        return true;
    }

    /// <summary>A juror interrupts with a question, which the speaker gets some extra time for. Only the first objection of a plea counts.</summary>
    public bool Object(int seat)
    {
        if (!IsPlea || !IsJuror(seat) || Objector != null) return false;
        Objector = seat;
        endsAt += ObjectionTime;
        return true;
    }

    public bool Vote(int seat, int side, bool firstSaidIt, bool secondSaidIt)
    {
        if (Stage != CourtStage.Vote || !IsJuror(seat) || HasVoted(seat) || side is not (0 or 1)) return false;
        votes[seat] = side;
        firstUsed[seat] = firstSaidIt;
        secondUsed[seat] = secondSaidIt;
        return true;
    }

    public bool NextCase()
    {
        if (Stage != CourtStage.Result || IsOver) return false;
        if (CaseNumber == CaseCount)
        {
            IsOver = true;
            return true;
        }
        CaseNumber++;
        Stage = CourtStage.Ready;
        Array.Clear(votes);
        Array.Clear(firstUsed);
        Array.Clear(secondUsed);
        StartClock();
        return true;
    }

    public void PlayComputerTurn() { }

    /// <summary>Goes on when the time is up, when the jury is done, and past speakers who left</summary>
    public void Tick(Func<int, bool> isAutomatic)
    {
        var now = DateTime.UtcNow;
        if (lastTick == default) StartClock();
        else if (now - lastTick > TimeSpan.FromSeconds(5)) PassTime(lastTick - now); // Nobody was watching, so the game waited
        lastTick = now;

        while (Stage != CourtStage.Result && (now >= endsAt
            || (Speaker is { } speaker && isAutomatic(speaker))
            || (Stage == CourtStage.Vote && Enumerable.Range(0, Players).All(seat => !IsJuror(seat) || HasVoted(seat) || isAutomatic(seat)))))
        {
            NextStage();
        }
    }

    /// <summary>Makes everything that is planned happen this much sooner</summary>
    public void PassTime(TimeSpan time) => endsAt -= time;

    private static T[] Shuffled<T>(IEnumerable<T> items) => [.. items.OrderBy(_ => Random.Shared.Next())];

    // One of each kind, then another one of each, so the same kind never comes twice in a row
    private static CourtCase[] PickCases(int count)
    {
        var kinds = Shuffled(JuryIdeas.Cases.GroupBy(courtCase => courtCase.Kind).Select(kind => Shuffled(kind)));
        return [.. Enumerable.Range(0, count).Select(i => kinds[i % kinds.Length][i / kinds.Length])];
    }

    // Two for each case, and none that the case is about anyway
    private static string[] PickWords(CourtCase[] cases)
    {
        var left = Shuffled(JuryIdeas.Words).ToList();
        var picked = new List<string>();
        foreach (var side in cases.SelectMany(courtCase => new[] { courtCase, courtCase }))
        {
            var word = left.First(word => !side.Mentions(word));
            left.Remove(word);
            picked.Add(word);
        }
        return [.. picked];
    }

    private void NextStage()
    {
        Stage++;
        Objector = null;
        StartClock();
        if (Stage != CourtStage.Result) return;
        for (var side = 0; side < 2; side++) scores[Lawyers[side]] += VotesFor(side) + (UsedWord(side) ? WordBonus : 0);
    }

    private void StartClock()
    {
        lastTick = DateTime.UtcNow;
        endsAt = lastTick + (IsPlea ? PleaTime : OtherTime);
    }
}
