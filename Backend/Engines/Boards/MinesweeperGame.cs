namespace Engines;

public enum MinesweeperLevel { Easy, Medium, Hard }

/// <summary>
/// Minesweeper for one player. Open every cell without a mine; numbers tell how many of the cells around them have one.
/// The mines are only laid after the first cell is opened, so that one and its neighbors are always safe.
/// </summary>
public class MinesweeperGame
{
    private readonly int mineCount;
    private bool[] mines;
    private readonly bool[] opened;
    private readonly bool[] flagged;

    public MinesweeperLevel Level { get; }
    public int Columns { get; }
    public int Rows => opened.Length / Columns;

    /// <summary>The mine that ended the game</summary>
    public int? Exploded { get; private set; }
    public bool IsLost => Exploded != null;
    public bool IsWon => !IsLost && opened.Count(open => open) == opened.Length - mineCount;
    public int MinesLeft => mineCount - flagged.Count(flag => flag);

    public MinesweeperGame() : this(MinesweeperLevel.Easy) { }

    public MinesweeperGame(MinesweeperLevel level)
    {
        Level = level;
        // Never wider than twelve, so the cells can be tapped on a phone
        (Columns, var rows, mineCount) = level switch
        {
            MinesweeperLevel.Easy => (9, 9, 10),
            MinesweeperLevel.Medium => (12, 13, 24),
            _ => (12, 18, 42)
        };
        mines = [];
        opened = new bool[Columns * rows];
        flagged = new bool[Columns * rows];
    }

    /// <summary>A small board with mines in known places</summary>
    public MinesweeperGame(int columns, int rows, IReadOnlyCollection<int> mineCells)
    {
        Columns = columns;
        mineCount = mineCells.Count;
        opened = new bool[columns * rows];
        flagged = new bool[columns * rows];
        mines = [.. opened.Select((_, cell) => mineCells.Contains(cell))];
    }

    public bool IsMine(int cell) => mines.Length > 0 && mines[cell];
    public bool IsOpen(int cell) => opened[cell];
    public bool IsFlagged(int cell) => flagged[cell];
    public int MinesAround(int cell) => Around(cell).Count(IsMine);

    /// <summary>
    /// Opens a cell, and everything around it if there are no mines near. Opening a number again
    /// opens its other neighbors, once it has as many flags around it as mines.
    /// </summary>
    public bool Open(int cell)
    {
        if (IsWon || IsLost || cell < 0 || cell >= opened.Length || flagged[cell]) return false;
        if (mines.Length == 0) LayMines(cell);

        if (!opened[cell])
        {
            Uncover(cell);
            return true;
        }

        var closed = Around(cell).Where(near => !opened[near] && !flagged[near]).ToList();
        if (closed.Count == 0 || Around(cell).Count(IsFlagged) != MinesAround(cell)) return false;
        foreach (var near in closed) Uncover(near);
        return true;
    }

    public bool Flag(int cell)
    {
        if (IsWon || IsLost || cell < 0 || cell >= opened.Length || opened[cell]) return false;
        flagged[cell] = !flagged[cell];
        return true;
    }

    private void Uncover(int start)
    {
        if (IsMine(start))
        {
            Exploded ??= start;
            return;
        }

        var waiting = new Stack<int>([start]);
        while (waiting.TryPop(out var cell))
        {
            if (opened[cell] || flagged[cell]) continue;
            opened[cell] = true;
            if (MinesAround(cell) > 0) continue;
            foreach (var near in Around(cell)) waiting.Push(near);
        }
    }

    private void LayMines(int first)
    {
        var free = Enumerable.Range(0, opened.Length).Except(Around(first)).Where(cell => cell != first).ToArray();
        Random.Shared.Shuffle(free);
        mines = new bool[opened.Length];
        foreach (var cell in free.Take(mineCount)) mines[cell] = true;
    }

    private IEnumerable<int> Around(int cell)
    {
        var (row, column) = (cell / Columns, cell % Columns);
        for (var y = Math.Max(row - 1, 0); y <= Math.Min(row + 1, Rows - 1); y++)
        {
            for (var x = Math.Max(column - 1, 0); x <= Math.Min(column + 1, Columns - 1); x++)
            {
                if (x != column || y != row) yield return y * Columns + x;
            }
        }
    }
}
