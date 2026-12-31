namespace Engines;

public enum PokerAction
{
    Fold,
    Call, // Or check, when there is nothing to call
    Raise
}

/// <param name="Seat">Who did it, or null for the dealer</param>
public record PokerLogEntry(int? Seat, string Text);

public class PokerSeat
{
    public int Chips { get; internal set; } = PokerGame.StartingChips;
    public List<Card> Cards { get; internal set; } = [];

    /// <summary>Chips put in during this betting round</summary>
    public int Bet { get; internal set; }

    /// <summary>Chips put in during the whole hand</summary>
    public int Committed { get; internal set; }
    public bool Folded { get; internal set; } = true;
    public bool IsAllIn => !Folded && Chips == 0;
    public string? LastAction { get; internal set; }

    /// <summary>Set once the hand is over</summary>
    public int Won { get; internal set; }
    public string? HandName { get; internal set; }

    internal bool HasActed, MayRaise;
}

/// <summary>
/// No-limit Texas Hold'em for 2 to 6 players, until one of them has all the chips.
/// The blinds double every few hands so that games finish.
/// </summary>
public class PokerGame : ITableGame<PokerGame>
{
    public const int StartingChips = 1000;
    public const int HandsPerLevel = 6;
    private const int FirstBigBlind = 20;
    private const int Simulations = 120;

    private readonly PokerSeat[] seats;
    private readonly Func<List<Card>>? newDeck; // For tests
    private List<Card> deck = [];
    private int minRaise;

    public IReadOnlyList<PokerSeat> Seats => seats;
    public List<Card> Board { get; } = [];

    /// <summary>What has happened in this hand</summary>
    public List<PokerLogEntry> Log { get; } = [];
    public int HandNumber { get; private set; }
    public int Button { get; private set; }
    public int BigBlind { get; private set; }
    public int CurrentBet { get; private set; }
    public int Pot => seats.Sum(seat => seat.Committed);
    public int? CurrentSeat { get; private set; }

    /// <summary>The hand is finished, and the next one starts when someone calls <see cref="NextHand"/></summary>
    public bool IsHandOver { get; private set; } = true;
    public bool IsOver => IsHandOver && seats.Count(seat => seat.Chips > 0) == 1;
    public IReadOnlyList<int> Winners => IsOver ? [Array.FindIndex(seats, seat => seat.Chips > 0)] : [];

    public PokerGame(int players, int button = 0, Func<List<Card>>? newDeck = null)
    {
        seats = Enumerable.Range(0, players).Select(_ => new PokerSeat()).ToArray();
        this.newDeck = newDeck;
        Button = button;
        StartHand();
    }

    public static PokerGame Create(int players, int firstSeat) => new(players, firstSeat);

    public bool IsActive(int seat) => seats[seat].Chips > 0 || (!IsHandOver && !seats[seat].Folded);

    public int ToCall(int seat) => Math.Min(CurrentBet - seats[seat].Bet, seats[seat].Chips);

    /// <summary>The most a player can raise to, which is going all in</summary>
    public int MaxRaise(int seat) => seats[seat].Bet + seats[seat].Chips;
    public int MinRaise(int seat) => Math.Min(CurrentBet + minRaise, MaxRaise(seat));

    public bool CanRaise(int seat) => CurrentSeat == seat && seats[seat].MayRaise && MaxRaise(seat) > CurrentBet
        && seats.Where((other, i) => i != seat && !other.Folded && other.Chips > 0).Any();

    /// <param name="raiseTo">The player's total bet for this round after raising</param>
    public bool Act(int seat, PokerAction action, int raiseTo = 0)
    {
        if (CurrentSeat != seat)
        {
            return false;
        }

        var player = seats[seat];
        switch (action)
        {
            case PokerAction.Fold:
                player.Folded = true;
                player.LastAction = "Folds";
                break;

            case PokerAction.Call:
                var toCall = ToCall(seat);
                Pay(player, toCall);
                player.LastAction = toCall == 0 ? "Checks" : player.IsAllIn ? "All in" : $"Calls {toCall}";
                break;

            case PokerAction.Raise:
                if (!CanRaise(seat) || raiseTo < MinRaise(seat) || raiseTo > MaxRaise(seat))
                {
                    return false;
                }

                var raisedBy = raiseTo - CurrentBet;
                player.LastAction = raiseTo == MaxRaise(seat) ? $"All in for {raiseTo}"
                    : CurrentBet == 0 ? $"Bets {raiseTo}" : $"Raises to {raiseTo}";
                Pay(player, raiseTo - player.Bet);
                CurrentBet = raiseTo;
                if (raisedBy >= minRaise) // A smaller all-in must be called, but doesn't let others raise again
                {
                    minRaise = raisedBy;
                    foreach (var other in seats) other.MayRaise = true;
                }
                break;

            default:
                return false;
        }

        Log.Add(new PokerLogEntry(seat, player.LastAction!));
        player.HasActed = true;
        player.MayRaise = false;
        NextTurn(seat);
        return true;
    }

    public bool NextHand()
    {
        if (!IsHandOver || IsOver)
        {
            return false;
        }

        Button = NextSeat(Button, seat => seat.Chips > 0);
        StartHand();
        return true;
    }

    private void StartHand()
    {
        HandNumber++;
        BigBlind = FirstBigBlind << Math.Min((HandNumber - 1) / HandsPerLevel, 12);
        IsHandOver = false;
        Board.Clear();
        Log.Clear();
        deck = newDeck?.Invoke() ?? Deck.NewShuffled(GameType.Solitaire); // 52 cards, no jokers
        foreach (var seat in seats)
        {
            seat.Folded = seat.Chips == 0;
            seat.Bet = seat.Committed = seat.Won = 0;
            seat.HandName = seat.LastAction = null;
            seat.Cards = seat.Folded ? [] : Draw(2);
            seat.HasActed = false;
            seat.MayRaise = true;
        }

        // With two players, the button posts the small blind
        var smallBlind = seats.Count(seat => !seat.Folded) == 2 ? Button : NextSeat(Button, seat => !seat.Folded);
        var bigBlind = NextSeat(smallBlind, seat => !seat.Folded);
        PostBlind(seats[smallBlind], BigBlind / 2, "Small blind");
        PostBlind(seats[bigBlind], BigBlind, "Big blind");
        CurrentBet = minRaise = BigBlind;
        NextTurn(bigBlind);
    }

    private static void PostBlind(PokerSeat seat, int amount, string name)
    {
        Pay(seat, Math.Min(amount, seat.Chips));
        seat.LastAction = name;
    }

    private static void Pay(PokerSeat seat, int amount)
    {
        seat.Chips -= amount;
        seat.Bet += amount;
        seat.Committed += amount;
    }

    private List<Card> Draw(int count)
    {
        var cards = deck.GetRange(0, count);
        deck.RemoveRange(0, count);
        return cards;
    }

    private int NextSeat(int from, Func<PokerSeat, bool> matches)
    {
        var seat = from;
        do
        {
            seat = (seat + 1) % seats.Length;
        } while (!matches(seats[seat]));
        return seat;
    }

    private void NextTurn(int from)
    {
        if (seats.Count(seat => !seat.Folded) == 1)
        {
            FinishHand();
            return;
        }

        while (true)
        {
            var othersCanBet = seats.Count(seat => !seat.Folded && seat.Chips > 0) > 1;
            // When the others are all in, there's only a decision if one of them bet more
            bool NeedsToAct(PokerSeat seat) => !seat.Folded && seat.Chips > 0
                && (othersCanBet ? seat.Bet < CurrentBet || !seat.HasActed
                    : seats.Any(other => !other.Folded && other.Bet > seat.Bet));

            if (seats.Any(NeedsToAct))
            {
                CurrentSeat = NextSeat(from, NeedsToAct);
                return;
            }

            if (Board.Count == 5)
            {
                FinishHand();
                return;
            }

            // Next betting round. If everyone is all in, this keeps dealing until the board is full.
            Board.AddRange(Draw(Board.Count == 0 ? 3 : 1));
            Log.Add(new PokerLogEntry(null, Board.Count switch { 3 => "Flop", 4 => "Turn", _ => "River" }));
            CurrentBet = 0;
            minRaise = BigBlind;
            foreach (var seat in seats)
            {
                seat.Bet = 0;
                seat.HasActed = false;
                seat.MayRaise = true;
                if (!seat.Folded && !seat.IsAllIn) seat.LastAction = null;
            }
            from = Button;
        }
    }

    private void FinishHand()
    {
        CurrentSeat = null;

        // Return the part of the largest bet that nobody matched
        var byCommitted = seats.OrderByDescending(seat => seat.Committed).ToList();
        var unmatched = byCommitted[0].Committed - byCommitted[1].Committed;
        byCommitted[0].Committed -= unmatched;
        byCommitted[0].Chips += unmatched;

        var players = seats.Where(seat => !seat.Folded).ToList();
        var scores = players.ToDictionary(seat => seat, _ => 0);
        if (players.Count > 1)
        {
            foreach (var player in players)
            {
                scores[player] = PokerHand.Score([.. player.Cards, .. Board]);
                player.HandName = PokerHand.Name(scores[player]);
            }
        }

        // Players can only win as much from each opponent as they put in themselves, so split the pot at each level
        var paidUpTo = 0;
        foreach (var level in players.Select(seat => seat.Committed).Distinct().Order())
        {
            var last = level == players.Max(seat => seat.Committed);
            var share = seats.Sum(seat => Math.Max((last ? seat.Committed : Math.Min(seat.Committed, level)) - paidUpTo, 0));
            var contenders = players.Where(seat => seat.Committed >= level).ToList();
            var best = contenders.Max(seat => scores[seat]);
            var winners = Enumerable.Range(1, seats.Length).Select(i => seats[(Button + i) % seats.Length])
                .Where(seat => contenders.Contains(seat) && scores[seat] == best).ToList();
            for (var i = 0; i < winners.Count; i++)
            {
                // Odd chips go to the first winners after the button
                winners[i].Won += share / winners.Count + (i < share % winners.Count ? 1 : 0);
            }
            paidUpTo = level;
        }

        foreach (var player in players)
        {
            player.Chips += player.Won;
        }
        IsHandOver = true;
    }

    /// <summary>Plays for whoever's turn it is, by estimating the odds from their own cards and the board</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat)
        {
            return;
        }

        var random = Random.Shared;
        var toCall = ToCall(seat);
        var opponents = seats.Count(other => !other.Folded) - 1;
        var chance = EstimateChance(seats[seat].Cards, opponents);
        var fairShare = 1.0 / (opponents + 1);
        var mood = random.NextDouble() * 0.1 - 0.05; // So it doesn't always play the same way

        var strong = chance + mood > fairShare * (toCall == 0 ? 1.35 : 1.6);
        var bluff = toCall == 0 && random.Next(100) < 7;
        if (CanRaise(seat) && (strong || bluff) && random.Next(100) < 70)
        {
            var size = (int)((Pot + toCall) * (0.5 + random.NextDouble() * 0.5));
            // Risking everything takes a really good hand
            var limit = chance > 0.75 ? MaxRaise(seat) : Math.Max(MinRaise(seat), MaxRaise(seat) / 3);
            var raiseTo = Math.Clamp((CurrentBet + size) / 10 * 10, MinRaise(seat), limit);
            if (raiseTo < MaxRaise(seat) || chance > 0.6)
            {
                Act(seat, PokerAction.Raise, raiseTo);
                return;
            }
        }

        var price = (double)toCall / (Pot + toCall);
        var worthCalling = toCall == 0 || chance + mood > price + (toCall > seats[seat].Chips / 2 ? 0.08 : 0);
        Act(seat, worthCalling ? PokerAction.Call : PokerAction.Fold);
    }

    private double EstimateChance(List<Card> cards, int opponents)
    {
        // Every card this player can't see is equally likely to be anywhere
        var unseen = new Deck().CreateDeck(GameType.Solitaire)
            .Where(card => !cards.Concat(Board).Any(seen => seen.CardNumber == card.CardNumber && seen.CardSuit == card.CardSuit))
            .ToArray();
        var needed = 5 - Board.Count + opponents * 2;
        var hand = new Card[7];
        Board.CopyTo(hand, 2);

        var wins = 0.0;
        for (var i = 0; i < Simulations; i++)
        {
            for (var j = 0; j < needed; j++)
            {
                var pick = Random.Shared.Next(j, unseen.Length);
                (unseen[j], unseen[pick]) = (unseen[pick], unseen[j]);
            }

            var next = 0;
            for (var j = 2 + Board.Count; j < 7; j++) hand[j] = unseen[next++];
            cards.CopyTo(hand);
            var own = PokerHand.Score(hand);

            var ties = 0;
            var lost = false;
            for (var opponent = 0; opponent < opponents && !lost; opponent++)
            {
                hand[0] = unseen[next++];
                hand[1] = unseen[next++];
                var score = PokerHand.Score(hand);
                lost = score > own;
                if (score == own) ties++;
            }
            if (!lost) wins += 1.0 / (ties + 1);
        }
        return wins / Simulations;
    }
}
