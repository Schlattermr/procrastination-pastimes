namespace Engines;

/// <summary>What a player did on their last turn</summary>
/// <param name="Chosen">The suit picked with an eight</param>
public record CrazyEightsTurn(Card? Played, Suit? Chosen, bool Drew);

/// <summary>
/// Crazy Eights for 2 to 6 players. Match the suit or number of the last card, or play an eight and pick the suit.
/// Whoever can't play draws one card, and may play it if it fits. The first to run out of cards wins.
/// </summary>
public class CrazyEightsGame : ITableGame<CrazyEightsGame>
{
    private readonly List<Card>[] hands;
    private readonly CrazyEightsTurn?[] lastTurns;
    private readonly List<Card> discard = [];
    private List<Card> stock;
    private int turn;
    private int passes; // In a row, by players who couldn't draw either

    public int Players => hands.Length;
    public Suit Suit { get; private set; }
    public Card Top => discard[^1];
    public int StockCount => stock.Count;

    /// <summary>The current player drew a card that fits, and can play or keep it</summary>
    public bool HasDrawn { get; private set; }
    public IReadOnlyList<CrazyEightsTurn?> LastTurns => lastTurns;
    public IReadOnlyList<Card> Hand(int seat) => hands[seat];
    public int? CurrentSeat => IsOver ? null : turn;
    public bool IsOver => hands.Any(hand => hand.Count == 0) || passes >= Players;

    /// <summary>If nobody can move any more, the fewest cards win</summary>
    public IReadOnlyList<int> Winners =>
        IsOver ? Enumerable.Range(0, Players).Where(seat => hands[seat].Count == hands.Min(hand => hand.Count)).ToList() : [];

    public CrazyEightsGame(int players, int firstSeat = 0) : this(Deck.NewShuffled(GameType.Solitaire), players, firstSeat) { }

    public CrazyEightsGame(List<Card> cards, int players, int firstSeat = 0)
    {
        var size = players == 2 ? 7 : 5;
        hands = Enumerable.Range(0, players).Select(seat => cards.GetRange(seat * size, size)).ToArray();
        foreach (var hand in hands) Sort(hand);
        lastTurns = new CrazyEightsTurn?[players];
        stock = cards.GetRange(players * size, cards.Count - players * size);
        turn = firstSeat;

        var first = stock.FindIndex(card => card.CardNumber != Number.Eight);
        discard.Add(stock[first]);
        stock.RemoveAt(first);
        Suit = (Suit)Top.CardSuit!;
    }

    public static CrazyEightsGame Create(int players, int firstSeat) => new(players, firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    public bool Fits(Card card) => card.CardNumber == Number.Eight || card.CardSuit == Suit || card.CardNumber == Top.CardNumber;

    /// <param name="suit">The suit to continue with; only used for eights</param>
    public bool Play(int seat, int handIndex, Suit? suit = null)
    {
        if (seat != CurrentSeat || handIndex < 0 || handIndex >= hands[seat].Count || !Fits(hands[seat][handIndex])) return false;

        var card = hands[seat][handIndex];
        var isEight = card.CardNumber == Number.Eight;
        if (isEight && suit is not (Suit.Clubs or Suit.Diamonds or Suit.Hearts or Suit.Spades)) return false;

        hands[seat].RemoveAt(handIndex);
        discard.Add(card);
        Suit = isEight ? suit!.Value : (Suit)card.CardSuit!;
        lastTurns[seat] = new CrazyEightsTurn(card, isEight ? suit : null, HasDrawn);
        passes = 0;
        EndTurn();
        return true;
    }

    /// <summary>Takes a card. If it doesn't fit, that is the whole turn.</summary>
    public bool Draw(int seat)
    {
        if (seat != CurrentSeat || HasDrawn) return false;

        if (stock.Count == 0 && discard.Count > 1)
        {
            stock = new Deck().Shuffle(discard.GetRange(0, discard.Count - 1));
            discard.RemoveRange(0, discard.Count - 1);
        }
        if (stock.Count == 0)
        {
            if (hands[seat].Any(Fits)) return false;
            passes++;
            lastTurns[seat] = new CrazyEightsTurn(null, null, false);
            EndTurn();
            return true;
        }

        var card = stock[0];
        stock.RemoveAt(0);
        hands[seat].Add(card);
        Sort(hands[seat]);
        passes = 0;
        HasDrawn = true;
        if (!Fits(card)) Keep(seat);
        return true;
    }

    /// <summary>Ends the turn without playing, which is only possible after drawing</summary>
    public bool Keep(int seat)
    {
        if (seat != CurrentSeat || !HasDrawn) return false;

        lastTurns[seat] = new CrazyEightsTurn(null, null, true);
        EndTurn();
        return true;
    }

    /// <summary>Plays from the suit it has most of, and saves eights for when nothing else fits</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var hand = hands[seat];
        int CountOf(Suit? suit) => hand.Count(card => card.CardSuit == suit && card.CardNumber != Number.Eight);
        var best = hand.Where(Fits).OrderBy(card => card.CardNumber == Number.Eight).ThenByDescending(card => CountOf(card.CardSuit)).FirstOrDefault();
        if (best == null) Draw(seat);
        else Play(seat, hand.IndexOf(best), Enum.GetValues<Suit>().Take(4).MaxBy(suit => CountOf(suit)));
    }

    private void EndTurn()
    {
        HasDrawn = false;
        turn = (turn + 1) % Players;
    }

    private static void Sort(List<Card> hand) =>
        hand.Sort((a, b) => (a.CardSuit, a.CardNumber).CompareTo((b.CardSuit, b.CardNumber)));
}
