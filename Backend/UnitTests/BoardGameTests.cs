using Engines;

namespace UnitTests;

public class BoardGameTests
{
    [Fact]
    public void ConnectFourWinsInEveryDirection()
    {
        Assert.Equal([0], Drop(0, 1, 0, 1, 0, 1, 0).Winners); // Up
        Assert.Equal([0], Drop(0, 0, 1, 1, 2, 2, 3).Winners); // Across
        Assert.Equal([0], Drop(0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3).Winners); // Diagonally

        static ConnectFourGame Drop(params int[] columns)
        {
            var game = new ConnectFourGame();
            foreach (var column in columns) Assert.True(game.Drop(game.CurrentSeat!.Value, column));
            Assert.Equal(4, game.WinningLine.Count);
            Assert.Null(game.CurrentSeat);
            return game;
        }
    }

    [Fact]
    public void AFullColumnTakesNoMoreDiscs()
    {
        var game = new ConnectFourGame();
        for (var i = 0; i < 6; i++) Assert.True(game.Drop(i % 2, 0));
        Assert.False(game.Drop(0, 0));
        Assert.False(game.Drop(0, 7));
        Assert.False(game.Drop(1, 1)); // Not their turn
    }

    [Fact]
    public void TheComputerWinsAndBlocksInConnectFour()
    {
        for (var i = 0; i < 10; i++)
        {
            var winning = new ConnectFourGame();
            foreach (var column in new[] { 0, 6, 0, 6, 0, 5 }) winning.Drop(winning.CurrentSeat!.Value, column);
            winning.PlayComputerTurn();
            Assert.Equal([0], winning.Winners);

            var blocking = new ConnectFourGame();
            foreach (var column in new[] { 0, 6, 0, 5, 0 }) blocking.Drop(blocking.CurrentSeat!.Value, column);
            blocking.PlayComputerTurn();
            Assert.Equal(1, blocking.Cells[2 * ConnectFourGame.Columns]);
        }
    }

    [Fact]
    public void CheckersMustJumpAndKeepsJumping()
    {
        // The man on 42 can jump twice; the one on 46 could only move
        var game = new CheckersGame(new Dictionary<int, int> { [42] = 1, [46] = 1, [33] = -1, [17] = -1, [7] = -1 });
        Assert.All(game.Steps, step => Assert.Equal(42, step.From));
        Assert.False(game.Move(0, 46, 37));
        Assert.True(game.Move(0, 42, 24));
        Assert.Equal(0, game.CurrentSeat); // Not finished yet
        Assert.True(game.Move(0, 24, 10));
        Assert.Equal([42, 24, 10], game.LastPath);
        Assert.Equal([33, 17], game.LastCaptured);
        Assert.Equal(1, game.CurrentSeat);
    }

    [Fact]
    public void AManBecomesAKingAndMovesBack()
    {
        var game = new CheckersGame(new Dictionary<int, int> { [10] = 1, [23] = -1 });
        Assert.True(game.Move(0, 10, 1));
        Assert.True(game.IsKing(1));
        Assert.True(game.Move(1, 23, 30));
        Assert.True(game.Move(0, 1, 10));
    }

    [Fact]
    public void WhoeverCannotMoveLosesAtCheckers()
    {
        var game = new CheckersGame(new Dictionary<int, int> { [28] = 1, [19] = -1 });
        Assert.True(game.Move(0, 28, 10));
        Assert.Equal([0], game.Winners);
        Assert.Equal(24, Enumerable.Range(0, 64).Count(square => new CheckersGame().SeatAt(square) != null));
    }

    [Fact]
    public void KingsThatOnlyWanderEndInADraw()
    {
        var game = new CheckersGame(new Dictionary<int, int> { [1] = 2, [62] = -2 });
        for (var i = 0; !game.IsOver; i++)
        {
            Assert.InRange(i, 0, CheckersGame.QuietTurnLimit);
            var (home, away) = i % 2 == 0 ? (1, 8) : (62, 55);
            Assert.True(game.Move(i % 2, i / 2 % 2 == 0 ? home : away, i / 2 % 2 == 0 ? away : home));
        }
        Assert.Equal([0, 1], game.Winners);
    }

    private static readonly Ship[] Fleet = [new(5, 0, true), new(4, 10, true), new(3, 20, true), new(3, 30, true), new(2, 40, true)];

    [Fact]
    public void ShipsMustFitOnTheBoardWithoutTouchingTheSameCell()
    {
        var game = new BattleshipGame();
        Assert.False(game.Place(0, Fleet[..4]));
        Assert.False(game.Place(0, [.. Fleet[..4], new(2, 9, true)])); // Over the edge
        Assert.False(game.Place(0, [.. Fleet[..4], new(2, 95, false)]));
        Assert.False(game.Place(0, [.. Fleet[..4], new(2, 0, false)])); // On top of others
        Assert.False(game.Place(0, [.. Fleet[..4], new(3, 40, true)])); // Wrong size
        Assert.False(game.Fire(0, 0));
        Assert.True(game.Place(0, Fleet));
        Assert.False(game.Place(0, Fleet));
        Assert.True(game.IsPlacing);
        Assert.True(game.Place(1, Fleet));
        Assert.False(game.IsPlacing);
    }

    [Fact]
    public void SinkingTheWholeFleetWins()
    {
        var game = new BattleshipGame();
        game.Place(0, Fleet);
        game.Place(1, Fleet);
        var targets = Fleet.SelectMany(ship => ship.Cells).ToList();
        for (var i = 0; i < targets.Count; i++)
        {
            Assert.True(game.Fire(0, targets[i]));
            Assert.Equal(i >= 4, game.IsSunk(Fleet[0], 1));
            if (i == targets.Count - 1) break;
            Assert.False(game.Fire(0, 99)); // Not their turn
            Assert.True(game.Fire(1, 99 - i));
        }
        Assert.Equal([0], game.Winners);
    }

    [Fact]
    public void TheComputerFinishesOffAShipItHit()
    {
        var total = 0;
        for (var i = 0; i < 20; i++)
        {
            var game = BattleshipGame.Create(2, 0);
            while (!game.IsOver) game.PlayComputerTurn();
            total += game.ShotsBy(game.Winners[0]).Count;
        }
        Assert.InRange(total / 20, 25, 65); // Guessing blindly takes about 95
    }

    [Fact]
    public void TheFirstCellIsAlwaysSafe()
    {
        foreach (var level in Enum.GetValues<MinesweeperLevel>())
        {
            for (var i = 0; i < 30; i++)
            {
                var game = new MinesweeperGame(level);
                Assert.True(game.Open(i));
                Assert.False(game.IsLost);
                Assert.Equal(0, game.MinesAround(i));
                Assert.Equal(game.MinesLeft, Enumerable.Range(0, game.Columns * game.Rows).Count(game.IsMine));
            }
        }
    }

    [Fact]
    public void OpeningEverythingWithoutAMineWins()
    {
        var game = new MinesweeperGame(4, 3, [3]);
        Assert.True(game.Open(8));
        Assert.True(game.IsWon); // One click opens all of it, except the mine
        Assert.False(game.Open(3));

        var lost = new MinesweeperGame(4, 3, [3]);
        Assert.True(lost.Flag(3));
        Assert.False(lost.Open(3)); // Flags protect
        Assert.True(lost.Flag(3));
        Assert.True(lost.Open(3));
        Assert.True(lost.IsLost);
        Assert.Equal(3, lost.Exploded);
    }

    [Fact]
    public void OpeningANumberAgainOpensItsNeighborsOnceTheFlagsMatch()
    {
        var game = new MinesweeperGame(3, 3, [0]);
        game.Open(4);
        Assert.False(game.Open(4));
        game.Flag(0);
        Assert.True(game.Open(4));
        Assert.True(game.IsWon);

        var wrong = new MinesweeperGame(3, 3, [0]);
        wrong.Open(4);
        wrong.Flag(1);
        Assert.True(wrong.Open(4));
        Assert.True(wrong.IsLost);
    }

    [Fact]
    public void EqualTilesJoinOnceAndKeepTheirPlace()
    {
        var game = new TwentyFortyEightGame([2, 2, 2, 2, 4, 0, 4, 8, 0, 0, 0, 0, 0, 0, 0, 0]);
        Assert.False(game.IsStuck);
        Assert.True(game.Move(Direction.Left));
        Assert.Equal([4, 4], game.Cells.Take(2).Select(tile => tile!.Value));
        Assert.Equal([8, 8], game.Cells.Skip(4).Take(2).Select(tile => tile!.Value)); // Not 16
        Assert.Equal(16, game.Score);
        Assert.Equal(3, game.Joined.Count);
        Assert.Equal(1, game.Cells[0]!.Id); // The first tile stayed
        Assert.Equal(5, game.Cells.Count(tile => tile != null));
    }

    [Fact]
    public void A2048WinsAndAFullBoardIsStuck()
    {
        var game = new TwentyFortyEightGame([1024, 1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        Assert.False(game.Move(Direction.Up)); // Nothing moves that way
        Assert.True(game.Move(Direction.Right));
        Assert.True(game.IsWon);
        Assert.True(new TwentyFortyEightGame([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]).IsStuck);
    }
}
