namespace Engines;

/// <summary>
/// Video poker for several players, each at their own machine: ten hands, and the most chips wins.
/// Everyone plays at the same time, but the next hand waits until all have finished this one.
/// </summary>
public class VideoPokerTable : ITableGame<VideoPokerTable>
{
    public const int Rounds = 10;

    private readonly VideoPokerGame[] machines;
    private readonly int[] finished; // Hands that each player has finished

    public IReadOnlyList<VideoPokerGame> Machines => machines;

    /// <summary>The hand being played, starting at 1</summary>
    public int Round { get; private set; } = 1;
    public bool IsOver { get; private set; }
    public IReadOnlyList<int> Winners => IsOver
        ? Enumerable.Range(0, machines.Length).Where(seat => machines[seat].Chips == machines.Max(machine => machine.Chips)).ToList() : [];

    // Naming the first player who isn't done lets the computer take its turns
    public int? CurrentSeat
    {
        get
        {
            var waiting = IsOver ? -1 : Enumerable.Range(0, machines.Length).FirstOrDefault(seat => IsActive(seat) && !HasFinished(seat), -1);
            return waiting < 0 ? null : waiting;
        }
    }

    public VideoPokerTable(int players)
    {
        machines = Enumerable.Range(0, players).Select(_ => new VideoPokerGame(null)).ToArray();
        finished = new int[players];
    }

    public static VideoPokerTable Create(int players, int firstSeat) => new(players);

    public bool IsActive(int seat) => !machines[seat].IsLost;
    public bool HasFinished(int seat) => finished[seat] >= Round;

    public bool Deal(int seat, int bet) => !IsOver && !HasFinished(seat) && machines[seat].Deal(bet);

    public bool Draw(int seat, IReadOnlyCollection<int> held)
    {
        if (IsOver || !machines[seat].Draw(held)) return false;

        finished[seat]++;
        if (CurrentSeat == null)
        {
            // The last player with chips can't be caught any more
            if (Round == Rounds || machines.Count(machine => !machine.IsLost) < 2) IsOver = true;
            else Round++;
        }
        return true;
    }

    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var machine = machines[seat];
        if (machine.IsHolding)
        {
            Draw(seat, ChooseHeld(machine.Hand));
            return;
        }
        var bet = Random.Shared.Next(2, 11) * VideoPokerGame.MinBet;
        Deal(seat, Math.Min(bet, machine.Chips / VideoPokerGame.MinBet * VideoPokerGame.MinBet));
    }

    /// <summary>Holds a finished hand, then anything that comes in pairs, then four of a suit, then up to two high cards</summary>
    public static List<int> ChooseHeld(List<Card> hand)
    {
        List<int> Where(Func<Card, bool> matches) => Enumerable.Range(0, hand.Count).Where(i => matches(hand[i])).ToList();

        if (VideoPokerGame.PrizeFor(hand) is { Pays: 4 or 6 or 9 or >= 50 }) return Where(_ => true);
        var pairs = Where(card => hand.Count(other => other.CardNumber == card.CardNumber) > 1);
        if (pairs.Count > 0) return pairs;
        var suited = Where(card => hand.Count(other => other.CardSuit == card.CardSuit) == 4);
        if (suited.Count > 0) return suited;
        return Where(card => card.CardNumber is Number.Ace or >= Number.Jack).Take(2).ToList();
    }
}
