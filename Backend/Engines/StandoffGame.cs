namespace Engines;

public record StandoffPlay(int Seat, Card Card);

/// <param name="Winner">The seat that took the cards, or null if the round was tied</param>
public record StandoffRound(int Number, IReadOnlyList<StandoffPlay> Plays, int? Winner, int CardsWon);

/// <summary>
/// A variation on War in which players choose their cards, for 2 to 6 players. Everyone holds a hand of five from their own share of the deck.
/// The leader plays a card face up and the others answer in turn. The highest card takes them all, and the winner
/// leads next. A tie for highest is war: everyone adds face-down cards to the pot, and the next round takes everything.
/// Aces are low, unless there is a joker in the round: then they are the highest. Most captured cards wins.
/// </summary>
public class StandoffGame : ITableGame<StandoffGame>
{
    private const int MinPlayers = 2;
    private const int MaxPlayers = 6;
    public const int HandSize = 5;
    public const int WarStake = 2;

    private readonly List<Card>[] decks;
    private readonly List<Card>[] hands;
    private readonly int[] scores;
    private readonly List<StandoffPlay> table = [];
    private int leader;

    public int Players { get; }
    public int CardsInPlay { get; }
    public IReadOnlyList<int> Scores => scores;

    /// <summary>Cards played so far in the current round</summary>
    public IReadOnlyList<StandoffPlay> Table => table;

    /// <summary>Cards left over from tied rounds</summary>
    public int Pot { get; private set; }
    public StandoffRound? LastRound { get; private set; }
    private int Turn => (leader + table.Count) % Players;
    public int? CurrentSeat => IsOver ? null : Turn;
    public int DeckCount => decks[0].Count; // Everyone always has the same number left

    public IReadOnlyList<Card> Hand(int seat) => hands[seat];

    // Over when the cards run out, or when nobody can catch the leader any more
    public bool IsOver
    {
        get
        {
            if (table.Count > 0) return false;
            if (hands[0].Count == 0) return true;
            var best = scores.OrderDescending().Take(2).ToList();
            return best[0] > best[1] + CardsInPlay - scores.Sum();
        }
    }

    /// <summary>The seats with the most cards once the game is over; more than one means a draw</summary>
    public IReadOnlyList<int> Winners =>
        IsOver ? Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max()).ToList() : [];

    public StandoffGame(int players, int leader = 0) : this(Deck.NewShuffled(GameType.Standoff), players, leader) { }

    public static StandoffGame Create(int players, int firstSeat) => new(players, firstSeat);

    public bool IsActive(int seat) => true; // Nobody is knocked out

    public StandoffGame(List<Card> cards, int players, int leader = 0)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(players, MinPlayers);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(players, MaxPlayers);

        Players = players;
        this.leader = leader;
        scores = new int[players];
        hands = Enumerable.Range(0, players).Select(_ => new List<Card>()).ToArray();
        decks = Enumerable.Range(0, players).Select(_ => new List<Card>()).ToArray();

        // Everyone gets the same number of cards; any left over aren't used
        CardsInPlay = cards.Count - cards.Count % players;
        for (var i = 0; i < CardsInPlay; i++)
        {
            decks[i % players].Add(cards[i]);
        }
        Refill();
    }

    public bool Play(int seat, int handIndex)
    {
        if (IsOver || seat != CurrentSeat || handIndex < 0 || handIndex >= hands[seat].Count)
        {
            return false;
        }

        table.Add(new StandoffPlay(seat, hands[seat][handIndex]));
        hands[seat].RemoveAt(handIndex);
        if (table.Count == Players)
        {
            FinishRound();
        }
        return true;
    }

    /// <summary>Lets the computer choose a card for whoever's turn it is. It only looks at that hand and the table.</summary>
    public void PlayComputerTurn()
    {
        if (!IsOver)
        {
            var hand = hands[Turn];
            Play(Turn, hand.IndexOf(table.Count == 0 ? ChooseLead(hand) : ChooseAnswer(hand)));
        }
    }

    /// <summary>The seats that played the highest card; more than one means the round is tied</summary>
    public static IReadOnlyList<int> HighestSeats(IReadOnlyList<StandoffPlay> plays)
    {
        var hasJoker = plays.Any(play => play.Card.CardNumber == Number.Joker);
        var highest = plays.Max(play => Strength(play.Card));
        return plays.Where(play => Strength(play.Card) == highest).Select(play => play.Seat).ToList();

        int Strength(Card card) => card.CardNumber == Number.Ace && hasJoker ? 15 : card.GetCardValue();
    }

    private void FinishRound()
    {
        var highest = HighestSeats(table);
        int? winner = highest.Count == 1 ? highest[0] : null;
        var atStake = Pot + table.Count;
        LastRound = new StandoffRound((LastRound?.Number ?? 0) + 1, table.ToList(), winner, winner == null ? 0 : atStake);
        table.Clear();

        if (winner is { } seat)
        {
            scores[seat] += atStake;
            Pot = 0;
            leader = seat;
        }
        else
        {
            var stake = Math.Min(WarStake, DeckCount);
            foreach (var deck in decks)
            {
                deck.RemoveRange(0, stake);
            }
            Pot = atStake + stake * Players;
        }

        Refill();
    }

    // Win as cheaply as possible; if that can't be done, give up the lowest card, keeping aces for jokers
    private Card ChooseAnswer(List<Card> hand) =>
        hand.Where(card => HighestSeats([.. table, new StandoffPlay(Turn, card)]) is [var seat] && seat == Turn)
            .MinBy(card => card.GetCardValue())
        ?? hand.OrderBy(card => card.CardNumber == Number.Ace).ThenBy(card => card.GetCardValue()).First();

    // Go all in when there is a pot. Otherwise mix it up so the lead can't be predicted.
    private Card ChooseLead(List<Card> hand)
    {
        var byStrength = hand.OrderBy(card => card.GetCardValue()).ToList();
        var roll = Random.Shared.Next(10);
        return Pot > 0 || roll < 3 ? byStrength[^1]
            : roll < 6 ? byStrength[byStrength.Count / 2]
            : byStrength[0];
    }

    private void Refill()
    {
        for (var seat = 0; seat < Players; seat++)
        {
            var count = Math.Min(HandSize - hands[seat].Count, decks[seat].Count);
            hands[seat].AddRange(decks[seat].GetRange(0, count));
            decks[seat].RemoveRange(0, count);
        }
    }
}
