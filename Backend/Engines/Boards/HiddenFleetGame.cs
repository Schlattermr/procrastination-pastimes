namespace Engines;

/// <param name="Cell">Its left or top end, counted row by row from the top left</param>
public record Ship(int Size, int Cell, bool Across)
{
    public IEnumerable<int> Cells => Enumerable.Range(0, Size).Select(i => Cell + i * (Across ? 1 : HiddenFleetGame.Size));
}

/// <summary>
/// Hidden Fleet for two players. Both hide five ships on a board of ten by ten, and take turns calling a shot.
/// The first to sink the whole other fleet wins.
/// </summary>
public class HiddenFleetGame : ITableGame<HiddenFleetGame>
{
    public const int Size = 10;
    public static readonly IReadOnlyList<int> ShipSizes = [5, 4, 3, 3, 2];

    private readonly List<Ship>[] fleets = [RandomFleet(), RandomFleet()];
    private readonly bool[] ready = new bool[2];
    private readonly List<int>[] shots = [[], []]; // By the player who fired them
    private int turn;

    public static int MaxSeats => 2;

    public bool IsPlacing => ready.Contains(false);
    public bool IsReady(int seat) => ready[seat];
    public IReadOnlyList<Ship> Fleet(int seat) => fleets[seat];

    /// <summary>What this player fired at, oldest first</summary>
    public IReadOnlyList<int> ShotsBy(int seat) => shots[seat];

    // Both place their ships at the same time. Naming the first who isn't ready lets the computer take its turns.
    public int? CurrentSeat => IsOver ? null : IsPlacing ? Array.IndexOf(ready, false) : turn;
    public bool IsOver => Winners.Count > 0;
    public IReadOnlyList<int> Winners => IsPlacing ? [] : Enumerable.Range(0, 2).Where(seat => fleets[1 - seat].All(ship => IsSunk(ship, 1 - seat))).ToList();

    public HiddenFleetGame(int firstSeat = 0) => turn = firstSeat;

    public static HiddenFleetGame Create(int players, int firstSeat) => new(firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    public bool IsHit(int owner, int cell) => fleets[owner].Any(ship => ship.Cells.Contains(cell));
    public bool IsSunk(Ship ship, int owner) => ship.Cells.All(shots[1 - owner].Contains);

    /// <summary>Sets out a player's fleet. After this it can't be moved.</summary>
    public bool Place(int seat, IReadOnlyList<Ship> ships)
    {
        if (ready[seat] || !IsValid(ships)) return false;

        fleets[seat] = [.. ships.OrderByDescending(ship => ship.Size)];
        ready[seat] = true;
        return true;
    }

    public bool Fire(int seat, int cell)
    {
        if (IsPlacing || seat != CurrentSeat || cell is < 0 or >= Size * Size || shots[seat].Contains(cell)) return false;

        shots[seat].Add(cell);
        turn = 1 - turn;
        return true;
    }

    /// <summary>Only uses what its shots have shown so far</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;
        if (IsPlacing) Place(seat, fleets[seat]);
        else Fire(seat, Aim(seat));
    }

    // Tries every place where the ships that are left could be, and picks a cell that is part of the most
    private int Aim(int seat)
    {
        var target = 1 - seat;
        var sunk = fleets[target].Where(ship => IsSunk(ship, target)).ToList();
        var sunkCells = sunk.SelectMany(ship => ship.Cells).ToHashSet();
        var hits = shots[seat].Where(cell => IsHit(target, cell) && !sunkCells.Contains(cell)).ToHashSet();
        var ruledOut = shots[seat].Where(cell => !hits.Contains(cell)).ToHashSet();
        var chances = new double[Size * Size];

        foreach (var size in fleets[target].Except(sunk).Select(ship => ship.Size))
        {
            foreach (var ship in Places(size))
            {
                if (ship.Cells.Any(ruledOut.Contains)) continue;
                var known = ship.Cells.Count(hits.Contains);
                foreach (var cell in ship.Cells) chances[cell] += known == 0 ? 1 : Math.Pow(30, known);
            }
        }
        // People don't calculate this either, so the numbers are blurred
        return Enumerable.Range(0, Size * Size).Where(cell => !shots[seat].Contains(cell)).MaxBy(cell => chances[cell] * (0.6 + Random.Shared.NextDouble()));
    }

    private static bool IsValid(IReadOnlyList<Ship> ships) =>
        ships.Select(ship => ship.Size).OrderDescending().SequenceEqual(ShipSizes) && ships.All(Fits)
        && ships.SelectMany(ship => ship.Cells).Distinct().Count() == ShipSizes.Sum();

    private static bool Fits(Ship ship) => ship.Cell is >= 0 and < Size * Size
        && (ship.Across ? ship.Cell % Size : ship.Cell / Size) + ship.Size <= Size;

    private static IEnumerable<Ship> Places(int size) =>
        Enumerable.Range(0, Size * Size).SelectMany(cell => new[] { new Ship(size, cell, true), new Ship(size, cell, false) }).Where(Fits);

    private static List<Ship> RandomFleet()
    {
        var fleet = new List<Ship>();
        foreach (var size in ShipSizes)
        {
            var free = Places(size).Where(ship => !ship.Cells.Any(cell => fleet.Any(other => other.Cells.Contains(cell)))).ToArray();
            fleet.Add(free[Random.Shared.Next(free.Length)]);
        }
        return fleet;
    }
}
