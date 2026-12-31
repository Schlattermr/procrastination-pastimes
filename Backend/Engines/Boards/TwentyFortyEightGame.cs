namespace Engines;

public enum Direction { Up, Right, Down, Left }

/// <param name="Id">Stays the same while a tile moves, so the browser can show it sliding</param>
public record NumberTile(int Id, int Value);

/// <param name="Cell">Where the tile went to join another one</param>
public record JoinedTile(NumberTile Tile, int Cell);

/// <summary>
/// 2048 for one player, on a board of four by four. Every move slides all tiles to one side, and two equal ones that meet become
/// one of twice the value. Then a new 2 or 4 appears. Making a 2048 wins, and the player can go on after that.
/// </summary>
public class TwentyFortyEightGame
{
    public const int Size = 4;
    public const int Goal = 2048;

    private readonly NumberTile?[] cells = new NumberTile?[Size * Size];
    private List<JoinedTile> joined = [];
    private int lastId;

    public IReadOnlyList<NumberTile?> Cells => cells;

    /// <summary>Tiles that disappeared into others with the last move</summary>
    public IReadOnlyList<JoinedTile> Joined => joined;
    public int Score { get; private set; }
    public int Moves { get; private set; }
    public bool IsWon { get; private set; }

    /// <summary>No move is possible any more</summary>
    public bool IsStuck => Enum.GetValues<Direction>().All(direction => !LinesTowards(direction).Any(CanSlide));

    public TwentyFortyEightGame()
    {
        AddTile();
        AddTile();
    }

    /// <param name="values">From the top left, row by row; 0 is empty</param>
    public TwentyFortyEightGame(IReadOnlyList<int> values)
    {
        for (var cell = 0; cell < cells.Length; cell++)
        {
            if (values[cell] > 0) cells[cell] = new NumberTile(++lastId, values[cell]);
        }
    }

    /// <returns>False if nothing can move that way</returns>
    public bool Move(Direction direction)
    {
        var lines = LinesTowards(direction).ToList();
        if (!lines.Any(CanSlide)) return false;

        joined = [];
        foreach (var line in lines) Slide(line);
        Moves++;
        AddTile();
        return true;
    }

    private void Slide(int[] line)
    {
        var tiles = line.Select(cell => cells[cell]).OfType<NumberTile>().ToList();
        foreach (var cell in line) cells[cell] = null;

        var place = 0;
        for (var i = 0; i < tiles.Count; i++, place++)
        {
            var tile = tiles[i];
            if (i + 1 < tiles.Count && tiles[i + 1].Value == tile.Value)
            {
                joined.Add(new JoinedTile(tiles[++i], line[place]));
                tile = tile with { Value = tile.Value * 2 };
                Score += tile.Value;
                IsWon |= tile.Value >= Goal;
            }
            cells[line[place]] = tile;
        }
    }

    private bool CanSlide(int[] line) => Enumerable.Range(1, Size - 1).Any(i =>
        cells[line[i]] is { } tile && (cells[line[i - 1]] == null || cells[line[i - 1]]!.Value == tile.Value));

    // The cells of every row or column, starting at the side the tiles move to
    private static IEnumerable<int[]> LinesTowards(Direction direction) => Enumerable.Range(0, Size).Select(line =>
        Enumerable.Range(0, Size).Select(i => direction switch
        {
            Direction.Left => line * Size + i,
            Direction.Right => line * Size + Size - 1 - i,
            Direction.Up => i * Size + line,
            _ => (Size - 1 - i) * Size + line
        }).ToArray());

    private void AddTile()
    {
        var empty = Enumerable.Range(0, cells.Length).Where(cell => cells[cell] == null).ToArray();
        cells[empty[Random.Shared.Next(empty.Length)]] = new NumberTile(++lastId, Random.Shared.Next(10) == 0 ? 4 : 2);
    }
}
