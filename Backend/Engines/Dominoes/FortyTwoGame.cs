namespace Engines;

public record FortyTwoPlay(int Seat, Domino Tile);
public record FortyTwoTrick(int Number, IReadOnlyList<FortyTwoPlay> Plays, int Winner, int Points);

/// <param name="IsMade">Whether the bidding team got what it bid</param>
public record FortyTwoHand(int Number, int Bidder, int Bid, bool IsMade, int Team, int Marks);

/// <summary>
/// 42, the Texan game of tricks with dominoes. Four players in two teams: seats 0 and 2 against 1 and 3. A hand is worth 42 points:
/// one for each of the seven tricks, and the pips of the tiles that add up to five or ten. Everyone bids once on how many points their team will
/// take, and the highest bidder names the trumps. Making the bid earns a mark, and falling short gives it to the other team. Seven marks win.
/// </summary>
public class FortyTwoGame : ITableGame<FortyTwoGame>
{
    public const int Players = 4;
    public const int MarksToWin = 7;
    public const int LowestBid = 30;
    public const int HighestBid = 84; // All 42 points, for two marks
    public const int AllPoints = 42;

    /// <summary>Trumps other than a number: every double, or none ("follow me")</summary>
    public const int Doubles = 7;
    public const int NoTrumps = 8;

    private readonly List<Domino>[] hands = [[], [], [], []];
    private readonly int?[] bids = new int?[Players]; // 0 is a pass
    private readonly List<FortyTwoPlay> table = [];
    private readonly List<Domino> seen = []; // Played in this hand
    private readonly int[] points = new int[2];
    private readonly int[] marks = new int[2];
    private int turn;

    public static int MinSeats => Players;
    public static int MaxSeats => Players;
    public static bool HasTeams => true;
    public static int TeamOf(int seat) => seat % 2;

    public int HandNumber { get; private set; }
    public int Dealer { get; private set; }
    public IReadOnlyList<int?> Bids => bids;
    public int HighBid => bids.Max() ?? 0;
    public int? Bidder => HighBid > 0 ? Array.IndexOf(bids, HighBid) : null;
    public bool IsBidding => bids.Contains(null);
    public int? Trump { get; private set; }
    public IReadOnlyList<FortyTwoPlay> Table => table;
    public FortyTwoTrick? LastTrick { get; private set; }

    /// <summary>Points in this hand, by team</summary>
    public IReadOnlyList<int> Points => points;
    public IReadOnlyList<int> Marks => marks;
    public IReadOnlyList<Domino> Hand(int seat) => hands[seat];

    /// <summary>The last finished hand. The next one starts when someone calls <see cref="NextHand"/>.</summary>
    public FortyTwoHand? LastHand { get; private set; }
    public bool IsHandOver => LastHand?.Number == HandNumber;
    public int? CurrentSeat => IsHandOver ? null : turn;
    public bool IsOver => marks.Max() >= MarksToWin;
    public IReadOnlyList<int> Winners => IsOver ? marks[0] > marks[1] ? [0, 2] : [1, 3] : [];

    /// <param name="firstSeat">Who bids first, which is left of the dealer</param>
    public FortyTwoGame(int firstSeat = 0, List<Domino>? tiles = null)
    {
        Dealer = (firstSeat + 3) % Players;
        Deal(tiles ?? Domino.NewShuffled(6));
    }

    public static FortyTwoGame Create(int players, int firstSeat) => new(firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    /// <summary>If everyone else passed, the dealer has to bid</summary>
    public bool MustBid(int seat) => seat == Dealer && HighBid == 0;

    /// <param name="amount">0 to pass, 30 to 42, or 84 for two marks</param>
    public bool Bid(int seat, int amount)
    {
        if (seat != CurrentSeat || !IsBidding) return false;
        if (amount == 0 ? MustBid(seat) : amount <= HighBid || amount is not ((>= LowestBid and <= AllPoints) or HighestBid)) return false;

        bids[seat] = amount;
        turn = IsBidding ? (seat + 1) % Players : Bidder!.Value;
        return true;
    }

    /// <param name="trump">0 to 6 for a number, or <see cref="Doubles"/> or <see cref="NoTrumps"/></param>
    public bool NameTrump(int seat, int trump)
    {
        if (seat != CurrentSeat || IsBidding || Trump != null || trump is < 0 or > NoTrumps) return false;
        Trump = trump;
        return true;
    }

    public bool IsTrump(Domino tile) => BelongsTo(tile, Trump);

    /// <summary>The number the others have to follow, or <see cref="Doubles"/> if those are trumps and one was led</summary>
    public int? LedSuit => table.Count == 0 ? null : SuitOf(table[0].Tile);

    public bool MayPlay(int seat, Domino tile)
    {
        if (seat != CurrentSeat || Trump == null) return false;
        return LedSuit is not { } led || Follows(tile, led) || !hands[seat].Any(other => Follows(other, led));
    }

    public bool Play(int seat, int handIndex)
    {
        if (handIndex < 0 || handIndex >= hands[seat].Count || !MayPlay(seat, hands[seat][handIndex])) return false;

        var tile = hands[seat][handIndex];
        hands[seat].RemoveAt(handIndex);
        table.Add(new FortyTwoPlay(seat, tile));
        seen.Add(tile);
        turn = (seat + 1) % Players;
        if (table.Count == Players) FinishTrick();
        return true;
    }

    public bool NextHand()
    {
        if (!IsHandOver || IsOver) return false;
        Dealer = (Dealer + 1) % Players;
        Deal(Domino.NewShuffled(6));
        return true;
    }

    /// <summary>Tiles that add up to five or ten are worth that much</summary>
    public static int CountOf(Domino tile) => tile.Pips is 5 or 10 ? tile.Pips : 0;

    /// <summary>Only uses its own tiles and what was bid and played</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var hand = hands[seat];
        if (IsBidding)
        {
            var limit = Losers(hand, BestTrump(hand)) switch { 0 => AllPoints, 1 => 34, 2 => 31, _ => 0 };
            if (Bidder is { } leader && TeamOf(leader) == TeamOf(seat) && limit < AllPoints) limit = 0; // Leave it to the partner
            var next = Math.Max(HighBid + 1, LowestBid);
            Bid(seat, next <= limit ? next : MustBid(seat) ? LowestBid : 0);
        }
        else if (Trump == null)
        {
            NameTrump(seat, BestTrump(hand));
        }
        else
        {
            var options = hand.Where(tile => MayPlay(seat, tile)).ToList();
            Play(seat, hand.IndexOf(table.Count == 0 ? ChooseLead(seat, options) : ChooseAnswer(seat, options)));
        }
    }

    private static bool BelongsTo(Domino tile, int? trump) => trump == Doubles ? tile.IsDouble : trump < Doubles && tile.Has(trump.Value);

    private int SuitOf(Domino tile) => IsTrump(tile) ? Trump!.Value : tile.High;

    // Trumps don't belong to the suit of their other number
    private bool Follows(Domino tile, int suit) => suit == Trump ? IsTrump(tile) : !IsTrump(tile) && tile.Has(suit);

    /// <summary>How high a tile is in a trick; tiles that neither follow nor trump can't win</summary>
    private int RankOf(Domino tile, int led)
    {
        if (IsTrump(tile)) return 100 + (Trump == Doubles ? tile.High : tile.IsDouble ? 10 : tile.Other(Trump!.Value));
        return !tile.Has(led) ? -1 : tile.IsDouble ? 10 : tile.Other(led);
    }

    private void FinishTrick()
    {
        var led = LedSuit!.Value;
        var winner = table.MaxBy(play => RankOf(play.Tile, led))!.Seat;
        var worth = 1 + table.Sum(play => CountOf(play.Tile));
        LastTrick = new FortyTwoTrick((LastTrick?.Number ?? 0) + 1, table.ToList(), winner, worth);
        points[TeamOf(winner)] += worth;
        table.Clear();
        turn = winner;

        // The hand is over as soon as the bid is made or can't be made any more
        var team = TeamOf(Bidder!.Value);
        var needed = Math.Min(HighBid, AllPoints);
        var isMade = points[team] >= needed;
        if (!isMade && points[1 - team] <= AllPoints - needed) return;

        var earned = HighBid == HighestBid ? 2 : 1;
        var to = isMade ? team : 1 - team;
        marks[to] += earned;
        LastHand = new FortyTwoHand(HandNumber, Bidder!.Value, HighBid, isMade, to, earned);
    }

    private void Deal(List<Domino> tiles)
    {
        HandNumber++;
        for (var seat = 0; seat < Players; seat++)
        {
            hands[seat].Clear();
            hands[seat].AddRange(tiles.GetRange(seat * 7, 7));
            hands[seat].Sort((a, b) => (b.High, b.Low).CompareTo((a.High, a.Low)));
            bids[seat] = null;
        }
        points[0] = points[1] = 0;
        table.Clear();
        seen.Clear();
        Trump = null;
        turn = (Dealer + 1) % Players;
    }

    private static int BestTrump(List<Domino> hand) =>
        Enumerable.Range(0, Doubles + 1).OrderBy(trump => Losers(hand, trump)).ThenByDescending(trump => hand.Count(tile => BelongsTo(tile, trump))).First();

    // About how many tricks this hand loses with these trumps
    private static int Losers(List<Domino> hand, int trump)
    {
        var trumps = hand.Where(tile => BelongsTo(tile, trump)).ToList();
        if (trumps.Count < 3) return 7;
        var top = trump == Doubles ? new Domino(6, 6) : new Domino(trump, trump);
        var losers = hand.Count(tile => !BelongsTo(tile, trump) && !tile.IsDouble);
        if (!trumps.Contains(top)) losers++;
        if (trumps.Count == 3) losers++;
        return losers;
    }

    private bool IsUnbeatable(int seat, Domino tile, int led) =>
        Unseen(seat).All(other => RankOf(other, led) < RankOf(tile, led));

    private IEnumerable<Domino> Unseen(int seat) => Enumerable.Range(0, 7)
        .SelectMany(high => Enumerable.Range(0, high + 1).Select(low => new Domino(high, low))).Except(seen).Except(hands[seat]);

    private Domino ChooseLead(int seat, List<Domino> options)
    {
        var sure = options.Where(tile => IsUnbeatable(seat, tile, SuitOf(tile))).ToList();
        var isBidding = TeamOf(seat) == TeamOf(Bidder!.Value);
        // The bidding team first gets the trumps out of the way
        if (isBidding && Unseen(seat).Any(IsTrump))
        {
            var trumps = options.Where(IsTrump).ToList();
            if (sure.Where(IsTrump).ToList() is { Count: > 0 } best) return best.MaxBy(tile => RankOf(tile, SuitOf(tile)));
            if (seat == Bidder && trumps.Count > 2) return trumps.MinBy(tile => (CountOf(tile), RankOf(tile, SuitOf(tile))));
        }
        if (sure.Count > 0) return sure.OrderBy(IsTrump).ThenByDescending(CountOf).First();
        return options.OrderBy(IsTrump).ThenBy(CountOf).ThenBy(tile => tile.Pips).First();
    }

    private Domino ChooseAnswer(int seat, List<Domino> options)
    {
        var led = LedSuit!.Value;
        var winning = table.MaxBy(play => RankOf(play.Tile, led))!;
        var isLast = table.Count == Players - 1;
        var better = options.Where(tile => RankOf(tile, led) > RankOf(winning.Tile, led)).ToList();

        if (TeamOf(winning.Seat) == TeamOf(seat) && (isLast || IsUnbeatable(seat, winning.Tile, led)))
        {
            return options.OrderByDescending(CountOf).ThenBy(IsTrump).ThenBy(tile => RankOf(tile, led)).First();
        }
        if (better.Count > 0)
        {
            if (isLast) return better.OrderByDescending(CountOf).ThenBy(tile => RankOf(tile, led)).First();
            var sure = better.Where(tile => IsUnbeatable(seat, tile, led)).ToList();
            if (sure.Count > 0) return sure.MaxBy(CountOf);
            if (better.Where(tile => CountOf(tile) == 0).ToList() is { Count: > 0 } cheap) return cheap.MaxBy(tile => RankOf(tile, led));
        }
        return options.OrderBy(CountOf).ThenBy(IsTrump).ThenBy(tile => RankOf(tile, led)).ThenBy(tile => tile.Pips).First();
    }
}
