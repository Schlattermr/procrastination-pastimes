namespace Engines;

public enum HuntKind { Color, Thing, Bank, Tiny }
public enum HuntStage { Ready, Hunt, Judge, Search, Result }

/// <summary>A color that somebody was the first to bring to the bank</summary>
public record BankedColor(int Seat, CameraColor Color);

/// <summary>What became of the last color that a player scanned</summary>
public record Scan(CameraColor Color, bool Counts);

/// <summary>
/// Everyone runs through the house with their phone's camera. There are four kinds of rounds: find something of a color, which
/// the game checks; photograph something for which the others decide whether it fits; bring as many different colors as possible
/// to the bank, which takes every shade only once; and take a close-up of something that the others then have to find.
/// Photos are only kept in memory, until the next round.
/// </summary>
public class ScavengerGame : ITableGame<ScavengerGame>
{
    public const int MaxPhotoBytes = 400_000;
    private const double SameShade = 18;
    private static readonly HuntKind[] Kinds =
        [HuntKind.Color, HuntKind.Thing, HuntKind.Bank, HuntKind.Tiny, HuntKind.Thing, HuntKind.Color, HuntKind.Bank, HuntKind.Thing];

    private readonly string[] tasks;
    private readonly int[] scores;
    private readonly int[] gained; // In this round
    private readonly Scan?[] scans;
    private readonly List<int> finished = []; // Who found something, in that order
    private readonly List<BankedColor> bank = [];
    private readonly bool[] voted;
    private readonly int[] approvals; // For the photo of each player
    private readonly int[] votes;
    private readonly StageClock clock = new();
    private int searchIndex;

    [NonSerialized] private byte[]?[]? photos;

    private ScavengerGame(int players)
    {
        var colors = new Queue<string>(ScavengerIdeas.Colors.OrderBy(_ => Random.Shared.Next()));
        var things = new Queue<string>(ScavengerIdeas.Things.OrderBy(_ => Random.Shared.Next()));
        tasks = [.. Kinds.Select(kind => kind switch { HuntKind.Color => colors.Dequeue(), HuntKind.Thing => things.Dequeue(), _ => "" })];
        scores = new int[players];
        gained = new int[players];
        scans = new Scan?[players];
        voted = new bool[players];
        approvals = new int[players];
        votes = new int[players];
    }

    public static int MinSeats => 2;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static ScavengerGame Create(int players, int firstSeat) => new(players);

    public int Players => scores.Length;
    public int RoundCount => Kinds.Length;
    public int Round { get; private set; } = 1;
    public HuntStage Stage { get; private set; }
    public HuntKind Kind => Kinds[Round - 1];

    /// <summary>The color or the thing to find, if the round has one</summary>
    public string Task => tasks[Round - 1];
    public int? SecondsLeft => clock.SecondsLeft;
    public IReadOnlyList<int> Scores => scores;
    public IReadOnlyList<int> Gained => gained;
    public IReadOnlyList<int> Finished => finished;
    public IReadOnlyList<BankedColor> Bank => bank;
    public Scan? LastScan(int seat) => scans[seat];
    public bool HasVoted(int seat) => voted[seat];

    /// <summary>Whose close-up everyone is looking for</summary>
    public int? Photographer => Stage == HuntStage.Search ? finished[searchIndex] : null;

    public int? CurrentSeat => null;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver ? [.. Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max())] : [];
    public bool IsActive(int seat) => true;

    /// <summary>The photo of a player, if the others may see it by now</summary>
    public byte[]? PhotoOf(int seat) => seat < 0 || seat >= Players || photos == null ? null : Stage switch
    {
        HuntStage.Judge or HuntStage.Result => photos[seat],
        HuntStage.Search => seat == Photographer ? photos[seat] : null,
        _ => null
    };

    public bool Begin(int round)
    {
        if (Stage != HuntStage.Ready || round != Round) return false;
        Enter(HuntStage.Hunt);
        return true;
    }

    /// <returns>False if no color is wanted from this player now. Whether the color is any good is in LastScan.</returns>
    public bool ScanColor(int seat, CameraColor color)
    {
        if (Stage != HuntStage.Hunt || Kind is not (HuntKind.Color or HuntKind.Bank) || finished.Contains(seat)) return false;
        var counts = Kind == HuntKind.Color ? color.Name == Task : bank.TrueForAll(other => color.DistanceTo(other.Color) >= SameShade);
        scans[seat] = new Scan(color, counts);
        if (counts && Kind == HuntKind.Color) finished.Add(seat);
        if (counts && Kind == HuntKind.Bank) bank.Add(new BankedColor(seat, color));
        return true;
    }

    public bool HandIn(int seat, byte[]? photo)
    {
        if (Stage != HuntStage.Hunt || Kind is not (HuntKind.Thing or HuntKind.Tiny) || finished.Contains(seat)) return false;
        if (photo is not [0xFF, 0xD8, 0xFF, ..] || photo.Length > MaxPhotoBytes) return false; // Not a JPEG
        (photos ??= new byte[]?[Players])[seat] = photo;
        finished.Add(seat);
        return true;
    }

    /// <param name="approved">The players whose photos fit the task. The others don't.</param>
    public bool Judge(int seat, IReadOnlyCollection<int>? approved)
    {
        if (Stage != HuntStage.Judge || voted[seat] || approved == null) return false;
        voted[seat] = true;
        foreach (var owner in finished.Where(owner => owner != seat))
        {
            votes[owner]++;
            if (approved.Contains(owner)) approvals[owner]++;
        }
        return true;
    }

    /// <summary>The photographer says who found the real thing, or gives up waiting</summary>
    public bool Found(int seat, int? finder)
    {
        if (Photographer != seat || finder == seat || finder < 0 || finder >= Players) return false;
        if (finder is { } lucky)
        {
            Gain(lucky, 2);
            Gain(seat, 1);
        }
        NextSearch();
        return true;
    }

    public bool Next(int round)
    {
        if (Stage != HuntStage.Result || round != Round || IsOver) return false;
        photos = null;
        if (Round == RoundCount)
        {
            IsOver = true;
            return true;
        }
        Round++;
        foreach (var numbers in new[] { gained, approvals, votes }) Array.Clear(numbers);
        Array.Clear(scans);
        Array.Clear(voted);
        finished.Clear();
        bank.Clear();
        Enter(HuntStage.Ready);
        return true;
    }

    public void PlayComputerTurn() { }

    public void Tick(Func<int, bool> isAutomatic)
    {
        clock.Tick();
        bool Everyone(Func<int, bool> isDone) => Enumerable.Range(0, Players).All(seat => isDone(seat) || isAutomatic(seat));

        if (Stage == HuntStage.Hunt && (clock.IsUp || (Kind != HuntKind.Bank && Everyone(finished.Contains)))) EndHunt();
        if (Stage == HuntStage.Judge && (clock.IsUp || Everyone(seat => voted[seat] || finished.TrueForAll(owner => owner == seat)))) EndVote();
        while (Stage == HuntStage.Search && (clock.IsUp || isAutomatic(finished[searchIndex]))) NextSearch();
    }

    public void PassTime(TimeSpan time) => clock.PassTime(time);

    private void Enter(HuntStage stage)
    {
        Stage = stage;
        clock.Start(stage switch
        {
            HuntStage.Hunt => Kind == HuntKind.Color ? 60 : 75,
            HuntStage.Judge => 60,
            HuntStage.Search => 45,
            _ => null
        });
    }

    private void EndHunt()
    {
        searchIndex = 0;
        if (Kind == HuntKind.Color)
        {
            for (var i = 0; i < finished.Count; i++) Gain(finished[i], Math.Max(3 - i, 1));
        }
        if (Kind == HuntKind.Bank)
        {
            var counts = Enumerable.Range(0, Players).Select(seat => bank.Count(color => color.Seat == seat)).ToList();
            for (var seat = 0; seat < Players; seat++)
            {
                if (counts[seat] > 0) Gain(seat, Math.Max(3 - counts.Count(count => count > counts[seat]), 0));
            }
        }
        Enter(finished.Count == 0 || Kind is HuntKind.Color or HuntKind.Bank ? HuntStage.Result : Kind == HuntKind.Thing ? HuntStage.Judge : HuntStage.Search);
    }

    private void EndVote()
    {
        var accepted = finished.Where(owner => approvals[owner] * 2 >= votes[owner]).ToList();
        foreach (var owner in accepted) Gain(owner, owner == accepted[0] ? 3 : 2);
        Enter(HuntStage.Result);
    }

    private void NextSearch()
    {
        searchIndex++;
        Enter(searchIndex < finished.Count ? HuntStage.Search : HuntStage.Result);
    }

    private void Gain(int seat, int points)
    {
        scores[seat] += points;
        gained[seat] += points;
    }
}
