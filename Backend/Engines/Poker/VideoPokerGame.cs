namespace Engines;

public record VideoPokerPrize(string Name, int Pays);

/// <summary>
/// Video poker, "jacks or better": five cards, hold what you like, and draw once. Prizes are times the bet.
/// Reach the target to win the game; the game is lost when you can't afford the smallest bet.
/// </summary>
/// <param name="target">The chips to reach, or null to keep playing</param>
public class VideoPokerGame(int? target)
{
    public const int StartingChips = 500;
    public const int TargetChips = 1000;
    public const int MinBet = 10;
    public const int MaxBet = 100;
    private const int HandSize = 5;

    public static readonly IReadOnlyList<VideoPokerPrize> Prizes =
    [
        new("Royal flush", 250), new("Straight flush", 50), new("Four of a kind", 25), new("Full house", 9), new("Flush", 6),
        new("Straight", 4), new("Three of a kind", 3), new("Two pair", 2), new("Jacks or better", 1)
    ];

    private readonly int? target = target;
    private List<Card> deck = [];

    public int Chips { get; private set; } = StartingChips;
    public int Bet { get; private set; }
    public List<Card> Hand { get; } = [];

    /// <summary>Waiting for the player to choose which cards to hold</summary>
    public bool IsHolding { get; private set; }

    /// <summary>The prize that the cards on the table are worth, or null</summary>
    public string? HandName => Hand.Count == 0 ? null : PrizeFor(Hand)?.Name;

    /// <summary>What the finished hand paid</summary>
    public int Won { get; private set; }
    public bool IsWon => !IsHolding && Chips >= target;
    public bool IsLost => !IsHolding && Chips < MinBet;

    public VideoPokerGame() : this(TargetChips) { }

    public bool Deal(int bet) => Deal(bet, Deck.NewShuffled(GameType.Solitaire));

    public bool Deal(int bet, List<Card> cards)
    {
        if (IsHolding || IsWon || IsLost || bet < MinBet || bet > MaxBet || bet % MinBet != 0 || bet > Chips) return false;

        deck = cards;
        Chips -= Bet = bet;
        Won = 0;
        Hand.Clear();
        Hand.AddRange(deck.GetRange(0, HandSize));
        IsHolding = true;
        return true;
    }

    /// <summary>Replaces every card that isn't held, and pays out</summary>
    public bool Draw(IReadOnlyCollection<int> held)
    {
        if (!IsHolding || held.Any(index => index is < 0 or >= HandSize)) return false;

        var next = HandSize;
        for (var i = 0; i < HandSize; i++)
        {
            if (!held.Contains(i)) Hand[i] = deck[next++];
        }
        IsHolding = false;
        Won = Bet * (PrizeFor(Hand)?.Pays ?? 0);
        Chips += Won;
        return true;
    }

    public static VideoPokerPrize? PrizeFor(List<Card> hand)
    {
        var name = PokerHand.Name(PokerHand.Score(hand.ToArray()));
        if (name == "Pair")
        {
            var pair = hand.GroupBy(card => card.CardNumber).First(group => group.Count() == 2).Key;
            name = pair is Number.Ace or >= Number.Jack ? "Jacks or better" : "";
        }
        return Prizes.FirstOrDefault(prize => prize.Name == name);
    }
}
