namespace Engines;

/// <summary>
/// Blackjack for several players against the same dealer: ten rounds, and the most chips wins.
/// Everyone bets, and then plays, at the same time, because the players' hands don't affect each other.
/// </summary>
public class BlackjackTable : ITableGame<BlackjackTable>
{
    public const int Rounds = 10;

    private readonly BlackjackPlayer[] players;
    private readonly int[] bets; // For the next round; 0 until that player has bet
    private readonly BlackjackShoe shoe;

    public IReadOnlyList<BlackjackPlayer> Players => players;
    public BlackjackHand Dealer { get; private set; } = new();

    /// <summary>The round being played or bet on, starting at 1</summary>
    public int Round { get; private set; } = 1;

    /// <summary>Waiting for bets. The hands of the previous round stay on the table until everyone has bet.</summary>
    public bool IsBetting { get; private set; } = true;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver
        ? Seats.Where(seat => players[seat].Chips == players.Max(player => player.Chips)).ToList() : [];

    // Naming the first player who isn't done lets the computer take its turns
    public int? CurrentSeat
    {
        get
        {
            var waiting = IsOver ? -1 : Array.FindIndex(players, player => IsBetting ? NeedsBet(player) : player.ActiveHand != null);
            return waiting < 0 ? null : waiting;
        }
    }

    private IEnumerable<int> Seats => Enumerable.Range(0, players.Length);

    /// <param name="cards">For tests: deals these cards in order</param>
    public BlackjackTable(int players, List<Card>? cards = null)
    {
        this.players = Enumerable.Range(0, players).Select(_ => new BlackjackPlayer()).ToArray();
        bets = new int[players];
        shoe = cards == null ? new BlackjackShoe() : new BlackjackShoe(cards);
    }

    public static BlackjackTable Create(int players, int firstSeat) => new(players);

    public int BetOf(int seat) => bets[seat];
    public bool IsActive(int seat) => (!IsBetting && players[seat].Hands.Count > 0) || players[seat].Chips >= BlackjackPlayer.MinBet;
    private bool NeedsBet(BlackjackPlayer player) => player.Chips >= BlackjackPlayer.MinBet && bets[Array.IndexOf(players, player)] == 0;

    /// <summary>The cards are dealt once everyone who can has bet</summary>
    public bool Bet(int seat, int bet)
    {
        if (IsOver || !IsBetting || bets[seat] != 0 || !players[seat].CanBet(bet)) return false;

        bets[seat] = bet;
        if (!players.Any(NeedsBet)) Deal();
        return true;
    }

    public bool Hit(int seat) => FinishIfDone(players[seat].Hit(shoe));
    public bool Stand(int seat) => FinishIfDone(players[seat].Stand());
    public bool Double(int seat) => FinishIfDone(players[seat].Double(shoe));
    public bool Split(int seat) => FinishIfDone(players[seat].Split(shoe));

    private void Deal()
    {
        IsBetting = false;
        shoe.ShuffleIfLow();
        Dealer = new BlackjackHand();
        foreach (var seat in Seats)
        {
            if (bets[seat] > 0) players[seat].StartRound(bets[seat]);
            else players[seat].SitOut();
        }
        Array.Clear(bets);

        var dealtIn = players.Where(player => player.Hands.Count > 0).ToList();
        for (var i = 0; i < 2; i++)
        {
            foreach (var player in dealtIn) shoe.DealTo(player.Hands[0]);
            shoe.DealTo(Dealer);
        }
        foreach (var player in dealtIn) player.EndTurnIfDone(Dealer.Total == 21);
        FinishIfDone(true);
    }

    private bool FinishIfDone(bool played)
    {
        if (!played || players.Any(player => player.ActiveHand != null)) return played;

        if (players.Any(player => player.NeedsDealer)) shoe.PlayDealer(Dealer);
        foreach (var player in players) player.Settle(Dealer);

        IsBetting = true;
        // The last player with chips can't be caught any more
        if (Round == Rounds || players.Count(player => player.Chips >= BlackjackPlayer.MinBet) < 2) IsOver = true;
        else Round++;
        return true;
    }

    /// <summary>Bets a little at random, and mostly plays by the usual advice for the dealer's open card</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var player = players[seat];
        if (IsBetting)
        {
            var bet = Random.Shared.Next(2, 11) * BlackjackPlayer.MinBet;
            Bet(seat, Math.Min(bet, player.Chips / BlackjackPlayer.MinBet * BlackjackPlayer.MinBet));
            return;
        }

        var hand = player.Active!;
        var open = Math.Min(Dealer.Cards[0].GetCardValue(), 10); // An ace is 1
        var dealerIsWeak = open is >= 2 and <= 6;
        var pairOf = player.CanSplit ? Math.Min(hand.Cards[0].GetCardValue(), 10) : 0;

        if (pairOf is 1 or 8 || (dealerIsWeak && pairOf is 2 or 3 or 6 or 7 or 9)) Split(seat);
        else if (player.CanDouble && !hand.IsSoft && hand.Total is 10 or 11 && open is >= 2 and <= 9) Double(seat);
        else if (hand.IsSoft ? hand.Total < 18 : hand.Total < (dealerIsWeak ? 12 : 17)) Hit(seat);
        else Stand(seat);
    }
}
