namespace Engines;

/// <summary>Something that is wrong with a machine, which only one player can see</summary>
public class Breakdown(int machine, int symptom)
{
    public int Machine { get; } = machine;
    public int Symptom { get; } = symptom;
    [field: NonSerialized] public DateTime Due { get; internal set; }
}

public enum RepairNews { Fixed, Wrong, TooLate }

/// <param name="Seat">Who repaired it or got it wrong, or who was reporting it if it was too late</param>
public record RepairEvent(int Number, RepairNews News, int Seat, int Machine);

/// <summary>
/// The players run a falling-apart arcade together, and have to talk to do it. One sees what is wrong with a machine,
/// another has the page of the manual that says what helps against that, and a third stands next to the machine.
/// Every shift the machines and pages are handed out again, the manual says something else, and there is less time.
/// </summary>
public class KickTheJukeboxGame : ITableGame<KickTheJukeboxGame>
{
    public const int Shifts = 4;
    public const int MachinesEach = 3;
    public const int FullPower = 100;
    private const int WrongCosts = 5;
    private const int FixGives = 2;
    private const int BreakGives = 30;

    public static readonly IReadOnlyList<string> Fixes = ["Kick", "Unplug", "Oil", "Hug"];
    private static readonly string[] AllMachines =
    [
        "Jukebox", "Popcorn maker", "Prize claw", "Pinball", "Photo booth", "Air hockey", "Change machine", "Neon sign",
        "Disco ball", "Fog machine", "Ticket printer", "Karaoke box", "Soda fountain", "Bumper cars", "Dance floor", "Bowling lane",
        "Gumball machine", "Laser maze", "Skee ramp", "Robot waiter", "Fortune teller", "Slush mixer", "Basketball hoop", "Mirror hall",
    ];
    private static readonly string[] AllSymptoms =
    [
        "humming", "smoking", "sparkling", "sticky", "freezing", "blinking", "leaking", "whistling",
        "shaking", "glowing", "sulking", "burping", "spinning", "ticking", "growling", "melting",
    ];
    private static readonly int[] SecondsToFix = [40, 34, 28, 24];

    private readonly bool[] away;
    private readonly int[] repairs;
    private readonly Breakdown?[] breakdowns; // The one that each player sees
    private string[] machines = [];
    private int[] machineOwners = [];
    private string[] symptoms = [];
    private int[] symptomOwners = []; // Who has the page about it
    private int[] cures = [];

    // The clock isn't saved. After a restart every breakdown gets its whole time again.
    [NonSerialized] private DateTime[]? nextAt; // When each player gets to see another one
    [NonSerialized] private DateTime lastTick;

    private KickTheJukeboxGame(int players)
    {
        away = new bool[players];
        repairs = new int[players];
        breakdowns = new Breakdown?[players];
        HandOut();
        StartClock();
    }

    public static int MinSeats => 2;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static KickTheJukeboxGame Create(int players, int firstSeat) => new(players);

    public int Players => away.Length;
    public int Shift { get; private set; } = 1;

    /// <summary>Between the shifts everyone can look at their new machines and pages</summary>
    public bool IsBreak { get; private set; } = true;
    public int Power { get; private set; } = FullPower;
    public int Done { get; private set; }
    public int Goal => Players * 2 + Shift * 2;
    public IReadOnlyList<int> Repairs => repairs;
    public RepairEvent? Last { get; private set; }

    public IReadOnlyList<string> Machines => machines;
    public IReadOnlyList<string> Symptoms => symptoms;
    public IReadOnlyList<int> MachinesOf(int seat) => Owned(machineOwners, seat);
    public IReadOnlyList<int> SymptomsOf(int seat) => Owned(symptomOwners, seat);
    public int CureFor(int symptom) => cures[symptom];
    public Breakdown? BreakdownOf(int seat) => breakdowns[seat];
    public int TimeToFix => SecondsToFix[Shift - 1];
    public TimeSpan TimeLeft(Breakdown breakdown) => breakdown.Due < DateTime.UtcNow ? TimeSpan.Zero : breakdown.Due - DateTime.UtcNow;

    public int? CurrentSeat => null;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver && Power > 0 ? [.. Enumerable.Range(0, Players)] : []; // They win or lose together
    public bool IsActive(int seat) => true;

    public bool StartShift()
    {
        if (!IsBreak || IsOver) return false;
        IsBreak = false;
        Last = null;
        StartClock();
        return true;
    }

    public bool Repair(int seat, int machine, int fix)
    {
        if (IsBreak || IsOver || machine < 0 || machine >= machines.Length || machineOwners[machine] != seat || fix < 0 || fix >= Fixes.Count) return false;

        var reporter = Array.FindIndex(breakdowns, breakdown => breakdown?.Machine == machine);
        if (reporter < 0 && Last is { News: RepairNews.Fixed } last && last.Machine == machine) return true; // A second tap on what was just repaired
        if (reporter < 0 || cures[breakdowns[reporter]!.Symptom] != fix)
        {
            Note(RepairNews.Wrong, seat, machine);
            Lose(WrongCosts);
            return true;
        }
        repairs[seat]++;
        Done++;
        Power = Math.Min(Power + FixGives, FullPower);
        Note(RepairNews.Fixed, seat, machine);
        Clear(reporter, DateTime.UtcNow);
        if (Done >= Goal) EndShift();
        return true;
    }

    public void PlayComputerTurn() { }

    /// <summary>Breaks the next machines, and punishes what wasn't repaired in time</summary>
    public void Tick(Func<int, bool> isAutomatic)
    {
        var now = DateTime.UtcNow;
        if (lastTick == default) StartClock();
        else if (now - lastTick > TimeSpan.FromSeconds(5)) PassTime(lastTick - now); // Nobody was watching, so the game waited
        lastTick = now;

        for (var seat = 0; seat < Players; seat++)
        {
            var isAway = isAutomatic(seat);
            if (isAway && !away[seat]) TakeOver(seat);
            else away[seat] = isAway;
        }
        if (IsBreak) return;

        for (var seat = 0; seat < Players && !IsOver; seat++)
        {
            if (breakdowns[seat] is { } breakdown)
            {
                if (now < breakdown.Due) continue;
                Note(RepairNews.TooLate, seat, breakdown.Machine);
                Clear(seat, now);
                Lose(8 + 28 / Players); // Many players see many breakdowns at once
            }
            else if (!away[seat] && now >= nextAt![seat])
            {
                breakdowns[seat] = Break(seat, now);
            }
        }
    }

    /// <summary>Makes everything that is planned happen this much sooner</summary>
    public void PassTime(TimeSpan time)
    {
        for (var seat = 0; seat < Players; seat++)
        {
            nextAt![seat] -= time;
            if (breakdowns[seat] is { } breakdown) breakdown.Due -= time;
        }
    }

    private static List<int> Owned(int[] owners, int seat) => [.. Enumerable.Range(0, owners.Length).Where(i => owners[i] == seat)];
    private static T[] Shuffled<T>(IEnumerable<T> items) => [.. items.OrderBy(_ => Random.Shared.Next())];

    private void HandOut()
    {
        var present = Shuffled(Enumerable.Range(0, Players).Where(seat => !away[seat]));
        machines = Shuffled(AllMachines)[..(present.Length * MachinesEach)];
        machineOwners = [.. machines.Select((_, i) => present[i % present.Length])];
        symptoms = Shuffled(AllSymptoms)[..Math.Max(4, present.Length * 2)];
        symptomOwners = [.. symptoms.Select((_, i) => present[i % present.Length])];
        cures = Shuffled(symptoms.Select((_, i) => i % Fixes.Count)); // Every fix is good for something
    }

    // Somebody left, so the others get their machines and pages
    private void TakeOver(int seat)
    {
        away[seat] = true;
        breakdowns[seat] = null;
        var present = Shuffled(Enumerable.Range(0, Players).Where(other => !away[other]));
        if (present.Length == 0) return;
        foreach (var owners in new[] { machineOwners, symptomOwners })
        {
            foreach (var i in Owned(owners, seat)) owners[i] = present[i % present.Length];
        }
    }

    // Best seen by one player, looked up by a second and repaired by a third
    private Breakdown? Break(int seat, DateTime now)
    {
        var broken = breakdowns.OfType<Breakdown>().ToList();
        var choices =
            from machine in Enumerable.Range(0, machines.Length)
            where broken.All(other => other.Machine != machine)
            from symptom in Enumerable.Range(0, symptoms.Length)
            let strangers = new[] { seat, machineOwners[machine], symptomOwners[symptom] }.Distinct().Count()
            let isNew = broken.All(other => other.Symptom != symptom)
            select (machine, symptom, worth: strangers * 4 + (machineOwners[machine] != seat ? 2 : 0) + (isNew ? 1 : 0));
        var (chosen, what, _) = Shuffled(choices).MaxBy(choice => choice.worth);
        return new(chosen, what) { Due = now.AddSeconds(TimeToFix) };
    }

    private void Clear(int seat, DateTime now)
    {
        breakdowns[seat] = null;
        nextAt![seat] = now.AddSeconds(2);
    }

    private void Lose(int power)
    {
        Power = Math.Max(Power - power, 0);
        if (Power > 0) return;
        IsOver = true;
        Array.Clear(breakdowns);
    }

    private void EndShift()
    {
        Array.Clear(breakdowns);
        if (Shift == Shifts)
        {
            IsOver = true;
            return;
        }
        Shift++;
        Done = 0;
        Power = Math.Min(Power + BreakGives, FullPower);
        IsBreak = true;
        HandOut();
    }

    private void Note(RepairNews news, int seat, int machine) => Last = new((Last?.Number ?? 0) + 1, news, seat, machine);

    private void StartClock()
    {
        lastTick = DateTime.UtcNow;
        nextAt = [.. Enumerable.Range(0, Players).Select(seat => lastTick.AddSeconds(1 + seat % 4 * 1.5))]; // Not all at once
        foreach (var breakdown in breakdowns.OfType<Breakdown>()) breakdown.Due = lastTick.AddSeconds(TimeToFix);
    }
}
