namespace Engines;

/// <summary>Two cards that were turned over</summary>
public record MemoryTurn(int Number, int Seat, int First, int Second, bool IsMatch);

/// <summary>
/// Memory Match for 1 to 6 players: turn over two cards, and keep them if their numbers match. A match earns another turn.
/// The most pairs win. Someone who plays alone wins by finding all pairs in a limited number of turns.
/// </summary>
public class MemoryGame : ITableGame<MemoryGame>
{
    public const int Pairs = 12;
    public const int TurnLimit = 26;

    private readonly List<Card> cards;
    private readonly int?[] owners; // The turn in which a card was taken
    private readonly int[] lastSeen; // The turn in which everyone last saw a card; 0 is never
    private readonly int[] scores;
    private readonly List<MemoryTurn> turns = [];
    private int turn;

    public static int MinSeats => 1;

    public int Players => scores.Length;
    public IReadOnlyList<Card> Cards => cards;

    /// <summary>For each card, the number of the turn in which it was taken, or null while it is on the table</summary>
    public IReadOnlyList<int?> TakenIn => owners;
    public IReadOnlyList<int> Scores => scores;
    public IReadOnlyList<MemoryTurn> Turns => turns;

    /// <summary>The first card of a turn that isn't finished</summary>
    public int? FirstPick { get; private set; }
    public int? CurrentSeat => IsOver ? null : turn;
    public bool IsOver => scores.Sum() == Pairs;
    public IReadOnlyList<int> Winners => !IsOver || (Players == 1 && turns.Count > TurnLimit)
        ? [] : Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max()).ToList();

    public MemoryGame(int players, int firstSeat = 0) : this(DealPairs(), players, firstSeat) { }

    public MemoryGame(List<Card> cards, int players, int firstSeat = 0)
    {
        this.cards = cards;
        owners = new int?[cards.Count];
        lastSeen = new int[cards.Count];
        scores = new int[players];
        turn = firstSeat;
    }

    public static MemoryGame Create(int players, int firstSeat) => new(players, firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    public bool Flip(int seat, int index)
    {
        if (seat != CurrentSeat || index < 0 || index >= cards.Count || owners[index] != null || index == FirstPick) return false;

        if (FirstPick is not { } first)
        {
            FirstPick = index;
            return true;
        }

        var number = turns.Count + 1;
        var isMatch = cards[first].CardNumber == cards[index].CardNumber;
        turns.Add(new MemoryTurn(number, seat, first, index, isMatch));
        lastSeen[first] = lastSeen[index] = number;
        FirstPick = null;
        if (isMatch)
        {
            owners[first] = owners[index] = number;
            scores[seat]++;
        }
        else
        {
            turn = (turn + 1) % Players;
        }
        return true;
    }

    /// <summary>Only knows cards that were shown, and forgets them like a person would</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var left = Enumerable.Range(0, cards.Count).Where(i => owners[i] == null && i != FirstPick).ToList();
        var known = left.Where(i => lastSeen[i] > 0 && Random.Shared.NextDouble() < Math.Max(0.85 - (turns.Count - lastSeen[i]) * 0.06, 0.2)).ToList();

        if (FirstPick is not { } first)
        {
            var pair = known.GroupBy(i => cards[i].CardNumber).FirstOrDefault(group => group.Count() == 2);
            first = pair?.First() ?? PickNew();
            if (pair != null) known = [.. pair];
            Flip(seat, first);
            left.Remove(first);
        }
        Flip(seat, known.Where(i => i != first && cards[i].CardNumber == cards[first].CardNumber).Select(i => (int?)i).FirstOrDefault() ?? PickNew());

        int PickNew()
        {
            var fresh = left.Except(known).ToList();
            return Random.Shared.GetItems((fresh.Count > 0 ? fresh : left).ToArray(), 1)[0];
        }
    }

    // Two cards of the same number and color, for twelve of the thirteen numbers
    private static List<Card> DealPairs()
    {
        var numbers = Enumerable.Range(1, 13).ToArray();
        Random.Shared.Shuffle(numbers);
        var pairs = numbers.Take(Pairs).SelectMany((number, i) => (i % 2 == 0 ? new[] { Suit.Hearts, Suit.Diamonds } : [Suit.Clubs, Suit.Spades])
            .Select(suit => new Card { CardNumber = (Number)number, CardSuit = suit, FacingUp = false, Game = GameType.Solitaire }));
        return new Deck().Shuffle(pairs.ToList());
    }
}
