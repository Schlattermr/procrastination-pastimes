using Engines;
using Managers;

namespace UnitTests;

public class ScribbleGossipTests
{
    private static Stroke[] Line(int x = 10) => [new(1, 0, [x, 20, 30, 40])];
    private static ScribbleGossipGame New(int players = 3) => ScribbleGossipGame.Create(players, 0);

    private static void PlayRound(ScribbleGossipGame game)
    {
        var isDrawing = game.Stage == ScribbleStage.Draw;
        var round = game.Round;
        for (var seat = 0; seat < game.Players; seat++)
        {
            Assert.True(isDrawing ? game.Draw(seat, Line(seat)) : game.Write(seat, $"{round} by {seat}"));
        }
    }

    private static ScribbleGossipGame Finished(int players = 3)
    {
        var game = New(players);
        while (game.Stage != ScribbleStage.Reveal) PlayRound(game);
        return game;
    }

    [Theory]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(8)]
    public void EveryoneIsInEveryBookOnce(int players)
    {
        var game = Finished(players);
        for (var turned = 1; !game.IsOver; turned++) Assert.True(game.Turn(game.OpenBook, turned));
        for (var book = 0; book < players; book++)
        {
            var pages = game.ShownPages(book);
            Assert.Equal(players, pages.Select(page => page.Author).Distinct().Count());
            Assert.Equal(book, pages[0].Author);
            Assert.Equal(Enumerable.Range(0, players).Select(i => i % 2 == 1), pages.Select(page => page.IsDrawing));
        }
    }

    [Fact]
    public void PlayersOnlySeeThePageBeforeTheirs()
    {
        var game = New();
        Assert.True(game.Write(0, "  a   fish "));
        Assert.False(game.Write(0, "again"));
        Assert.Null(game.Look(1, 0, 0)); // Not before everyone is ready
        game.Write(1, "a cow");
        game.Write(2, "a dog");

        Assert.Equal(ScribbleStage.Draw, game.Stage);
        Assert.Equal("a fish", game.Look(1, game.BookOf(1), 0)!.Text);
        Assert.Null(game.Look(1, 1, 0));
        Assert.Null(game.Look(1, 2, 0));
        Assert.Empty(game.ShownPages(0));
        PlayRound(game);
        Assert.Null(game.Look(2, 0, 0)); // Guessing with only the drawing
        Assert.Equal(1, game.Look(2, 0, 1)!.Author);
    }

    [Fact]
    public void WhoeverIsLateIsSkipped()
    {
        var game = New();
        game.Write(0, "a fish");
        game.PassTime(TimeSpan.FromSeconds(61));
        game.Tick(_ => false);
        Assert.Equal(ScribbleStage.Write, game.Stage); // What browsers send at the last moment still counts
        Assert.Equal(TimeSpan.Zero, game.TimeLeft);
        Assert.True(game.Write(1, "a cow"));
        game.PassTime(TimeSpan.FromSeconds(5));
        game.Tick(_ => false);

        Assert.Equal(ScribbleStage.Draw, game.Stage);
        Assert.Contains(game.Look(0, 2, 0)!.Text, game.IdeasFor(2));
        game.Tick(seat => seat == 1); // Left
        Assert.True(game.IsReady(1));
        Assert.False(game.Draw(1, Line()));
        game.Draw(0, Line());
        game.Draw(2, Line());
        Assert.True(game.Look(2, 0, 1)!.IsMissed);
    }

    [Fact]
    public void AMissedGuessLeavesTheTextBeforeIt()
    {
        var game = New(4);
        PlayRound(game);
        PlayRound(game);
        game.Tick(_ => true);
        Assert.Equal(ScribbleStage.Draw, game.Stage);
        Assert.Equal("0 by 0", game.Look(3, 0, game.PageFor(3)!.Value)!.Text);
    }

    [Fact]
    public void OnlyRealDrawingsAndTextsAreAccepted()
    {
        var game = New();
        Assert.False(game.Draw(0, Line()));
        foreach (var text in new[] { "", "   ", new string('x', 81), "a\0b" }) Assert.False(game.Write(0, text));
        PlayRound(game);
        Assert.False(game.Write(0, "text"));
        Stroke[][] wrong =
        [
            [], [null!], [new(1, 0, null!)], [new(1, 0, [])], [new(1, 0, [1, 2, 3])], [new(-1, 0, [1, 2])], [new(11, 0, [1, 2])], [new(1, 3, [1, 2])],
            [new(1, 0, [1001, 2])], [new(1, 0, [2, 751])], [new(1, 0, [-1, 2])], [new(1, 0, new int[12002])], [.. Enumerable.Repeat(new Stroke(1, 0, [1, 2]), 401)],
        ];
        foreach (var drawing in wrong) Assert.False(game.Draw(0, drawing));
        Assert.True(game.Draw(0, [new(10, 2, [0, 0, 1000, 750])]));
    }

    [Fact]
    public void TheOwnerTurnsThePagesUnlessThatTakesLong()
    {
        var game = Finished();
        Assert.False(game.Turn(1, 1));
        Assert.True(game.Turn(0, 1));
        Assert.True(game.Turn(0, 1)); // A second click
        Assert.Equal(2, game.Turned);
        Assert.False(game.Turn(0, 3));
        game.PassTime(TimeSpan.FromSeconds(21));
        Assert.True(game.Turn(2, 2));
        Assert.Equal(3, game.ShownPages(0).Count);
        Assert.Empty(game.ShownPages(1));
    }

    [Fact]
    public void TheMostHeartsWin()
    {
        var game = Finished();
        Assert.False(game.Like(0, 0, 0)); // Your own
        Assert.False(game.Like(0, 0, 1)); // Not shown yet
        game.Turn(0, 1);
        Assert.True(game.Like(0, 0, 1));
        Assert.True(game.Like(0, 0, 1)); // Taken back
        Assert.Equal(0, game.HeartsOf(1));
        Assert.True(game.Like(2, 0, 1));
        while (!game.IsOver) game.Turn(game.OpenBook, game.Turned);
        Assert.Equal([1], game.Winners);
    }

    [Fact]
    public void NobodyWinsWithoutHearts()
    {
        var game = Finished();
        while (!game.IsOver) game.Turn(game.OpenBook, game.Turned);
        Assert.Empty(game.Winners);
    }

    [Fact]
    public void AGameGoesOnAfterARestartWithTimeToSpare()
    {
        var game = New();
        PlayRound(game);
        game.Draw(0, Line());
        game.PassTime(TimeSpan.FromSeconds(80));
        var copy = Snapshot.Load<ScribbleGossipGame>(Snapshot.Save(game))!;
        copy.Tick(_ => false);
        Assert.InRange(copy.TimeLeft.TotalSeconds, 85, 90);
        Assert.True(copy.IsReady(0));
        Assert.True(copy.Draw(1, Line()));
        Assert.True(copy.Draw(2, Line()));
        Assert.Equal(ScribbleStage.Guess, copy.Stage);
        Assert.Equal(Line()[0].Points, copy.Look(1, 2, 1)!.Drawing![0].Points.ToArray()[..4]);

        var before = Snapshot.Save(copy);
        copy.Tick(_ => false);
        Assert.Equal(before, Snapshot.Save(copy));
    }

    [Fact]
    public void TheComputerCannotTakeASeat()
    {
        var room = new GameRoom<ScribbleGossipGame>("ABCD", false);
        var host = room.Join("Ann")!;
        room.Join("Ben");
        Assert.False(room.Start(host, 1));
        Assert.False(room.Start(host, 0));
        var cas = room.Join("Cas")!;
        Assert.True(room.Start(host, 0));
        room.Leave(cas);
        Assert.True(room.Game!.IsReady(2));
    }
}
