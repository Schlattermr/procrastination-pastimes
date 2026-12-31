namespace Engines;

public record HeartsPlay(int Seat, Card Card);
public record HeartsTrick(int Number, IReadOnlyList<HeartsPlay> Plays, int Winner, int Points);

/// <summary>
/// Hearts for four players. Every heart costs a point and the queen of spades 13, unless one player takes all 26:
/// then everyone else gets them. Hands are played until someone reaches 50 points, and the lowest score wins.
/// </summary>
public class HeartsGame : ITableGame<HeartsGame>
{
    public const int Players = 4;
    public const int PointLimit = 50;
    private const int PassCount = 3;

    private readonly List<Card>[] hands = [[], [], [], []];
    private readonly List<Card>?[] passed = new List<Card>?[Players];
    private readonly List<Card>?[] received = new List<Card>?[Players];
    private readonly List<HeartsPlay> table = [];
    private readonly int[] scores = new int[Players];
    private int[] points = new int[Players];
    private int leader;

    public static int MinSeats => Players;
    public static int MaxSeats => Players;

    public int HandNumber { get; private set; }

    /// <summary>How many seats to the left cards are passed this hand; 0 is no passing</summary>
    public int PassTo => (HandNumber % 4) switch { 1 => 1, 2 => 3, 3 => 2, _ => 0 };
    public bool IsPassing { get; private set; }
    public bool HeartsBroken { get; private set; }
    public IReadOnlyList<HeartsPlay> Table => table;
    public HeartsTrick? LastTrick { get; private set; }
    public IReadOnlyList<int> Scores => scores;

    /// <summary>Points taken in this hand</summary>
    public IReadOnlyList<int> Points => points;

    /// <summary>What the previous hand cost everyone</summary>
    public IReadOnlyList<int>? LastHand { get; private set; }
    public IReadOnlyList<Card> Hand(int seat) => hands[seat];
    public IReadOnlyList<Card>? Received(int seat) => received[seat];
    public bool HasPassed(int seat) => passed[seat] != null;

    // Everyone passes at the same time. Naming the first who hasn't lets the computer take its turns.
    public int? CurrentSeat => IsOver ? null : IsPassing ? Array.IndexOf(passed, null) : (leader + table.Count) % Players;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver ? Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Min()).ToList() : [];

    public HeartsGame() : this(Deck.NewShuffled(GameType.Solitaire)) { }
    public HeartsGame(List<Card> cards) => Deal(cards);

    public static HeartsGame Create(int players, int firstSeat) => new();
    public bool IsActive(int seat) => true; // Nobody is knocked out

    /// <summary>Chooses three cards for another player. They change hands once everyone has chosen.</summary>
    public bool Pass(int seat, IReadOnlyList<int> handIndexes)
    {
        if (!IsPassing || passed[seat] != null || handIndexes.Count != PassCount || handIndexes.Distinct().Count() != PassCount
            || handIndexes.Any(index => index < 0 || index >= hands[seat].Count)) return false;

        passed[seat] = handIndexes.Select(index => hands[seat][index]).ToList();
        if (passed.Contains(null)) return true;

        for (var from = 0; from < Players; from++)
        {
            var to = (from + PassTo) % Players;
            hands[from].RemoveAll(passed[from]!.Contains);
            hands[to].AddRange(passed[from]!);
            received[to] = passed[from];
        }
        foreach (var hand in hands) Sort(hand);
        StartTricks();
        return true;
    }

    public bool MayPlay(int seat, Card card)
    {
        if (seat != CurrentSeat || IsPassing) return false;

        var hand = hands[seat];
        var firstTrick = hands.Max(cards => cards.Count) == 13;
        if (table.Count == 0)
        {
            if (firstTrick) return card is { CardNumber: Number.Two, CardSuit: Suit.Clubs };
            return card.CardSuit != Suit.Hearts || HeartsBroken || hand.All(other => other.CardSuit == Suit.Hearts);
        }

        var suit = table[0].Card.CardSuit;
        if (hand.Any(other => other.CardSuit == suit)) return card.CardSuit == suit;
        return !firstTrick || PointsOf(card) == 0 || hand.All(other => PointsOf(other) > 0);
    }

    public bool Play(int seat, int handIndex)
    {
        if (seat != CurrentSeat || IsPassing || handIndex < 0 || handIndex >= hands[seat].Count || !MayPlay(seat, hands[seat][handIndex])) return false;

        var card = hands[seat][handIndex];
        hands[seat].RemoveAt(handIndex);
        table.Add(new HeartsPlay(seat, card));
        HeartsBroken |= card.CardSuit == Suit.Hearts;
        if (table.Count == Players) FinishTrick();
        return true;
    }

    /// <summary>Only uses its own hand and the cards that were played</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var hand = hands[seat];
        if (IsPassing)
        {
            Pass(seat, hand.OrderByDescending(card => Danger(hand, card)).Take(PassCount).Select(card => hand.IndexOf(card)).ToList());
            return;
        }

        var options = hand.Where(card => MayPlay(seat, card)).ToList();
        Play(seat, hand.IndexOf(table.Count == 0 ? ChooseLead(hand, options) : ChooseAnswer(options)));
    }

    public static int PointsOf(Card card) => card.CardSuit == Suit.Hearts ? 1 : IsQueenOfSpades(card) ? 13 : 0;

    private static bool IsQueenOfSpades(Card card) => card is { CardNumber: Number.Queen, CardSuit: Suit.Spades };
    private static int Rank(Card card) => card.CardNumber == Number.Ace ? 14 : (int)card.CardNumber;

    // How much a card is worth getting rid of. High spades are safe behind enough low ones.
    private static int Danger(List<Card> hand, Card card)
    {
        if (card.CardSuit == Suit.Spades)
        {
            var guards = hand.Count(other => other.CardSuit == Suit.Spades && Rank(other) < 12);
            return Rank(card) < 12 || guards >= 4 ? 0 : IsQueenOfSpades(card) ? 40 : 30;
        }
        var suitSize = hand.Count(other => other.CardSuit == card.CardSuit);
        return Rank(card) + (card.CardSuit == Suit.Hearts ? 3 : 0) + (suitSize <= 3 ? 4 : 0);
    }

    // Leads low, and avoids high spades that could catch the queen
    private static Card ChooseLead(List<Card> hand, List<Card> options) =>
        options.MinBy(card => Rank(card) + (card.CardSuit == Suit.Spades && Rank(card) >= 12 ? 20 : 0) + (card.CardSuit == Suit.Hearts ? 2 : 0)
            + hand.Count(other => other.CardSuit == card.CardSuit) * 0.3)!;

    private Card ChooseAnswer(List<Card> options)
    {
        var suit = table[0].Card.CardSuit;
        if (options[0].CardSuit != suit) // Can't follow: give away the worst card
        {
            return options.MaxBy(card => IsQueenOfSpades(card) ? 100 : Rank(card)
                + (card.CardSuit == Suit.Hearts ? 10 : 0) + (card.CardSuit == Suit.Spades && Rank(card) > 12 ? 12 : 0))!;
        }

        var highest = table.Where(play => play.Card.CardSuit == suit).Max(play => Rank(play.Card));
        if (options.Where(card => Rank(card) < highest).OrderByDescending(IsQueenOfSpades).ThenByDescending(Rank).FirstOrDefault() is { } safe) return safe;

        // Has to go over the others. If nothing can go wrong any more, use it to lose a high card.
        var harmless = table.Count == Players - 1 && table.Sum(play => PointsOf(play.Card)) == 0;
        var ordered = options.OrderBy(IsQueenOfSpades).ThenBy(card => harmless ? -Rank(card) : Rank(card));
        return ordered.First();
    }

    private void Deal(List<Card> cards)
    {
        HandNumber++;
        points = new int[Players];
        HeartsBroken = false;
        for (var seat = 0; seat < Players; seat++)
        {
            hands[seat].Clear();
            hands[seat].AddRange(cards.GetRange(seat * 13, 13));
            Sort(hands[seat]);
            passed[seat] = received[seat] = null;
        }
        IsPassing = PassTo != 0;
        if (!IsPassing) StartTricks();
    }

    private void StartTricks()
    {
        IsPassing = false;
        leader = Array.FindIndex(hands, hand => hand.Any(card => card is { CardNumber: Number.Two, CardSuit: Suit.Clubs }));
    }

    private void FinishTrick()
    {
        var suit = table[0].Card.CardSuit;
        var winner = table.Where(play => play.Card.CardSuit == suit).MaxBy(play => Rank(play.Card))!.Seat;
        var cost = table.Sum(play => PointsOf(play.Card));
        LastTrick = new HeartsTrick((LastTrick?.Number ?? 0) + 1, table.ToList(), winner, cost);
        points[winner] += cost;
        table.Clear();
        leader = winner;
        if (hands[0].Count > 0) return;

        if (points.Contains(26)) points = points.Select(taken => 26 - taken).ToArray(); // Shot the moon
        for (var seat = 0; seat < Players; seat++) scores[seat] += points[seat];
        LastHand = points.ToList();
        if (scores.Max() >= PointLimit) IsOver = true;
        else Deal(Deck.NewShuffled(GameType.Solitaire));
    }

    // Clubs, diamonds, spades, hearts, so the colors alternate
    private static void Sort(List<Card> hand) => hand.Sort((a, b) => Order(a).CompareTo(Order(b)));
    private static int Order(Card card) => card.CardSuit switch { Suit.Clubs => 0, Suit.Diamonds => 1, Suit.Spades => 2, _ => 3 } * 20 + Rank(card);
}
