namespace Engines;

public enum DominoEnd { Left, Right, Up, Down }

/// <summary>What a player did on their last turn</summary>
/// <param name="Played">Null if they passed</param>
/// <param name="Points">Scored with this tile; only in All Fives</param>
public record DominoTurn(Domino? Played, int Drew, int Points);

/// <param name="Winner">Null if a blocked round is a tie</param>
public record DominoRound(int Number, int? Winner, int Points, bool IsBlocked);

/// <summary>
/// What Dominoes and All Fives have in common: 2 to 4 players add tiles to the ends of a line, and draw if nothing fits.
/// A round ends when someone runs out of tiles, or when nobody can play. Rounds are played until someone reaches the goal.
/// </summary>
public abstract class DominoMatch
{
    private readonly List<Domino>[] hands;
    private readonly DominoTurn?[] lastTurns;
    private readonly int[] scores;
    private List<Domino> boneyard = [];
    private readonly List<PlacedDomino> line = []; // From left to right
    private readonly List<PlacedDomino> up = []; // Away from the spinner
    private readonly List<PlacedDomino> down = [];
    private int turn;
    private int passes; // In a row
    private int drawn; // By the current player

    public abstract int Goal { get; }

    /// <summary>All Fives: score when the ends add up to a multiple of five, and build in four directions from the first double</summary>
    protected abstract bool IsFives { get; }

    public int Players => hands.Length;
    public int RoundNumber { get; private set; }
    public IReadOnlyList<PlacedDomino> Line => line;
    public IReadOnlyList<PlacedDomino> Up => up;
    public IReadOnlyList<PlacedDomino> Down => down;

    /// <summary>The place in the line that stays put on the table: the spinner, or before there is one, the first tile</summary>
    public int Center { get; private set; }
    public bool HasSpinner { get; private set; }
    public int BoneyardCount => boneyard.Count;
    public IReadOnlyList<int> Scores => scores;
    public IReadOnlyList<DominoTurn?> LastTurns => lastTurns;
    public IReadOnlyList<Domino> Hand(int seat) => hands[seat];

    /// <summary>The last finished round. The next one starts when someone calls <see cref="NextRound"/>.</summary>
    public DominoRound? LastRound { get; private set; }
    public bool IsRoundOver => LastRound?.Number == RoundNumber;
    public int? CurrentSeat => IsRoundOver ? null : turn;
    public bool IsOver => IsRoundOver && scores.Max() >= Goal;
    public IReadOnlyList<int> Winners => IsOver ? Enumerable.Range(0, Players).Where(seat => scores[seat] == scores.Max()).ToList() : [];

    protected DominoMatch(int players, int firstSeat, List<Domino>? tiles = null)
    {
        hands = Enumerable.Range(0, players).Select(_ => new List<Domino>()).ToArray();
        lastTurns = new DominoTurn?[players];
        scores = new int[players];
        Deal(tiles ?? Domino.NewShuffled(6), firstSeat);
    }

    public bool IsActive(int seat) => true; // Nobody is knocked out

    /// <summary>The ends where this tile fits</summary>
    public IReadOnlyList<DominoEnd> EndsFor(Domino tile) =>
        line.Count == 0 ? [DominoEnd.Right] : Ends().Where(end => tile.Has(end.Number)).Select(end => end.End).ToList();

    public bool CanPlay(int seat) => seat == CurrentSeat && hands[seat].Any(tile => EndsFor(tile).Count > 0);

    public bool Play(int seat, int handIndex, DominoEnd end)
    {
        if (seat != CurrentSeat || handIndex < 0 || handIndex >= hands[seat].Count || !EndsFor(hands[seat][handIndex]).Contains(end)) return false;

        var tile = hands[seat][handIndex];
        hands[seat].RemoveAt(handIndex);
        Place(tile, end);
        var points = PointsNow();
        scores[seat] += points;
        lastTurns[seat] = new DominoTurn(tile, drawn, points);
        passes = 0;
        if (hands[seat].Count == 0) FinishRound(seat, isBlocked: false);
        else EndTurn();
        return true;
    }

    /// <summary>Takes tiles until one fits. If none are left, the player passes. Only allowed when nothing fits.</summary>
    public bool Draw(int seat)
    {
        if (seat != CurrentSeat || CanPlay(seat)) return false;

        while (boneyard.Count > 0 && !CanPlay(seat))
        {
            hands[seat].Add(boneyard[^1]);
            boneyard.RemoveAt(boneyard.Count - 1);
            drawn++;
        }
        if (CanPlay(seat)) return true;

        lastTurns[seat] = new DominoTurn(null, drawn, 0);
        if (++passes == Players) FinishRound(FewestPips(), isBlocked: true);
        else EndTurn();
        return true;
    }

    public bool NextRound()
    {
        if (!IsRoundOver || IsOver) return false;
        Deal(Domino.NewShuffled(6), LastRound!.Winner ?? (turn + 1) % Players);
        return true;
    }

    /// <summary>Scores if it can, and otherwise gets rid of heavy tiles and doubles while keeping a choice of numbers</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;
        if (!CanPlay(seat))
        {
            Draw(seat);
            return;
        }

        var hand = hands[seat];
        var best = hand.SelectMany(tile => EndsFor(tile).Select(end => (Tile: tile, End: end))).MaxBy(move =>
        {
            var numbers = hand.Where(other => other != move.Tile).SelectMany(other => new[] { other.High, other.Low }).Distinct().Count();
            return PointsAfter(move.Tile, move.End) * 3 + move.Tile.Pips + (move.Tile.IsDouble ? 5 : 0) + numbers * 2 + Random.Shared.NextDouble();
        });
        Play(seat, hand.IndexOf(best.Tile), best.End);
    }

    private IEnumerable<(DominoEnd End, int Number)> Ends()
    {
        yield return (DominoEnd.Left, line[0].From);
        yield return (DominoEnd.Right, line[^1].To);
        // The other two sides of the spinner open once it has a neighbor left and right
        if (!HasSpinner || Center == 0 || Center == line.Count - 1) yield break;
        yield return (DominoEnd.Up, up.Count > 0 ? up[^1].To : line[Center].To);
        yield return (DominoEnd.Down, down.Count > 0 ? down[^1].To : line[Center].To);
    }

    private void Place(Domino tile, DominoEnd end)
    {
        if (line.Count == 0)
        {
            line.Add(new PlacedDomino(tile.High, tile.Low));
            HasSpinner = IsFives && tile.IsDouble;
            return;
        }

        var number = Ends().First(one => one.End == end).Number;
        var placed = new PlacedDomino(number, tile.Other(number));
        if (end == DominoEnd.Up) up.Add(placed);
        else if (end == DominoEnd.Down) down.Add(placed);
        else if (end == DominoEnd.Right) line.Add(placed);
        else
        {
            line.Insert(0, new PlacedDomino(placed.To, placed.From));
            Center++;
        }

        if (!IsFives || HasSpinner || !tile.IsDouble) return;
        HasSpinner = true;
        Center = end == DominoEnd.Left ? 0 : line.Count - 1;
    }

    /// <summary>What the open ends add up to. A double at an end counts on both sides.</summary>
    public int EndTotal
    {
        get
        {
            if (line.Count == 0) return 0;
            if (line.Count == 1) return line[0].From + line[0].To;
            return Count(line[0], line[0].From) + Count(line[^1], line[^1].To) + Arm(up) + Arm(down);

            static int Count(PlacedDomino tile, int open) => tile.IsDouble ? open * 2 : open;
            static int Arm(List<PlacedDomino> arm) => arm.Count == 0 ? 0 : Count(arm[^1], arm[^1].To);
        }
    }

    private int PointsNow() => IsFives && EndTotal % 5 == 0 ? EndTotal : 0;

    private int PointsAfter(Domino tile, DominoEnd end)
    {
        if (!IsFives) return 0;
        var (center, hasSpinner) = (Center, HasSpinner);
        Place(tile, end);
        var points = PointsNow();
        if (end == DominoEnd.Left) line.RemoveAt(0);
        else
        {
            var arm = end switch { DominoEnd.Up => up, DominoEnd.Down => down, _ => line };
            arm.RemoveAt(arm.Count - 1);
        }
        (Center, HasSpinner) = (center, hasSpinner);
        return points;
    }

    private int? FewestPips()
    {
        var pips = hands.Select(hand => hand.Sum(tile => tile.Pips)).ToList();
        return pips.Count(sum => sum == pips.Min()) == 1 ? pips.IndexOf(pips.Min()) : null;
    }

    // The winner gets what the others still hold, less their own tiles if the round was blocked
    private void FinishRound(int? winner, bool isBlocked)
    {
        var points = 0;
        if (winner is { } seat)
        {
            points = hands.Sum(hand => hand.Sum(tile => tile.Pips)) - 2 * hands[seat].Sum(tile => tile.Pips);
            if (IsFives) points = (points + 2) / 5 * 5;
            points = Math.Max(points, 0);
            scores[seat] += points;
        }
        LastRound = new DominoRound(RoundNumber, winner, points, isBlocked);
    }

    private void EndTurn()
    {
        drawn = 0;
        turn = (turn + 1) % Players;
    }

    private void Deal(List<Domino> tiles, int leader)
    {
        RoundNumber++;
        var size = Players == 2 ? 7 : 5;
        line.Clear();
        up.Clear();
        down.Clear();
        Center = drawn = passes = 0;
        HasSpinner = false;
        turn = leader;
        for (var seat = 0; seat < Players; seat++)
        {
            hands[seat].Clear();
            hands[seat].AddRange(tiles.GetRange(seat * size, size));
            lastTurns[seat] = null;
        }
        boneyard = tiles.GetRange(Players * size, tiles.Count - Players * size);
    }
}

/// <summary>Draw dominoes: score the tiles the others are left with. The first to 100 wins.</summary>
public class DominoesGame(int players, int firstSeat = 0, List<Domino>? tiles = null) : DominoMatch(players, firstSeat, tiles), ITableGame<DominoesGame>
{
    public override int Goal => 100;
    protected override bool IsFives => false;
    public static int MaxSeats => 4;
    public static DominoesGame Create(int players, int firstSeat) => new(players, firstSeat);
}

/// <summary>All Fives: also score whenever the open ends add up to a multiple of five. The first to 150 wins.</summary>
public class AllFivesGame(int players, int firstSeat = 0, List<Domino>? tiles = null) : DominoMatch(players, firstSeat, tiles), ITableGame<AllFivesGame>
{
    public override int Goal => 150;
    protected override bool IsFives => true;
    public static int MaxSeats => 4;
    public static AllFivesGame Create(int players, int firstSeat) => new(players, firstSeat);
}
