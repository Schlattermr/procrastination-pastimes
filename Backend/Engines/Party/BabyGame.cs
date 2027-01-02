using System.Text.Json.Serialization;

namespace Engines;

public enum BabyStage { Setup, Asleep, Crying, Over }
[JsonConverter(typeof(JsonStringEnumConverter<BabyPace>))]
public enum BabyPace { Calm, Normal, Wild }
[JsonConverter(typeof(JsonStringEnumConverter<BabyNeed>))]
public enum BabyNeed { Rock, Still, FaceDown, Shush, Sing, Dark, Pat, Tickle }

/// <summary>What happened last: this player soothed the baby, or didn't manage to</summary>
public record BabyEvent(int Player, bool Soothed);

/// <summary>
/// One phone is a baby that sleeps in the room while everybody does something else. It wakes up when nobody expects it, calls for
/// one of the players, and wants things: to be rocked, sung to, left in the dark. Whoever it called for has to soothe it in time.
/// </summary>
public class BabyGame
{
    public const int MinPlayers = 2;
    public const int MaxPlayers = 10;
    private const int PatienceSeconds = 60;

    private readonly StageClock clock = new();
    private readonly List<int> turns = []; // Who is still to be called before anybody is called again
    private string[] names = [];
    private int[] soothed = [];
    private int[] meltdowns = [];
    private BabyNeed[] needs = [];
    private BabyPace pace;

    public BabyStage Stage { get; private set; }
    public IReadOnlyList<string> Names => names;
    public IReadOnlyList<int> Soothed => soothed;
    public IReadOnlyList<int> Meltdowns => meltdowns;
    public int Called { get; private set; }
    public BabyNeed Need { get; private set; }

    /// <summary>Goes up with everything the baby wants, so soothing it twice doesn't count twice</summary>
    public int NeedNumber { get; private set; }
    public int NeedsLeft { get; private set; }
    public BabyEvent? LastEvent { get; private set; }

    /// <summary>Only while it cries: when it will wake up is a surprise</summary>
    public int? SecondsLeft => Stage == BabyStage.Crying ? clock.SecondsLeft : null;

    /// <param name="possible">What this phone can tell. Patting and tickling always work.</param>
    public bool Start(IReadOnlyList<string> players, IReadOnlyList<BabyNeed> possible, BabyPace chosen)
    {
        if (Stage is not (BabyStage.Setup or BabyStage.Over) || players.Count is < MinPlayers or > MaxPlayers || !Enum.IsDefined(chosen)) return false;
        names = [.. players];
        soothed = new int[names.Length];
        meltdowns = new int[names.Length];
        needs = [.. possible.Where(Enum.IsDefined).Append(BabyNeed.Pat).Append(BabyNeed.Tickle).Distinct()];
        pace = chosen;
        turns.Clear();
        LastEvent = null;
        Sleep();
        return true;
    }

    public bool Soothe(int number)
    {
        if (Stage != BabyStage.Crying || number != NeedNumber) return false;
        if (--NeedsLeft > 0)
        {
            WantSomething();
            return true;
        }
        End(true);
        return true;
    }

    /// <summary>Everybody goes home</summary>
    public bool Finish()
    {
        if (Stage is not (BabyStage.Asleep or BabyStage.Crying)) return false;
        Stage = BabyStage.Over;
        clock.Start(null);
        return true;
    }

    public void Tick()
    {
        clock.Tick();
        if (!clock.IsUp) return;
        if (Stage == BabyStage.Asleep) WakeUp();
        else if (Stage == BabyStage.Crying) End(false);
    }

    public void PassTime(TimeSpan time) => clock.PassTime(time);

    private void Sleep()
    {
        Stage = BabyStage.Asleep;
        var (from, to) = pace switch { BabyPace.Calm => (180, 600), BabyPace.Normal => (60, 300), _ => (15, 60) };
        clock.Start(Random.Shared.Next(from, to + 1));
    }

    private void WakeUp()
    {
        Stage = BabyStage.Crying;
        if (turns.Count == 0) turns.AddRange(Enumerable.Range(0, names.Length));
        Called = turns[Random.Shared.Next(turns.Count)];
        turns.Remove(Called);
        NeedsLeft = Random.Shared.Next(1, 4);
        WantSomething();
        clock.Start(PatienceSeconds);
    }

    private void WantSomething()
    {
        var others = needs.Where(need => need != Need).ToList();
        Need = others[Random.Shared.Next(others.Count)];
        NeedNumber++;
    }

    private void End(bool wasSoothed)
    {
        (wasSoothed ? soothed : meltdowns)[Called]++;
        LastEvent = new BabyEvent(Called, wasSoothed);
        Sleep();
    }
}
