namespace Engines;

/// <summary>
/// Connect Four for two players. Drop a disc in one of seven columns; the first to get four in a row, in any direction, wins.
/// A full board without four in a row is a draw.
/// </summary>
public class ConnectFourGame : ITableGame<ConnectFourGame>
{
    public const int Columns = 7;
    public const int Rows = 6;
    private const int Empty = -1;
    private const int Depth = 4; // How many discs the computer thinks ahead
    private const int Win = 100_000;

    private static readonly int[][] Lines = AllLines();

    private readonly int[] cells = Enumerable.Repeat(Empty, Columns * Rows).ToArray(); // From the top left, row by row
    private int turn;

    public static int MaxSeats => 2;

    /// <summary>Whose disc is in each cell, or null</summary>
    public IReadOnlyList<int?> Cells => cells.Select(cell => cell == Empty ? (int?)null : cell).ToList();
    public int? LastCell { get; private set; }
    public IReadOnlyList<int> WinningLine => Lines.FirstOrDefault(line => cells[line[0]] != Empty && line.All(cell => cells[cell] == cells[line[0]])) ?? [];
    public int? CurrentSeat => IsOver ? null : turn;
    public bool IsOver => WinningLine.Count > 0 || !cells.Contains(Empty);
    public IReadOnlyList<int> Winners => !IsOver ? [] : WinningLine is [var cell, ..] ? [cells[cell]] : [0, 1];

    public ConnectFourGame(int firstSeat = 0) => turn = firstSeat;

    public static ConnectFourGame Create(int players, int firstSeat) => new(firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    public bool Drop(int seat, int column)
    {
        if (seat != CurrentSeat || column is < 0 or >= Columns || Landing(cells, column) is not { } cell) return false;

        cells[cell] = seat;
        LastCell = cell;
        turn = 1 - turn;
        return true;
    }

    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var board = cells.ToArray();
        var best = (Column: -1, Score: int.MinValue);
        foreach (var column in FromTheMiddle(board))
        {
            var cell = Landing(board, column)!.Value;
            board[cell] = seat;
            // A little chance, so it doesn't play every game the same way
            var score = -Search(board, 1 - seat, Depth, -2 * Win, 2 * Win) + Random.Shared.Next(4);
            board[cell] = Empty;
            if (score > best.Score) best = (column, score);
        }
        Drop(seat, best.Column);
    }

    private static int Search(int[] board, int seat, int depth, int alpha, int beta)
    {
        var score = Judge(board, seat);
        if (Math.Abs(score) >= Win) return score + Math.Sign(score) * depth; // Sooner is better
        if (depth == 0) return score;

        var moved = false;
        foreach (var column in FromTheMiddle(board))
        {
            moved = true;
            var cell = Landing(board, column)!.Value;
            board[cell] = seat;
            alpha = Math.Max(alpha, -Search(board, 1 - seat, depth - 1, -beta, -alpha));
            board[cell] = Empty;
            if (alpha >= beta) break;
        }
        return moved ? alpha : 0;
    }

    // Counts the lines that only one player can still complete
    private static int Judge(int[] board, int seat)
    {
        var score = 0;
        foreach (var line in Lines)
        {
            int mine = 0, theirs = 0;
            foreach (var cell in line)
            {
                if (board[cell] == seat) mine++;
                else if (board[cell] != Empty) theirs++;
            }
            if (mine == 4) return Win;
            if (theirs == 4) return -Win;
            if (theirs == 0) score += mine * mine * mine;
            if (mine == 0) score -= theirs * theirs * theirs;
        }
        return score;
    }

    private static IEnumerable<int> FromTheMiddle(int[] board) => new[] { 3, 2, 4, 1, 5, 0, 6 }.Where(column => board[column] == Empty);

    private static int? Landing(int[] board, int column)
    {
        for (var row = Rows - 1; row >= 0; row--)
        {
            if (board[row * Columns + column] == Empty) return row * Columns + column;
        }
        return null;
    }

    private static int[][] AllLines()
    {
        var lines = new List<int[]>();
        foreach (var (right, down) in new[] { (1, 0), (0, 1), (1, 1), (-1, 1) })
        {
            for (var cell = 0; cell < Columns * Rows; cell++)
            {
                var (x, y) = (cell % Columns + 3 * right, cell / Columns + 3 * down);
                if (x is >= 0 and < Columns && y < Rows) lines.Add([.. Enumerable.Range(0, 4).Select(i => cell + i * (right + down * Columns))]);
            }
        }
        return [.. lines];
    }
}
