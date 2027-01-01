using Engines;
using Managers;

namespace UnitTests;

public class SavingTests
{
    // Everything about a game, as text
    private static string Show<T>(T game) where T : class => Convert.ToBase64String(Snapshot.Save(game));

    private static T Copy<T>(T game) where T : class
    {
        var copy = Snapshot.Load<T>(Snapshot.Save(game))!;
        Assert.NotSame(game, copy);
        Assert.Equal(Show(game), Show(copy));
        return copy;
    }

    [Fact]
    public void SolitaireCanBeUndoneAndPlayedAfterLoading()
    {
        var game = new SolitaireGame();
        var start = game.Tableaus.Select(pile => pile.Count()).ToList();
        for (var i = 0; i < 30; i++) game.Draw();

        var copy = Copy(game);
        Assert.Same(copy.Tableaus[0], copy.Tableaus[0]);
        Assert.True(copy.Draw());
        while (copy.CanUndo) copy.Undo();

        Assert.Equal(24, copy.Stock.Count());
        Assert.Equal(start, copy.Tableaus.Select(pile => pile.Count()));
        Assert.Equal(0, copy.Discard.Count());
    }

    [Fact]
    public void BlackjackContinuesAfterLoading()
    {
        var game = new BlackjackGame();
        for (var i = 0; i < 20 && !game.IsWon && !game.IsLost; i++)
        {
            game.Deal(10);
            game = Copy(game);
            while (!game.IsRoundOver) game.Stand();
        }
        Assert.NotEmpty(game.Hands);
    }

    [Fact]
    public void PuzzlesContinueAfterLoading()
    {
        var mines = new MinesweeperGame(MinesweeperLevel.Hard);
        mines.Open(0);
        mines = Copy(mines);
        Assert.True(mines.IsOpen(0));
        Assert.Equal(MinesweeperLevel.Hard, mines.Level);

        var numbers = new TwentyFortyEightGame();
        for (var i = 0; !numbers.IsStuck; i++)
        {
            numbers.Move((Direction)(i % 4));
            if (i % 9 == 0) numbers = Copy(numbers);
        }
        Assert.True(numbers.Score > 0);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(6)]
    public void TableGamesCanBeFinishedAfterLoading(int players)
    {
        PlayToTheEnd(StandoffGame.Create(players, 0), _ => { });
        PlayToTheEnd(PokerGame.Create(players, 0), game => game.NextHand());
        PlayToTheEnd(CrazyEightsGame.Create(players, 0), _ => { });
        PlayToTheEnd(HeartsGame.Create(4, 0), _ => { });
        PlayToTheEnd(HouseOfAndersonGame.Create(players, 0), game => { if (!game.NextRound()) game.PassTime(TimeSpan.FromSeconds(9)); game.Tick(_ => true); });
        PlayToTheEnd(MemoryGame.Create(players, 0), _ => { });
        PlayToTheEnd(BlackjackTable.Create(players, 0), _ => { });
        PlayToTheEnd(VideoPokerTable.Create(players, 0), _ => { });
        PlayToTheEnd(MexicanTrainGame.Create(players, 0), game => game.NextRound());
        PlayToTheEnd(DominoesGame.Create(Math.Min(players, 4), 0), game => game.NextRound());
        PlayToTheEnd(AllFivesGame.Create(Math.Min(players, 4), 0), game => game.NextRound());
        PlayToTheEnd(FortyTwoGame.Create(4, 0), game => game.NextHand());
        PlayToTheEnd(ConnectFourGame.Create(2, 0), _ => { });
        PlayToTheEnd(CheckersGame.Create(2, 0), _ => { });
        PlayToTheEnd(BattleshipGame.Create(2, 0), _ => { });
    }

    private static void PlayToTheEnd<T>(T game, Action<T> between) where T : class, ITableGame<T>
    {
        for (var turn = 0; !game.IsOver; turn++)
        {
            Assert.InRange(turn, 0, 20000);
            if (turn % 7 == 0) game = Copy(game);
            if (game.CurrentSeat == null) between(game);
            else game.PlayComputerTurn();
        }
    }

    [Fact]
    public void LookingAtAGameDoesNotChangeWhatIsSaved()
    {
        var game = HouseOfAndersonGame.Create(3, 0);
        game.Tick(_ => false);
        var before = Show(game);
        Thread.Sleep(20);
        game.Tick(_ => false);
        Assert.Equal(before, Show(game));
    }

    [Fact]
    public void ManyRoomsFitAtOnce()
    {
        var rooms = new RoomManager<ConnectFourGame>();
        var first = rooms.Create(isSolo: true);
        for (var i = 0; i < 4000; i++) rooms.Create(isSolo: true);
        Assert.Same(first, rooms.Find(first.Code));
    }

    [Fact]
    public void RoomsAndSeatsComeBackAfterARestart()
    {
        var before = new RoomManager<StandoffGame>();
        var room = before.Create(isSolo: false);
        var seat = room.Join("Ann")!;
        room.Join("Ben");
        room.Start(seat, 1);
        var saved = Assert.Single(before.TakeUsed());

        var after = new RoomManager<StandoffGame>();
        Assert.True(after.Restore(saved.Id, saved.Data, DateTime.UtcNow));

        var restored = after.Find(room.Code)!;
        Assert.Equal(["Ann", "Ben", "Computer"], restored.Seats.Select(s => s.Name));
        Assert.Equal(seat.Id, restored.Seats[0].Id);
        Assert.False(restored.Seats[0].IsAutomatic); // Has time to come back
        Assert.False(after.Restore(saved.Id, saved.Data, DateTime.UtcNow.AddDays(-1)));
    }

    [Fact]
    public void OnlyUsedGamesAreSavedAgain()
    {
        var games = new GameManager<SolitaireGame>();
        var (id, _) = games.Create();
        Assert.Single(games.TakeUsed());
        Thread.Sleep(30);
        Assert.Empty(games.TakeUsed());
        games.Find(id);
        Assert.Equal(id.ToString(), Assert.Single(games.TakeUsed()).Id);
        Assert.True(games.Contains(id.ToString()));
    }

    [Fact]
    public void LoginsSurviveARestartWithoutSavingTheirIds()
    {
        var before = new LoginSessions(TimeProvider.System);
        var id = before.Create();
        var saved = Assert.Single(before.TakeUsed());
        Assert.NotEqual(id, saved.Id);

        var after = new LoginSessions(TimeProvider.System);
        Assert.True(after.Restore(saved.Id, saved.Data, DateTime.UtcNow));
        Assert.True(after.Use(id));
        Assert.False(after.Use(saved.Id));
        after.End(id);
        Assert.False(after.Contains(saved.Id));
    }

    private class Older { public int A = 1; }
    private class Newer { public int A = 1; public int B = 2; }

    [Fact]
    public void SnapshotsOfAnotherVersionAreRefused() => Assert.Null(Snapshot.Load<Newer>(Snapshot.Save(new Older())));
}
