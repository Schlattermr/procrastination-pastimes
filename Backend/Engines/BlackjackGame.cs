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

    /// <summary>An ace is counted as 11 whenever that doesn't go over 21</summary>
    private (int Total, bool Soft) Count()
    {
        var total = Cards.Sum(card => Math.Min(card.GetCardValue(), 10));
        var soft = total <= 11 && Cards.Any(card => card.CardNumber == Number.Ace);
        return (soft ? total + 10 : total, soft);
    }
}

/// <summary>
/// Blackjack against the dealer. Reach the target to win the game; the game is lost when you can't afford the smallest bet.
/// Dealer stands on 17, blackjack pays 3 to 2, and a hand can be split up to three times.
/// </summary>
public class BlackjackGame
{
    public const int StartingChips = 500;
    public const int TargetChips = 1000;
    public const int MinBet = 10;
    public const int MaxBet = 100;
    private const int MaxHands = 4;
    private const int DecksInShoe = 4;

    private readonly bool fixedShoe;
    private List<Card> shoe = [];

    public int Chips { get; private set; } = StartingChips;
    public BlackjackHand Dealer { get; private set; } = new();
    public List<BlackjackHand> Hands { get; } = [];

    /// <summary>The hand being played, or null between rounds</summary>
    public int? ActiveHand { get; private set; }
    public bool IsRoundOver => ActiveHand == null;

    public bool IsWon => IsRoundOver && Chips >= TargetChips;
    public bool IsLost => IsRoundOver && Chips < MinBet;
    public bool CanDouble => Active is { Cards.Count: 2 } hand && Chips >= hand.Bet;
    public bool CanSplit => Active is { Cards.Count: 2 } hand && Chips >= hand.Bet && Hands.Count < MaxHands
        && Math.Min(hand.Cards[0].GetCardValue(), 10) == Math.Min(hand.Cards[1].GetCardValue(), 10);

    private BlackjackHand? Active => ActiveHand is { } index ? Hands[index] : null;

    public BlackjackGame() { }

    /// <summary>For tests: deals these cards in order</summary>
    public BlackjackGame(List<Card> cards)
    {
        shoe = cards;
        fixedShoe = true;
    }

    public bool Deal(int bet)
    {
        if (!IsRoundOver || IsWon || IsLost || bet < MinBet || bet > MaxBet || bet % MinBet != 0 || bet > Chips)
        {
            return false;
        }

        if (!fixedShoe && shoe.Count < 52)
        {
            shoe = Enumerable.Range(0, DecksInShoe).SelectMany(_ => Deck.NewShuffled(GameType.Solitaire)).ToList();
            new Deck().Shuffle(shoe);
        }

        Chips -= bet;
        Dealer = new BlackjackHand();
        Hands.Clear();
        Hands.Add(new BlackjackHand { Bet = bet });
        for (var i = 0; i < 2; i++)
        {
            DrawTo(Hands[0]);
            DrawTo(Dealer);
        }

        ActiveHand = 0;
        if (Hands[0].Total == 21 || Dealer.Total == 21)
        {
            Hands[0].IsDone = true;
            FinishRound();
        }
        return true;
    }

    public bool Hit()
    {
        if (Active is not { } hand)
        {
            return false;
        }

        DrawTo(hand);
        if (hand.Total >= 21)
        {
            hand.IsDone = true;
        }
        NextHand();
        return true;
    }

    public bool Stand()
    {
        if (Active is not { } hand)
        {
            return false;
        }

        hand.IsDone = true;
        NextHand();
        return true;
    }

    /// <summary>Doubles the bet for exactly one more card</summary>
    public bool Double()
    {
        if (!CanDouble)
        {
            return false;
        }

        var hand = Active!;
        Chips -= hand.Bet;
        hand.Bet *= 2;
        DrawTo(hand);
        hand.IsDone = true;
        NextHand();
        return true;
    }

    /// <summary>Turns two cards of equal value into two hands with the same bet</summary>
    public bool Split()
    {
        if (!CanSplit)
        {
            return false;
        }

        var hand = Active!;
        var aces = hand.Cards[0].CardNumber == Number.Ace;
        var newHand = new BlackjackHand { Bet = hand.Bet };
        Chips -= hand.Bet;
        newHand.Cards.Add(hand.Cards[1]);
        hand.Cards.RemoveAt(1);
        Hands.Insert(ActiveHand!.Value + 1, newHand);
        foreach (var split in (BlackjackHand[])[hand, newHand])
        {
            DrawTo(split);
            split.IsDone = aces || split.Total == 21; // Split aces only get one card each
        }
        NextHand();
        return true;
    }

    private void DrawTo(BlackjackHand hand)
    {
        hand.Cards.Add(shoe[0]);
        shoe.RemoveAt(0);
    }

    private void NextHand()
    {
        var next = Hands.FindIndex(hand => !hand.IsDone);
        if (next >= 0)
        {
            ActiveHand = next;
        }
        else
        {
            FinishRound();
        }
    }

    private void FinishRound()
    {
        ActiveHand = null;
        var playerBlackjack = Hands is [{ Cards.Count: 2, Total: 21 }]; // 21 after a split doesn't count
        if (!playerBlackjack && Hands.Any(hand => !hand.IsBust))
        {
            while (Dealer.Total < 17)
            {
                DrawTo(Dealer);
            }
        }

        var dealerBlackjack = Dealer is { Cards.Count: 2, Total: 21 };
        foreach (var hand in Hands)
        {
            (hand.Result, var paid) = hand switch
            {
                { IsBust: true } => ("bust", 0),
                _ when playerBlackjack && !dealerBlackjack => ("blackjack", hand.Bet * 5 / 2),
                _ when dealerBlackjack && !playerBlackjack => ("lose", 0),
                _ when Dealer.IsBust || hand.Total > Dealer.Total => ("win", hand.Bet * 2),
                _ when hand.Total == Dealer.Total => ("push", hand.Bet),
                _ => ("lose", 0)
            };
            Chips += paid;
        }
    }
}
