namespace Engines;

/// <summary>One step of a piece. A turn with several jumps has several steps.</summary>
/// <param name="Captured">The square of the piece that is jumped over</param>
public record CheckersStep(int From, int To, int? Captured);

/// <summary>
/// American checkers for two players. Men move one square diagonally forward, kings also backward. Jumping is a must, and goes on
/// for as long as the same piece can. A man that reaches the far side becomes a king, which ends the turn. Whoever can't move loses.
/// The game is a draw after 40 turns each without a jump or a man moving.
/// </summary>
public class CheckersGame : ITableGame<CheckersGame>
{
    public const int Size = 8;
    public const int QuietTurnLimit = 80;
    private const int Depth = 4; // How many turns the computer thinks ahead
    private const int Lost = -100_000;

    // 1 is a man and 2 a king of seat 0, who moves up. The pieces of seat 1 are negative.
    private readonly int[] board = new int[Size * Size];
    private List<int> path = [];
    private List<int> captured = [];
    private int turn;
    private int quietTurns;
    private int? jumping; // The piece that has to go on jumping
    private bool isStuck; // The player whose turn it is can't move

    public static int MaxSeats => 2;

    /// <summary>The squares a piece visited in the last turn, or in this one if it isn't finished</summary>
    public IReadOnlyList<int> LastPath => path;
    public IReadOnlyList<int> LastCaptured => captured;
    public int? CurrentSeat => IsOver ? null : turn;
    public bool IsOver => isStuck || quietTurns >= QuietTurnLimit;
    public IReadOnlyList<int> Winners => isStuck ? [1 - turn] : IsOver ? [0, 1] : [];

    /// <summary>What the current player may do</summary>
    public IReadOnlyList<CheckersStep> Steps => IsOver ? [] : StepsFor(board, turn, jumping);

    public CheckersGame(int firstSeat = 0)
    {
        turn = firstSeat;
        for (var square = 0; square < board.Length; square++)
        {
            if (!IsDark(square)) continue;
            if (square / Size < 3) board[square] = -1;
            if (square / Size > 4) board[square] = 1;
        }
    }

    /// <param name="pieces">1 is a man and 2 a king of seat 0; negative for seat 1</param>
    public CheckersGame(IReadOnlyDictionary<int, int> pieces, int firstSeat = 0)
    {
        turn = firstSeat;
        foreach (var (square, piece) in pieces) board[square] = piece;
        isStuck = StepsFor(board, turn, null).Count == 0;
    }

    public static CheckersGame Create(int players, int firstSeat) => new(firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out
    public static bool IsDark(int square) => (square / Size + square % Size) % 2 == 1;

    public int? SeatAt(int square) => board[square] == 0 ? null : board[square] > 0 ? 0 : 1;
    public bool IsKing(int square) => Math.Abs(board[square]) == 2;

    public bool Move(int seat, int from, int to)
    {
        if (seat != CurrentSeat || Steps.FirstOrDefault(step => step.From == from && step.To == to) is not { } step) return false;

        if (jumping == null)
        {
            path = [from];
            captured = [];
        }
        var wasMan = !IsKing(from);
        path.Add(to);
        if (step.Captured is { } square) captured.Add(square);
        if (Apply(board, step))
        {
            jumping = to;
            return true;
        }

        jumping = null;
        quietTurns = wasMan || step.Captured != null ? 0 : quietTurns + 1;
        turn = 1 - turn;
        isStuck = StepsFor(board, turn, null).Count == 0;
        return true;
    }

    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;

        var best = Steps.MaxBy(step =>
        {
            var after = board.ToArray();
            return (Apply(after, step) ? Search(after, seat, step.To, Depth, 2 * Lost, -2 * Lost) : -Search(after, 1 - seat, null, Depth, 2 * Lost, -2 * Lost))
                + Random.Shared.Next(6);
        })!;
        Move(seat, best.From, best.To);
    }

    // How good the board is for the player who is about to move
    private static int Search(int[] board, int seat, int? jumping, int depth, int alpha, int beta)
    {
        if (depth == 0 && jumping == null) return Judge(board, seat);
        var steps = StepsFor(board, seat, jumping);
        if (steps.Count == 0) return Lost - depth;

        foreach (var step in steps)
        {
            var after = board.ToArray();
            var score = Apply(after, step) ? Search(after, seat, step.To, depth, alpha, beta) : -Search(after, 1 - seat, null, depth - 1, -beta, -alpha);
            alpha = Math.Max(alpha, score);
            if (alpha >= beta) break;
        }
        return alpha;
    }

    private static int Judge(int[] board, int seat)
    {
        var score = 0;
        for (var square = 0; square < board.Length; square++)
        {
            var piece = board[square];
            if (piece == 0) continue;
            var (row, column) = (square / Size, square % Size);
            var forward = piece > 0 ? Size - 1 - row : row;
            var worth = Math.Abs(piece) == 2 ? 160 : 100 + forward * 2 + (forward == 0 ? 8 : 0); // Men at home keep kings away
            if (column is > 1 and < 6 && row is > 1 and < 6) worth += 4;
            score += piece > 0 == (seat == 0) ? worth : -worth;
        }
        return score;
    }

    /// <returns>Whether the same piece has to jump again</returns>
    private static bool Apply(int[] board, CheckersStep step)
    {
        var piece = board[step.From];
        board[step.From] = 0;
        if (step.Captured is { } square) board[square] = 0;
        var crowned = Math.Abs(piece) == 1 && step.To / Size == (piece > 0 ? 0 : Size - 1);
        board[step.To] = crowned ? piece * 2 : piece;
        return step.Captured != null && !crowned && StepsFor(board, piece > 0 ? 0 : 1, step.To).Count > 0;
    }

    // If a piece is in the middle of its jumps, only that one may go on
    private static List<CheckersStep> StepsFor(int[] board, int seat, int? jumping)
    {
        var moves = new List<CheckersStep>();
        var jumps = new List<CheckersStep>();
        for (var from = 0; from < board.Length; from++)
        {
            var piece = board[from];
            if (piece == 0 || piece > 0 != (seat == 0) || (jumping != null && jumping != from)) continue;

            foreach (var down in Math.Abs(piece) == 2 ? new[] { -1, 1 } : [seat == 0 ? -1 : 1])
            {
                foreach (var right in new[] { -1, 1 })
                {
                    if (Next(from, down, right) is not { } near) continue;
                    if (board[near] == 0) moves.Add(new CheckersStep(from, near, null));
                    else if (board[near] > 0 != piece > 0 && Next(near, down, right) is { } far && board[far] == 0) jumps.Add(new CheckersStep(from, far, near));
                }
            }
        }
        return jumps.Count > 0 || jumping != null ? jumps : moves;
    }

    private static int? Next(int square, int down, int right)
    {
        var (row, column) = (square / Size + down, square % Size + right);
        return row is >= 0 and < Size && column is >= 0 and < Size ? row * Size + column : null;
    }
}
