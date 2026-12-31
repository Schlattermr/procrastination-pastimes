namespace Engines;

public class BlackjackHand
{
    public List<Card> Cards { get; } = [];
    public int Bet { get; internal set; }
    public bool IsDone { get; internal set; }

    /// <summary>"blackjack", "win", "push", "lose" or "bust" once the round is over</summary>
    public string? Result { get; internal set; }

    public int Total => Count().Total;
    public bool IsBust => Total > 21;

    /// <summary>Has an ace that counts as 11, so another card can't bust it</summary>
    public bool IsSoft => Count().Soft;

    /// <summary>An ace is counted as 11 whenever that doesn't go over 21</summary>
    private (int Total, bool Soft) Count()
    {
        var total = Cards.Sum(card => Math.Min(card.GetCardValue(), 10));
        var soft = total <= 11 && Cards.Any(card => card.CardNumber == Number.Ace);
        return (soft ? total + 10 : total, soft);
    }
}

/// <summary>Four decks that cards are drawn from. It is shuffled again when it runs low.</summary>
public class BlackjackShoe
{
    private const int Decks = 4;
    private readonly bool isFixed;
    private List<Card> cards = [];

    public BlackjackShoe() { }

    /// <summary>For tests: deals these cards in order</summary>
    public BlackjackShoe(List<Card> cards)
    {
        this.cards = cards;
        isFixed = true;
    }

    public void ShuffleIfLow()
    {
        if (isFixed || cards.Count >= 52) return;
        cards = Enumerable.Range(0, Decks).SelectMany(_ => Deck.NewShuffled(GameType.Solitaire)).ToList();
        new Deck().Shuffle(cards);
    }

    public void DealTo(BlackjackHand hand)
    {
        if (cards.Count == 0) ShuffleIfLow(); // Only a very long round at a full table gets this far
        hand.Cards.Add(cards[0]);
        cards.RemoveAt(0);
    }

    /// <summary>The dealer draws to 16 and stands on 17</summary>
    public void PlayDealer(BlackjackHand dealer)
    {
        while (dealer.Total < 17) DealTo(dealer);
    }
}

/// <summary>One player's chips and hands. Blackjack pays 3 to 2, and a hand can be split up to three times.</summary>
public class BlackjackPlayer
{
    public const int StartingChips = 500;
    public const int MinBet = 10;
    public const int MaxBet = 100;
    private const int MaxHands = 4;

    public int Chips { get; private set; } = StartingChips;
    public List<BlackjackHand> Hands { get; } = [];

    /// <summary>The hand being played, or null if this player is done</summary>
    public int? ActiveHand { get; private set; }
    public bool CanDouble => Active is { Cards.Count: 2 } hand && Chips >= hand.Bet;
    public bool CanSplit => Active is { Cards.Count: 2 } hand && Chips >= hand.Bet && Hands.Count < MaxHands
        && Math.Min(hand.Cards[0].GetCardValue(), 10) == Math.Min(hand.Cards[1].GetCardValue(), 10);
    public BlackjackHand? Active => ActiveHand is { } index ? Hands[index] : null;
    private bool HasBlackjack => Hands is [{ Cards.Count: 2, Total: 21 }]; // 21 after a split doesn't count

    /// <summary>The dealer only has to draw if this is true for someone</summary>
    public bool NeedsDealer => !HasBlackjack && Hands.Any(hand => !hand.IsBust);

    public bool CanBet(int bet) => bet is >= MinBet and <= MaxBet && bet % MinBet == 0 && bet <= Chips;

    public void StartRound(int bet)
    {
        Chips -= bet;
        Hands.Clear();
        Hands.Add(new BlackjackHand { Bet = bet });
        ActiveHand = 0;
    }

    /// <summary>For someone who isn't in this round</summary>
    public void SitOut() => Hands.Clear();

    /// <summary>Moves on from hands that are finished, such as a blackjack that was just dealt</summary>
    public void EndTurnIfDone(bool dealerHasBlackjack)
    {
        if (ActiveHand != null && (dealerHasBlackjack || Hands[0].Total == 21))
        {
            Hands[0].IsDone = true;
            NextHand();
        }
    }

    public bool Hit(BlackjackShoe shoe)
    {
        if (Active is not { } hand) return false;

        shoe.DealTo(hand);
        if (hand.Total >= 21) hand.IsDone = true;
        NextHand();
        return true;
    }

    public bool Stand()
    {
        if (Active is not { } hand) return false;

        hand.IsDone = true;
        NextHand();
        return true;
    }

    /// <summary>Doubles the bet for exactly one more card</summary>
    public bool Double(BlackjackShoe shoe)
    {
        if (!CanDouble) return false;

        var hand = Active!;
        Chips -= hand.Bet;
        hand.Bet *= 2;
        shoe.DealTo(hand);
        hand.IsDone = true;
        NextHand();
        return true;
    }

    /// <summary>Turns two cards of equal value into two hands with the same bet</summary>
    public bool Split(BlackjackShoe shoe)
    {
        if (!CanSplit) return false;

        var hand = Active!;
        var aces = hand.Cards[0].CardNumber == Number.Ace;
        var newHand = new BlackjackHand { Bet = hand.Bet };
        Chips -= hand.Bet;
        newHand.Cards.Add(hand.Cards[1]);
        hand.Cards.RemoveAt(1);
        Hands.Insert(ActiveHand!.Value + 1, newHand);
        foreach (var split in (BlackjackHand[])[hand, newHand])
        {
            shoe.DealTo(split);
            split.IsDone = aces || split.Total == 21; // Split aces only get one card each
        }
        NextHand();
        return true;
    }

    /// <summary>Compares every hand with the dealer's, and pays out</summary>
    public void Settle(BlackjackHand dealer)
    {
        var dealerBlackjack = dealer is { Cards.Count: 2, Total: 21 };
        var blackjack = HasBlackjack;
        foreach (var hand in Hands)
        {
            (hand.Result, var paid) = hand switch
            {
                { IsBust: true } => ("bust", 0),
                _ when blackjack && !dealerBlackjack => ("blackjack", hand.Bet * 5 / 2),
                _ when dealerBlackjack && !blackjack => ("lose", 0),
                _ when dealer.IsBust || hand.Total > dealer.Total => ("win", hand.Bet * 2),
                _ when hand.Total == dealer.Total => ("push", hand.Bet),
                _ => ("lose", 0)
            };
            Chips += paid;
        }
    }

    private void NextHand()
    {
        var next = Hands.FindIndex(hand => !hand.IsDone);
        ActiveHand = next >= 0 ? next : null;
    }
}

/// <summary>
/// Blackjack for one player against the dealer. Reach the target to win the game; it's lost when you can't afford the smallest bet.
/// </summary>
public class BlackjackGame
{
    public const int TargetChips = 1000;

    private readonly BlackjackPlayer player = new();
    private readonly BlackjackShoe shoe = new();

    public int Chips => player.Chips;
    public BlackjackHand Dealer { get; private set; } = new();
    public List<BlackjackHand> Hands => player.Hands;

    /// <summary>The hand being played, or null between rounds</summary>
    public int? ActiveHand => player.ActiveHand;
    public bool IsRoundOver => ActiveHand == null;

    public bool IsWon => IsRoundOver && Chips >= TargetChips;
    public bool IsLost => IsRoundOver && Chips < BlackjackPlayer.MinBet;
    public bool CanDouble => player.CanDouble;
    public bool CanSplit => player.CanSplit;

    public BlackjackGame() { }

    /// <summary>For tests: deals these cards in order</summary>
    public BlackjackGame(List<Card> cards) => shoe = new BlackjackShoe(cards);

    public bool Deal(int bet)
    {
        if (!IsRoundOver || IsWon || IsLost || !player.CanBet(bet)) return false;

        shoe.ShuffleIfLow();
        Dealer = new BlackjackHand();
        player.StartRound(bet);
        for (var i = 0; i < 2; i++)
        {
            shoe.DealTo(Hands[0]);
            shoe.DealTo(Dealer);
        }
        player.EndTurnIfDone(Dealer.Total == 21);
        return FinishIfDone(true);
    }

    public bool Hit() => FinishIfDone(player.Hit(shoe));
    public bool Stand() => FinishIfDone(player.Stand());
    public bool Double() => FinishIfDone(player.Double(shoe));
    public bool Split() => FinishIfDone(player.Split(shoe));

    private bool FinishIfDone(bool played)
    {
        if (played && IsRoundOver)
        {
            if (player.NeedsDealer) shoe.PlayDealer(Dealer);
            player.Settle(Dealer);
        }
        return played;
    }
}
