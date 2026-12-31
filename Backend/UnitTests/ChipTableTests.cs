using Engines;
using Managers;

namespace UnitTests;

public class ChipTableTests
{
    private static Card Card(int number, Suit suit = Suit.Spades) =>
        new() { CardNumber = (Number)number, CardSuit = suit, FacingUp = true, Game = GameType.Solitaire };

    // Dealt in order: each player, the dealer, each player again, the dealer, then draws
    private static BlackjackTable Table(int players, params int[] numbers) => new(players, numbers.Select(number => Card(number)).ToList());

    [Fact]
    public void BlackjackIsDealtOnceEveryoneHasBet()
    {
        var game = Table(2, 10, 10, 10, 9, 8, 8);
        Assert.True(game.Bet(1, 100));
        Assert.False(game.Bet(1, 50));
        Assert.True(game.IsBetting);
        Assert.Equal(0, game.CurrentSeat);
        Assert.True(game.Bet(0, 50));

        Assert.False(game.IsBetting);
        Assert.True(game.Stand(1)); // Nobody has to wait for a turn
        Assert.False(game.Hit(1));
        Assert.True(game.Stand(0));

        Assert.Equal([550, 500], game.Players.Select(player => player.Chips)); // 19 and 18 against 18
        Assert.Equal(["win", "push"], game.Players.Select(player => player.Hands[0].Result));
        Assert.Equal(2, game.Round);
        Assert.True(game.IsBetting);
    }

    [Fact]
    public void BlackjackPaysThreeToTwoAtTheTableToo()
    {
        var game = Table(2, 1, 10, 10, 13, 6, 6, 10);
        game.Bet(0, 100);
        game.Bet(1, 100);
        Assert.Equal(1, game.CurrentSeat); // Blackjack has nothing left to decide
        game.Stand(1); // The dealer draws to 16 and busts

        Assert.Equal([650, 600], game.Players.Select(player => player.Chips));
    }

    [Fact]
    public void ADealerBlackjackEndsTheRoundForEveryone()
    {
        var game = Table(2, 10, 1, 1, 9, 13, 13);
        game.Bet(0, 100);
        game.Bet(1, 100);

        Assert.Equal(["lose", "push"], game.Players.Select(player => player.Hands[0].Result));
        Assert.Equal(2, game.Round);
    }

    [Fact]
    public void TheMostChipsWinAfterTenRoundsWithoutATarget()
    {
        // Every round player 0 gets 20 and player 1 gets 17, against 18
        var game = Table(2, [.. Enumerable.Repeat(new[] { 10, 10, 10, 10, 7, 8 }, 10).SelectMany(cards => cards)]);
        for (var round = 1; round <= 10; round++)
        {
            Assert.False(game.IsOver);
            Assert.Equal(round, game.Round);
            Assert.True(game.Bet(0, 100));
            Assert.True(game.Bet(1, 10));
            game.Stand(0);
            game.Stand(1);
        }

        Assert.True(game.IsOver);
        Assert.Equal([0], game.Winners);
        Assert.Equal(1500, game.Players[0].Chips); // Well past the solo target
        Assert.False(game.Bet(0, 10));
    }

    [Fact]
    public void TheGameEndsWhenOnlyOnePlayerHasChips()
    {
        var game = Table(2, [.. Enumerable.Repeat(new[] { 10, 10, 10, 10, 7, 8 }, 5).SelectMany(cards => cards)]);
        for (var round = 0; round < 5; round++)
        {
            game.Bet(0, 10);
            game.Bet(1, 100);
            game.Stand(0);
            game.Stand(1);
        }
        Assert.True(game.IsOver);
        Assert.False(game.IsActive(1));
        Assert.Equal([0], game.Winners);
    }

    [Fact]
    public void ComputersFinishBothGames()
    {
        for (var i = 0; i < 200; i++)
        {
            PlayOut(BlackjackTable.Create(6, 0), game => game.Players.Min(player => player.Chips));
            PlayOut(VideoPokerTable.Create(6, 0), game => game.Machines.Min(machine => machine.Chips));
        }
    }

    private static void PlayOut<T>(T game, Func<T, int> fewestChips) where T : ITableGame<T>
    {
        for (var turn = 0; !game.IsOver; turn++)
        {
            Assert.InRange(turn, 0, 5000);
            Assert.NotNull(game.CurrentSeat);
            game.PlayComputerTurn();
            Assert.True(fewestChips(game) >= 0);
        }
        Assert.NotEmpty(game.Winners);
    }

    [Fact]
    public void VideoPokerWaitsForEveryoneBeforeTheNextHand()
    {
        var game = new VideoPokerTable(2);
        Assert.True(game.Deal(1, 10));
        Assert.True(game.Draw(1, []));
        Assert.True(game.HasFinished(1));
        Assert.False(game.Deal(1, 10));

        Assert.True(game.Deal(0, 10));
        Assert.False(game.Draw(0, [5]));
        Assert.True(game.Draw(0, [0, 1]));
        Assert.Equal(2, game.Round);
        Assert.True(game.Deal(1, 10));
    }

    [Fact]
    public void OnlySoloVideoPokerStopsAtATarget()
    {
        List<Card> Royal() => [Card(1), Card(10), Card(11), Card(12), Card(13)];
        VideoPokerGame Win(VideoPokerGame game)
        {
            game.Deal(100, Royal());
            game.Draw([0, 1, 2, 3, 4]);
            return game;
        }

        Assert.True(Win(new VideoPokerGame()).IsWon);
        var endless = Win(new VideoPokerGame(null));
        Assert.False(endless.IsWon);
        Assert.True(endless.Deal(10));
    }

    [Theory]
    [InlineData(new[] { 5, 5, 9, 11, 13 }, new[] { 0, 1 })]
    [InlineData(new[] { 2, 11, 5, 9, 1 }, new[] { 1, 4 })]
    [InlineData(new[] { 4, 5, 6, 7, 8 }, new[] { 0, 1, 2, 3, 4 })]
    public void TheComputerHoldsSensibleCards(int[] numbers, int[] held)
    {
        var hand = numbers.Select((number, i) => Card(number, (Suit)(i % 4))).ToList();
        Assert.Equal(held, VideoPokerTable.ChooseHeld(hand));
    }

    [Fact]
    public void AnAbsentPlayerDoesNotHoldUpTheRoom()
    {
        var room = new RoomManager<BlackjackTable>().Create(isSolo: false);
        var ann = room.Join("Ann")!;
        var ben = room.Join("Ben")!;
        Assert.True(room.Start(ann, 1));
        Assert.True(room.Play(ann, (game, seat) => game.Bet(seat, 10)));
        room.Leave(ben);
        Assert.False(room.Game!.IsBetting && room.Game.Round == 1);
    }
}
