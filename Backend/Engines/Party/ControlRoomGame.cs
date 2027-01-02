namespace Engines;

/// <summary>Something that is wrong with a machine, which only one player can see</summary>
public class Breakdown(int machine, int symptom)
{
    public int Machine { get; } = machine;
    public int Symptom { get; } = symptom;
    [field: NonSerialized] public DateTime Due { get; internal set; }
}

/// <summary>Everyone has to press the same button, but only one player knows which</summary>
public class Alarm(int knower, int button, int players)
{
    public int Knower { get; internal set; } = knower;
    public int Button { get; } = button;
    public bool[] Pressed { get; } = new bool[players];
    [field: NonSerialized] public DateTime Due { get; internal set; }
}

/// <summary>What is special about a shift. The ones from Whispers on are up to the players themselves.</summary>
public enum ShiftEvent { None, NightShift, Inspector, MovingDay, GustOfWind, BadReception, Whispers, Pirates, NoNames, Opera }

public enum RepairNews { Fixed, Wrong, TooLate, Moved, AlarmWrong, AlarmOff, AlarmMissed }

/// <param name="Seat">Who repaired it or got it wrong, or who was reporting it if it was too late</param>
/// <param name="Machine">Only means something for the first three kinds of news</param>
public record RepairEvent(int Number, RepairNews News, int Seat, int Machine);

/// <summary>
/// The players run a falling-apart arcade together, and have to talk to do it. One sees what is wrong with a machine,
/// another has the page of the manual that says what helps against that, and a third stands next to the machine.
/// Every shift the machines, buttons and pages are other ones, and there is less time. From the second shift on,
/// something special happens in each, and once an alarm goes off that everyone has to turn off together.
/// </summary>
public class ControlRoomGame : ITableGame<ControlRoomGame>
{
    public const int Shifts = 4;
    public const int MachinesEach = 3;
    public const int FullPower = 100;
    private const int BreakGives = 30;

    private const int AlarmGives = 5;
    private const int AlarmCosts = 12;
    private const int FixesPerShift = 4;
    public const int AlarmSeconds = 15;

    public static readonly IReadOnlyList<string> AlarmButtons = ["Red", "Blue", "Green", "Yellow"];

    // Six letters at most, so four of them fit next to each other on a phone
    public static readonly IReadOnlyList<string> AllFixes =
    [
        "Kick", "Unplug", "Oil", "Hug", "Shake", "Tickle", "Polish", "Scold", "Feed", "Flip", "Paint", "Poke", "Bribe", "Dust", "Thank", "Tape",
    ];
    public static readonly IReadOnlyList<string> AllMachines =
    [
        "Jukebox", "Popcorn maker", "Prize claw", "Pinball", "Photo booth", "Air hockey", "Change machine", "Neon sign",
        "Disco ball", "Fog machine", "Ticket printer", "Karaoke box", "Soda fountain", "Bumper car", "Dance floor", "Bowling lane",
        "Gumball machine", "Laser maze", "Skee ramp", "Robot waiter", "Fortune teller", "Slush mixer", "Basketball hoop", "Mirror hall",
        "Claw crane", "Cotton candy cart", "Whack-a-mole", "Racing seat", "Dart board", "Coin pusher", "Foosball table", "Jelly bean wall",
        "Mechanical bull", "Nacho warmer", "Trophy case", "Ball pit", "Vending machine", "Ice cream robot", "Light tunnel", "Drum kit",
        "Pool table", "Hot dog roller", "Ring toss", "Punching bag", "Pretzel oven", "Flight simulator", "Balloon pump", "Lost and found",
    ];
    public static readonly IReadOnlyList<string> AllSymptoms =
    [
        "humming", "smoking", "sparkling", "sticky", "freezing", "blinking", "leaking", "whistling",
        "shaking", "glowing", "sulking", "burping", "spinning", "ticking", "growling", "melting",
        "wobbling", "giggling", "buzzing", "sneezing", "snoring", "dripping", "crying", "floating",
        "shrinking", "purring", "yawning", "bouncing", "rattling", "drooling", "hiccuping", "flirting",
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
    private string[] fixes = [];
    private readonly ShiftEvent[] events; // From the second shift on
    private bool hasMoved;

    // The clock isn't saved. After a restart every breakdown gets its whole time again.
    [NonSerialized] private DateTime[]? nextAt; // When each player gets to see another one
    [NonSerialized] private DateTime lastTick;

    private ControlRoomGame(int players)
    {
        away = new bool[players];
        repairs = new int[players];
        breakdowns = new Breakdown?[players];
        // One of the three is about how to talk
        events = Shuffled(Shuffled(Enumerable.Range((int)ShiftEvent.NightShift, 5))[..2].Append(Random.Shared.Next((int)ShiftEvent.Whispers, (int)ShiftEvent.Opera + 1)).Select(i => (ShiftEvent)i));
        HandOut();
        StartClock();
    }

    public static int MinSeats => 2;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static ControlRoomGame Create(int players, int firstSeat) => new(players);

    public int Players => away.Length;
    public int Shift { get; private set; } = 1;

    /// <summary>Between the shifts everyone can look at their new machines and pages</summary>
    public bool IsBreak { get; private set; } = true;
    public int Power { get; private set; } = FullPower;
    public int Done { get; private set; }
    public int Goal => Players * 2 + Shift * 2;
    public IReadOnlyList<int> Repairs => repairs;
    public RepairEvent? Last { get; private set; }

    public ShiftEvent Event => Shift == 1 ? ShiftEvent.None : events[Shift - 2];
    public Alarm? Alarm { get; private set; }

    public IReadOnlyList<string> Fixes => fixes;
    public IReadOnlyList<string> Machines => machines;
    public IReadOnlyList<string> Symptoms => symptoms;
    public IReadOnlyList<int> MachinesOf(int seat) => Owned(machineOwners, seat);
    public IReadOnlyList<int> SymptomsOf(int seat) => Owned(symptomOwners, seat);
    public int CureFor(int symptom) => cures[symptom];
    public Breakdown? BreakdownOf(int seat) => breakdowns[seat];
    public int TimeToFix => SecondsToFix[Shift - 1] - (Event == ShiftEvent.NightShift ? 4 : 0);
    private int FixGives => Event switch { ShiftEvent.NightShift => 5, ShiftEvent.Inspector => 4, _ => 2 };
    private int WrongCosts => Event == ShiftEvent.Inspector ? 10 : 5;
    public TimeSpan TimeLeft(Breakdown breakdown) => Until(breakdown.Due);
    public TimeSpan TimeLeft(Alarm alarm) => Until(alarm.Due);

    /// <summary>What a player gets to read about a breakdown. With bad reception most vowels are missing.</summary>
    public string Report(string text) => Event == ShiftEvent.BadReception ? Garble(text) : text;
    public static string Garble(string text) => string.Concat(text.Select((letter, i) => i > 0 && "aeiou".Contains(letter) ? '_' : letter));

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
        if (IsBreak || IsOver || machine < 0 || machine >= machines.Length || fix < 0 || fix >= fixes.Length) return false;
        if (machineOwners[machine] != seat) return hasMoved && Event == ShiftEvent.MovingDay; // It was theirs a moment ago, so that's no mistake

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
        else if (Shift > 1 && Done == (Goal + 2) / 3) SoundAlarm();
        else if (Done == Goal / 2) Move();
        return true;
    }

    public bool PressAlarm(int seat, int button)
    {
        if (Alarm is not { } alarm || button < 0 || button >= AlarmButtons.Count) return false;
        if (alarm.Pressed[seat]) return true;
        if (button != alarm.Button)
        {
            Note(RepairNews.AlarmWrong, seat, 0);
            Lose(WrongCosts);
            return true;
        }
        alarm.Pressed[seat] = true;
        CheckAlarm(seat);
        return true;
    }

    public void PlayComputerTurn() { }

    /// <summary>Breaks the next machines, and punishes what wasn't repaired in time</summary>
    public void Tick(Func<int, bool> isAutomatic)
    {
        var now = DateTime.UtcNow;
        if (lastTick == default) StartClock();
        else
        {
            if (Alarm != null) MoveRepairs(now - lastTick); // They wait until the alarm is over
            if (now - lastTick > TimeSpan.FromSeconds(5)) PassTime(lastTick - now); // Nobody was watching, so the game waited
        }
        lastTick = now;

        for (var seat = 0; seat < Players; seat++)
        {
            var isAway = isAutomatic(seat);
            if (isAway && !away[seat]) TakeOver(seat);
            else away[seat] = isAway;
        }
        if (IsBreak || IsOver) return;
        if (Alarm is { } alarm)
        {
            if (now < alarm.Due) return;
            Alarm = null;
            Note(RepairNews.AlarmMissed, alarm.Knower, 0);
            Lose(AlarmCosts);
        }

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
        if (Alarm is { } alarm) alarm.Due -= time;
        else MoveRepairs(-time);
    }

    private static TimeSpan Until(DateTime due) => due < DateTime.UtcNow ? TimeSpan.Zero : due - DateTime.UtcNow;

    private void MoveRepairs(TimeSpan later)
    {
        for (var seat = 0; seat < Players; seat++)
        {
            nextAt![seat] += later;
            if (breakdowns[seat] is { } breakdown) breakdown.Due += later;
        }
    }

    private void SoundAlarm()
    {
        var present = Enumerable.Range(0, Players).Where(seat => !away[seat]).ToArray();
        Alarm = new(Random.Shared.GetItems(present, 1)[0], Random.Shared.Next(AlarmButtons.Count), Players) { Due = DateTime.UtcNow.AddSeconds(AlarmSeconds) };
    }

    // It's over once everyone who is there has pressed
    private void CheckAlarm(int seat)
    {
        if (Alarm is not { } alarm || Enumerable.Range(0, Players).Any(other => !away[other] && !alarm.Pressed[other])) return;
        Alarm = null;
        Power = Math.Min(Power + AlarmGives, FullPower);
        Note(RepairNews.AlarmOff, seat, 0);
    }

    // Halfway through some shifts, everything goes to the next player
    private void Move()
    {
        var owners = Event switch { ShiftEvent.MovingDay => machineOwners, ShiftEvent.GustOfWind => symptomOwners, _ => null };
        var present = Enumerable.Range(0, Players).Where(seat => !away[seat]).ToArray();
        if (owners == null || present.Length < 2) return;
        for (var i = 0; i < owners.Length; i++) owners[i] = present[(Array.IndexOf(present, owners[i]) + 1) % present.Length];
        hasMoved = true;
        Note(RepairNews.Moved, 0, 0);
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
        fixes = Shuffled(AllFixes)[..FixesPerShift];
        cures = Shuffled(symptoms.Select((_, i) => i % fixes.Length)); // Every fix is good for something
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
        if (Alarm?.Knower == seat) Alarm.Knower = present[0];
        CheckAlarm(present[0]);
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
        Alarm = null;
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
        hasMoved = false;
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
        if (Alarm != null) Alarm.Due = lastTick.AddSeconds(AlarmSeconds);
    }
}
