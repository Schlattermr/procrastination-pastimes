namespace Engines;

/// <summary>A question nobody needed an answer to, and the two sides of it</summary>
public record CourtCase(string Question, string First, string Second);

public enum CourtStage { Ready, FirstPlea, Swap, SecondPlea, Vote, Result }

/// <summary>
/// Two players argue out loud about a silly question, each for the side they were given, and the others are the jury.
/// Each of the two also gets a secret word to slip into their plea. Once both have spoken, the jury hears the words,
/// votes for the better plea and says who really used their word. Everyone argues equally often, and as often first as second.
/// </summary>
public class PointlessCourtGame : ITableGame<PointlessCourtGame>
{
    public const int WordBonus = 1;
    private static readonly TimeSpan PleaTime = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan OtherTime = TimeSpan.FromSeconds(45); // To get ready, or to vote

    private static readonly CourtCase[] AllCases =
    [
        new("Who would last longer locked in a shopping mall?", "A raccoon", "A toddler"),
        new("Who makes the better roommate?", "A ghost", "A goose"),
        new("What should be an Olympic sport?", "Carrying all the groceries in one trip", "Finding a parking spot"),
        new("Which superpower is less useless?", "Talking to furniture", "Flying, but only an inch high"),
        new("Who should run the country for a day?", "A kindergarten teacher", "A golden retriever"),
        new("What is the worse thing to step on?", "A wet carpet in socks", "A tiny plastic brick"),
        new("What belongs in a museum?", "The junk drawer", "The chair with all the clothes"),
        new("Who wins in a fight?", "One hundred angry ducks", "Three offended swans"),
        new("What is the better pet for an astronaut?", "A snail", "A parrot"),
        new("Which invention has done more harm?", "The alarm clock", "The group chat"),
        new("What deserves its own holiday?", "The nap", "The leftovers"),
        new("Who is the better detective?", "Your grandmother", "A cat at three in the morning"),
        new("What is the best thing to shout while jumping off a boat?", "\"Mondays!\"", "\"For the soup!\""),
        new("Which is the scarier sound?", "Silence from the children's room", "A dentist saying \"oops\""),
        new("What should replace handshakes?", "A short dance", "A respectful bow to each other's shoes"),
        new("Who gets the last slice of pizza?", "Whoever paid", "Whoever is the saddest"),
        new("What would improve every wedding?", "A bouncy castle", "A referee"),
        new("Where should the next world war be settled?", "On a mini golf course", "In a karaoke bar"),
        new("Which food is secretly evil?", "The raisin in the cookie", "The pickle on the burger"),
        new("What is the better getaway vehicle?", "A shopping cart", "A very fast horse"),
        new("Who should narrate your life?", "A sports commentator", "A disappointed librarian"),
        new("What do aliens want from us?", "Our recipe for grilled cheese", "To borrow a ladder"),
        new("What is the better excuse for being late?", "\"A goat was involved\"", "\"I was early for tomorrow\""),
        new("Which animal would be worst if it could talk?", "The pigeon", "The cat"),
        new("What should be against the law?", "Reply all", "Socks with holes"),
        new("Which job would a dragon be good at?", "Running a bakery", "Selling insurance"),
        new("What is the best weapon against zombies?", "A leaf blower", "A trampoline"),
        new("Who has the harder life?", "A garden gnome", "A bathroom scale"),
        new("What would you rather have for hands?", "Spatulas", "Maracas"),
        new("Which season should be canceled?", "Spring, for the pollen", "Winter, for the scraping of windows"),
        new("What is the more impressive thing to juggle?", "Responsibilities", "Live lobsters"),
        new("Who should be on the money?", "The inventor of the sandwich", "The person who held the door for you"),
        new("What should elevators play?", "Dramatic movie trailers", "Whale songs"),
        new("What makes a better hat?", "A lampshade", "A loaf of bread"),
        new("Which superstition is true?", "Toast always lands on the buttered side", "The other line is always faster"),
        new("Who is the real boss of the house?", "The Wi-Fi router", "The washing machine"),
        new("Which pirate would you sail with?", "The one who gets seasick", "The one who can't read maps"),
        new("What is the best use for a time machine?", "Taking back one text message", "Eating the same breakfast twice"),
        new("What should knights have ridden instead of horses?", "Ostriches", "Very large dogs"),
        new("Who would win a staring contest?", "A portrait in a museum", "A baby on a train"),
    ];

    private static readonly string[] AllWords =
    [
        "trampoline", "mustache", "cactus", "submarine", "pancake", "volcano", "umbrella", "penguin", "saxophone", "lasagna", "wizard", "bathtub",
        "pineapple", "skeleton", "helicopter", "marshmallow", "tuxedo", "chainsaw", "flamingo", "elevator", "walrus", "glitter", "dentist", "avocado",
        "accordion", "dinosaur", "toothbrush", "parachute", "mermaid", "lawnmower", "broccoli", "burglar", "igloo", "jellyfish", "ketchup", "ladder",
        "magician", "noodle", "octopus", "pajamas", "robot", "snowman", "tornado", "unicorn", "vampire", "waffle", "yodeling", "zebra",
    ];

    private readonly CourtCase[] cases;
    private readonly string[] words;
    private readonly int[] scores;
    private readonly int?[] votes; // The side that each juror voted for
    private readonly bool[] firstUsed; // Whether each juror heard the words
    private readonly bool[] secondUsed;

    // The clock isn't saved. After a restart the stage gets its whole time again.
    [NonSerialized] private DateTime endsAt;
    [NonSerialized] private DateTime lastTick;

    private PointlessCourtGame(int players)
    {
        var count = players < 5 ? players * 2 : players;
        cases = [.. AllCases.OrderBy(_ => Random.Shared.Next()).Take(count)];
        words = [.. AllWords.OrderBy(_ => Random.Shared.Next()).Take(count * 2)];
        scores = new int[players];
        votes = new int?[players];
        firstUsed = new bool[players];
        secondUsed = new bool[players];
        StartClock();
    }

    public static int MinSeats => 3;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static PointlessCourtGame Create(int players, int firstSeat) => new(players);

    public int Players => scores.Length;
    public int CaseCount => cases.Length;
    public int CaseNumber { get; private set; } = 1;
    public CourtStage Stage { get; private set; }
    public CourtCase Case => cases[CaseNumber - 1];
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

    private void NextStage()
    {
        Stage++;
        StartClock();
        if (Stage != CourtStage.Result) return;
        for (var side = 0; side < 2; side++) scores[Lawyers[side]] += VotesFor(side) + (UsedWord(side) ? WordBonus : 0);
    }

    private void StartClock()
    {
        lastTick = DateTime.UtcNow;
        endsAt = lastTick + (Stage is CourtStage.FirstPlea or CourtStage.SecondPlea ? PleaTime : OtherTime);
    }
}
