namespace Engines;

/// <summary>One line of a drawing</summary>
/// <param name="Points">x and y of every point, one after the other</param>
public record Stroke(int Color, int Size, int[] Points);

/// <summary>What one player added to a book. A page without text or drawing was missed.</summary>
public class ScribblePage(int author, bool isDrawing)
{
    private readonly List<int> hearts = [];

    public int Author { get; } = author;
    public bool IsDrawing { get; } = isDrawing;
    public string? Text { get; init; }
    public Stroke[]? Drawing { get; init; }
    public bool IsMissed => Text == null && Drawing == null;

    /// <summary>The seats that liked it</summary>
    public IReadOnlyList<int> Hearts => hearts;

    internal void ToggleHeart(int seat)
    {
        if (!hearts.Remove(seat)) hearts.Add(seat);
    }
}

public enum ScribbleStage { Write, Draw, Guess, Reveal }

/// <summary>
/// A message goes around, and turns into something else on the way. Everyone starts a book with a sentence. The books are passed on:
/// the next player draws what they read, the one after that writes down what they see, and so on until everyone has been in every book.
/// Then the books are opened one by one, and players give hearts to the pages they like.
/// Everyone plays at the same time and against the clock, so it's nobody's turn. The computer can't play, but skips those who left.
/// </summary>
public class ScribbleGossipGame : ITableGame<ScribbleGossipGame>
{
    public const int Width = 1000;
    public const int Height = 750;
    public const int Colors = 11;
    public const int Sizes = 3;
    public const int MaxStrokes = 400;
    public const int MaxPoints = 6000;
    public const int MaxText = 80;
    public const int IdeasEach = 3;

    private static readonly TimeSpan Grace = TimeSpan.FromSeconds(5); // For what browsers send when the time is up
    private static readonly TimeSpan OwnersTime = TimeSpan.FromSeconds(20);

    private static readonly string[] Ideas =
    [
        "A penguin stuck in an elevator", "Grandma wins a skateboard race", "A shark at the dentist", "Two snails having a race",
        "A cow jumping on a trampoline", "The moon eating a sandwich", "A robot afraid of a toaster", "A cat teaching math",
        "Pirates looking for the bathroom", "A dinosaur on a tiny bike", "An octopus washing the dishes", "A ghost who lost its sheet",
        "A snowman on the beach", "A wizard stuck in traffic", "A giraffe in a small car", "Dogs playing in a rock band",
        "An alien ordering a pizza", "A knight fighting a mosquito", "A banana running from a monkey", "A vampire getting a sunburn",
        "A whale in a bathtub", "An astronaut walking a dog", "A bear paying for honey", "A chicken crossing a runway",
        "A mermaid at the hairdresser", "A king with a paper crown", "A frog in a library", "Zombies waiting for the bus",
        "A potato lifting weights", "A spider knitting a sweater", "A mouse scaring an elephant", "A volcano with hiccups",
        "An owl falling asleep at night", "A ninja hiding behind a cactus", "A sheep counting people", "A unicorn stuck in a fence",
        "A burglar stealing a sofa", "A duck directing an orchestra", "A turtle getting a speeding ticket", "A clown doing taxes",
    ];

    private readonly List<ScribblePage>[] books;
    private readonly ScribblePage?[] ready;
    private readonly string[] ideas;
    private int opened; // The book that is being read
    private int shown;

    // The clock isn't saved. After a restart the round gets its whole time again.
    [NonSerialized] private DateTime endsAt;
    [NonSerialized] private DateTime lastTick;
    [NonSerialized] private DateTime anyoneAt;

    private ScribbleGossipGame(int players)
    {
        books = [.. Enumerable.Range(0, players).Select(_ => new List<ScribblePage>())];
        ready = new ScribblePage?[players];
        ideas = [.. Ideas.OrderBy(_ => Random.Shared.Next()).Take(players * IdeasEach)];
        StartClock();
    }

    public static int MinSeats => 3;
    public static int MaxSeats => 8;
    public static bool AllowsComputers => false;
    public static ScribbleGossipGame Create(int players, int firstSeat) => new(players);

    /// <summary>Different for every game, so browsers can tell the drawings of two games apart</summary>
    public Guid Id { get; } = Guid.NewGuid();
    public int Players => books.Length;
    public int Round { get; private set; }
    public int Rounds => Players;
    public ScribbleStage Stage => Round >= Rounds ? ScribbleStage.Reveal : Round == 0 ? ScribbleStage.Write : Round % 2 == 1 ? ScribbleStage.Draw : ScribbleStage.Guess;

    public TimeSpan TimeLeft => Stage == ScribbleStage.Reveal || endsAt < DateTime.UtcNow ? TimeSpan.Zero : endsAt - DateTime.UtcNow;
    public bool IsReady(int seat) => ready[seat] != null;
    public IReadOnlyList<string> IdeasFor(int seat) => ideas[(seat * IdeasEach)..((seat + 1) * IdeasEach)];

    /// <summary>The book that this player has now. Every round it goes to the next player.</summary>
    public int BookOf(int seat) => (seat - Round % Players + Players) % Players;

    /// <summary>The page this player has to draw or guess: the last one, or the last text if the guess after it was missed</summary>
    public int? PageFor(int seat)
    {
        if (Stage is ScribbleStage.Write or ScribbleStage.Reveal) return null;
        var book = books[BookOf(seat)];
        return Stage == ScribbleStage.Guess ? book.Count - 1 : book.FindLastIndex(page => page.Text != null);
    }

    /// <summary>The book that is open while everyone looks at them, which starts with its owner's page</summary>
    public int OpenBook => Math.Min(opened, Players - 1);

    /// <summary>How many pages have been turned in all books together</summary>
    public int Turned => opened * Rounds + shown;
    public bool IsLastPage => opened == Players - 1 && shown == Rounds;

    /// <summary>The pages of a book that everyone may see</summary>
    public IReadOnlyList<ScribblePage> ShownPages(int book) =>
        Stage != ScribbleStage.Reveal || book > opened ? [] : book < opened ? books[book] : books[book][..shown];

    /// <summary>A page that this player may see now, or null</summary>
    public ScribblePage? Look(int seat, int book, int page)
    {
        if (book < 0 || book >= Players || page < 0) return null;
        if (Stage != ScribbleStage.Reveal) return book == BookOf(seat) && page == PageFor(seat) ? books[book][page] : null;
        var pages = ShownPages(book);
        return page < pages.Count ? pages[page] : null;
    }

    public int HeartsOf(int seat) => books.SelectMany(book => book).Where(page => page.Author == seat).Sum(page => page.Hearts.Count);

    public int? CurrentSeat => null;
    public bool IsOver => opened >= Players;
    public IReadOnlyList<int> Winners
    {
        get
        {
            if (!IsOver) return [];
            var most = Enumerable.Range(0, Players).Max(HeartsOf);
            return most == 0 ? [] : [.. Enumerable.Range(0, Players).Where(seat => HeartsOf(seat) == most)];
        }
    }
    public bool IsActive(int seat) => true;

    /// <summary>Hands in a sentence or a guess</summary>
    public bool Write(int seat, string text)
    {
        text = string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        if (Stage is not (ScribbleStage.Write or ScribbleStage.Guess) || IsReady(seat) || text.Length is 0 or > MaxText || text.Any(char.IsControl)) return false;
        HandIn(new(seat, false) { Text = text });
        return true;
    }

    public bool Draw(int seat, Stroke[] drawing)
    {
        if (Stage != ScribbleStage.Draw || IsReady(seat) || !IsDrawing(drawing)) return false;
        HandIn(new(seat, true) { Drawing = drawing });
        return true;
    }

    private static bool IsDrawing(Stroke[] drawing) =>
        drawing.Length is > 0 and <= MaxStrokes
        && drawing.All(stroke => stroke is { Points: not null, Color: >= 0 and < Colors, Size: >= 0 and < Sizes } && stroke.Points.Length >= 2 && stroke.Points.Length % 2 == 0
            && stroke.Points.Where((_, i) => i % 2 == 0).All(x => x is >= 0 and <= Width) && stroke.Points.Where((_, i) => i % 2 == 1).All(y => y is >= 0 and <= Height))
        && drawing.Sum(stroke => (long)stroke.Points.Length) <= MaxPoints * 2;

    /// <summary>Whether this player may turn the page: the owner of the book, or anyone if that takes long</summary>
    public bool CanTurn(int seat) => Stage == ScribbleStage.Reveal && !IsOver && (seat == opened || DateTime.UtcNow >= anyoneAt);

    /// <param name="after">The number of pages the player has seen, so two players can't turn two pages at once</param>
    public bool Turn(int seat, int after)
    {
        if (Stage != ScribbleStage.Reveal || after < 1 || after > Turned) return false;
        if (after < Turned) return true;
        if (!CanTurn(seat)) return false;
        if (shown < Rounds)
        {
            shown++;
        }
        else
        {
            opened++;
            shown = IsOver ? 0 : 1;
        }
        anyoneAt = DateTime.UtcNow + OwnersTime;
        return true;
    }

    /// <summary>Gives a heart to somebody else's page, or takes it back</summary>
    public bool Like(int seat, int book, int page)
    {
        if (Stage != ScribbleStage.Reveal || Look(seat, book, page) is not { IsMissed: false } liked || liked.Author == seat) return false;
        liked.ToggleHeart(seat);
        return true;
    }

    public void PlayComputerTurn() { }

    /// <summary>Goes on without those who left, and without everyone who isn't ready when the time is up</summary>
    public void Tick(Func<int, bool> isAutomatic)
    {
        var now = DateTime.UtcNow;
        if (lastTick == default) StartClock();
        else if (now - lastTick > TimeSpan.FromSeconds(5)) PassTime(lastTick - now); // Nobody was watching, so the game waited
        lastTick = now;
        if (Stage == ScribbleStage.Reveal) return;

        var isLate = now >= endsAt + Grace;
        for (var seat = 0; seat < Players; seat++)
        {
            if (!IsReady(seat) && (isLate || isAutomatic(seat))) ready[seat] = Missed(seat);
        }
        NextRound();
    }

    /// <summary>Makes everything that is planned happen this much sooner</summary>
    public void PassTime(TimeSpan time)
    {
        endsAt -= time;
        anyoneAt -= time;
    }

    // A book can't start without a sentence, so it gets one of the ideas
    private ScribblePage Missed(int seat) => new(seat, Stage == ScribbleStage.Draw) { Text = Stage == ScribbleStage.Write ? IdeasFor(seat)[0] : null };

    private void HandIn(ScribblePage page)
    {
        ready[page.Author] = page;
        NextRound();
    }

    private void NextRound()
    {
        if (ready.Any(page => page == null)) return;
        for (var seat = 0; seat < Players; seat++) books[BookOf(seat)].Add(ready[seat]!);
        Array.Clear(ready);
        Round++;
        if (Stage == ScribbleStage.Reveal) shown = 1;
        StartClock();
    }

    private void StartClock()
    {
        lastTick = DateTime.UtcNow;
        endsAt = lastTick.AddSeconds(Stage switch { ScribbleStage.Draw => 90, ScribbleStage.Write => 60, _ => 45 });
        anyoneAt = lastTick + OwnersTime;
    }
}
