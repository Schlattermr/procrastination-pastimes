using Engines;

namespace UnitTests;

public class BlackjackGameTests
{
    // Dealt in order: player, dealer, player, dealer, then draws
    private static BlackjackGame Game(params int[] numbers) => new(numbers.Select(number => new Card
    {
        CardNumber = (Number)number,
        CardSuit = Suit.Spades,
        FacingUp = true,
        Game = GameType.Solitaire
    }).ToList());

    [Fact]
    public void BlackjackPaysThreeToTwo()
    {
        var game = Game(1, 9, 13, 9);

        Assert.True(game.Deal(100));
        Assert.Equal("blackjack", game.Hands[0].Result);
        Assert.Equal(650, game.Chips);
        Assert.Equal(2, game.Dealer.Cards.Count); // No need to draw
    }

    [Theory]
    [InlineData(new[] { 1, 1, 13, 13 }, "push", 500)] // Both have blackjack
    [InlineData(new[] { 10, 1, 9, 13 }, "lose", 400)] // Only the dealer does
    public void DealerBlackjackEndsTheRound(int[] cards, string result, int chips)
    {
        var game = Game(cards);
        game.Deal(100);

        Assert.True(game.IsRoundOver);
        Assert.Equal(result, game.Hands[0].Result);
        Assert.Equal(chips, game.Chips);
    }

    [Theory]
    [InlineData(new[] { 10, 10, 9, 8 }, "win", 600)]
    [InlineData(new[] { 10, 10, 8, 8 }, "push", 500)]
    [InlineData(new[] { 10, 10, 7, 8 }, "lose", 400)]
    [InlineData(new[] { 10, 10, 7, 6, 10 }, "win", 600)] // Dealer must draw on 16 and busts
    [InlineData(new[] { 10, 1, 9, 6 }, "win", 600)] // Dealer stands on ace-six
    public void StandingComparesHands(int[] cards, string result, int chips)
    {
        var game = Game(cards);
        game.Deal(100);
        game.Stand();

        Assert.Equal(result, game.Hands[0].Result);
        Assert.Equal(chips, game.Chips);
    }

    [Fact]
    public void AcesCountAsOneWhenElevenWouldBust()
    {
        var game = Game(1, 10, 6, 7, 10);
        game.Deal(10);
        Assert.Equal(17, game.Hands[0].Total);

        game.Hit();
        Assert.Equal(17, game.Hands[0].Total);
        Assert.False(game.IsRoundOver);
    }

    [Fact]
    public void BustingLosesWithoutTheDealerDrawing()
    {
        var game = Game(10, 10, 6, 6, 10);
        game.Deal(100);
        game.Hit();

        Assert.Equal("bust", game.Hands[0].Result);
        Assert.Equal(2, game.Dealer.Cards.Count);
        Assert.Equal(400, game.Chips);
    }

    [Fact]
    public void DoublingTakesOneCardForTwiceTheBet()
    {
        var game = Game(6, 10, 5, 8, 10);
        game.Deal(100);

        Assert.True(game.Double());
        Assert.True(game.IsRoundOver);
        Assert.Equal(700, game.Chips);
    }

    [Fact]
    public void SplitHandsArePlayedAndPaidSeparately()
    {
        var game = Game(8, 10, 8, 9, 10, 3, 10);
        game.Deal(100); // Splits into 8+10 and 8+3

        Assert.True(game.Split());
        Assert.Equal([18, 11], game.Hands.Select(hand => hand.Total));
        game.Stand();
        Assert.Equal(1, game.ActiveHand);
        game.Hit();

        Assert.Equal(["lose", "win"], game.Hands.Select(hand => hand.Result));
        Assert.Equal(500, game.Chips);
    }

    [Fact]
    public void SplitAcesGetOneCardEachAndAreNotBlackjack()
    {
        var game = Game(1, 10, 1, 9, 13, 5);
        game.Deal(100);
        game.Split();

        Assert.True(game.IsRoundOver);
        Assert.Equal(["win", "lose"], game.Hands.Select(hand => hand.Result));
        Assert.Equal(500, game.Chips);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-50)]
    [InlineData(15)]
    [InlineData(110)]
    public void InvalidBetsAreRejected(int bet)
    {
        Assert.False(new BlackjackGame().Deal(bet));
    }

    [Fact]
    public void GameEndsAtTheTarget()
    {
        var game = Game([.. Enumerable.Repeat(new[] { 10, 10, 9, 8 }, 5).SelectMany(cards => cards)]);
        for (var i = 0; i < 5; i++)
        {
            Assert.False(game.IsWon);
            game.Deal(100);
            game.Stand();
        }

        Assert.True(game.IsWon);
        Assert.False(game.Deal(10));
    }

    [Fact]
    public void RandomPlayAlwaysReachesAnEnd()
    {
        var random = new Random(1);
        for (var i = 0; i < 100; i++)
        {
            var game = new BlackjackGame();
            for (var steps = 0; !game.IsWon && !game.IsLost && steps < 5000; steps++)
            {
                if (game.IsRoundOver) Assert.True(game.Deal(Math.Min(100, game.Chips / 10 * 10)));
                else if (game.CanSplit && random.Next(2) == 0) Assert.True(game.Split());
                else if (game.CanDouble && random.Next(4) == 0) Assert.True(game.Double());
                else if (game.Hands[game.ActiveHand!.Value].Total < 15) Assert.True(game.Hit());
                else Assert.True(game.Stand());
                Assert.True(game.Chips >= 0);
            }
            Assert.True(game.IsWon || game.IsLost);
        }
    }
}
