using Engines;

namespace UnitTests;

public class PokerTests
{
    // "AS KH 10D" and so on
    private static List<Card> Cards(string text) => text.Split(' ').Select(code => new Card
    {
        CardNumber = code[..^1] switch { "A" => Number.Ace, "J" => Number.Jack, "Q" => Number.Queen, "K" => Number.King, var n => (Number)int.Parse(n) },
        CardSuit = code[^1] switch { 'C' => Suit.Clubs, 'D' => Suit.Diamonds, 'H' => Suit.Hearts, _ => Suit.Spades },
        FacingUp = true,
        Game = GameType.Solitaire
    }).ToList();

    private static int Score(string cards) => PokerHand.Score(Cards(cards).ToArray());

    [Theory]
    [InlineData("AS KS QS JS 10S 2D 3C", "Royal flush")]
    [InlineData("AS 2S 3S 4S 5S KD KC", "Straight flush")]
    [InlineData("9S 9D 9H 9C 2S 2D 2H", "Four of a kind")]
    [InlineData("9S 9D 9H 2C 2S 5D 7H", "Full house")]
    [InlineData("9S 9D 9H 2C 2S 2D 7H", "Full house")]
    [InlineData("2S 9S 4S JS KS KD KC", "Flush")]
    [InlineData("AS 2D 3S 4H 5S 9D KC", "Straight")]
    [InlineData("10S JD QS KH AS 2D 2C", "Straight")]
    [InlineData("7S 7D 7H 2C 9S KD QH", "Three of a kind")]
    [InlineData("7S 7D 9H 9C KS KD 2H", "Two pair")]
    [InlineData("7S 7D 9H 2C KS QD 3H", "Pair")]
    [InlineData("QS KD AH 2C 3S 9D 8H", "High card")]
    public void HandsAreRecognized(string cards, string expected)
    {
        Assert.Equal(expected, PokerHand.Name(Score(cards)));
    }

    [Theory]
    [InlineData("AS AD 3H 5C 9S", "KS KD QH JC 9D")] // Higher pair
    [InlineData("KS KH AH 5C 9S", "KC KD QH JC 9D")] // Same pair, better kicker
    [InlineData("2S 3D 4H 5C 6S", "AS 2D 3H 4C 5S")] // Ace is low in a five-high straight
    [InlineData("3S 3D 3H 2C 2S", "2D 2H 2C AS AD")] // Full houses compare the three first
    [InlineData("KS KD 4H 4C 5S", "QS QD JH JC AS")] // Top pair decides two pair
    public void BetterHandWins(string better, string worse)
    {
        Assert.True(Score(better) > Score(worse));
    }

    [Fact]
    public void SuitsAndUnusedCardsDoNotBreakTies()
    {
        Assert.Equal(Score("KS KD AH QC JS 3D 2H"), Score("KH KC AD QS JC 4D 2S"));
    }

    // Deals two cards to each seat in order, then the board
    private static PokerGame Game(int players, string cards) => new(players, 0, () => Cards(cards));

    [Fact]
    public void BlindsAndTurnOrderAreCorrect()
    {
        var three = new PokerGame(3);
        Assert.Equal([0, 10, 20], three.Seats.Select(s => s.Bet));
        Assert.Equal(0, three.CurrentSeat);

        var two = new PokerGame(2); // The button posts the small blind and acts first before the flop
        Assert.Equal([10, 20], two.Seats.Select(s => s.Bet));
        Assert.Equal(0, two.CurrentSeat);
        two.Act(0, PokerAction.Call);
        Assert.Equal(1, two.CurrentSeat); // The big blind may still raise
        Assert.True(two.CanRaise(1));
        two.Act(1, PokerAction.Call);
        Assert.Equal(3, two.Board.Count);
        Assert.Equal(1, two.CurrentSeat); // ...and acts first after it
    }

    [Fact]
    public void FoldingGivesThePotAwayWithoutShowingCards()
    {
        var game = new PokerGame(2);
        game.Act(0, PokerAction.Fold);

        Assert.True(game.IsHandOver);
        Assert.Equal([990, 1010], game.Seats.Select(s => s.Chips));
        Assert.All(game.Seats, seat => Assert.Null(seat.HandName));
    }

    [Fact]
    public void RaisesMustBeLargeEnough()
    {
        var game = new PokerGame(3);

        Assert.False(game.Act(0, PokerAction.Raise, 30));
        Assert.False(game.Act(0, PokerAction.Raise, 1001));
        Assert.False(game.Act(1, PokerAction.Call)); // Not their turn
        Assert.True(game.Act(0, PokerAction.Raise, 60));
        Assert.Equal(100, game.MinRaise(1));
    }

    [Fact]
    public void ShortStackOnlyWinsTheMainPot()
    {
        // Seat 1 loses 900 to seat 0 in the first hand, then goes all in for its last 100 with the best cards
        var hand = 0;
        var game = new PokerGame(3, 0, () => Cards(hand++ == 0
            ? "AS AH KS KH 2C 7D AD KD 3C 4C 5H"
            : "QS QH AS AH KS KH 2C 7D 9D 3S JC"));
        game.Act(0, PokerAction.Raise, 900);
        game.Act(1, PokerAction.Call);
        game.Act(2, PokerAction.Fold);
        while (!game.IsHandOver) game.Act(game.CurrentSeat!.Value, PokerAction.Call);
        Assert.Equal([1920, 100, 980], game.Seats.Select(s => s.Chips));

        game.NextHand(); // Seat 1 has the button and acts first
        Assert.True(game.Act(1, PokerAction.Raise, 100));
        Assert.True(game.Act(2, PokerAction.Raise, 980));
        Assert.True(game.Act(0, PokerAction.Call));

        Assert.True(game.IsHandOver);
        Assert.Equal(300, game.Seats[1].Won); // 100 from each player
        Assert.Equal(1760, game.Seats[2].Won); // Kings take the side pot: 880 from each of the others
        Assert.Equal([940, 300, 1760], game.Seats.Select(s => s.Chips));
    }

    [Fact]
    public void TiedHandsSplitThePot()
    {
        var game = Game(2, "2S 3H 2D 3C AS KS QH JD 10C");
        game.Act(0, PokerAction.Raise, 1000);
        game.Act(1, PokerAction.Call);

        Assert.Equal([1000, 1000], game.Seats.Select(s => s.Chips));
        Assert.False(game.IsOver);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(4)]
    [InlineData(6)]
    public void ComputersPlayWholeGamesWithoutLosingChips(int players)
    {
        for (var i = 0; i < 10; i++)
        {
            var game = new PokerGame(players);
            for (var steps = 0; !game.IsOver; steps++)
            {
                Assert.True(steps < 5000, "The game should end");
                if (game.IsHandOver)
                {
                    Assert.Equal(players * 1000, game.Seats.Sum(s => s.Chips));
                    Assert.True(game.NextHand());
                }
                else
                {
                    game.PlayComputerTurn();
                    Assert.All(game.Seats, seat => Assert.True(seat.Chips >= 0));
                }
            }
            Assert.Equal(players * 1000, game.Seats[game.Winners[0]].Chips);
        }
    }

    [Fact]
    public void ComputerBeatsAPlayerWhoAlwaysCalls()
    {
        const int games = 60;
        var computerWins = 0;
        for (var i = 0; i < games; i++)
        {
            var game = new PokerGame(2, i % 2);
            while (!game.IsOver)
            {
                if (game.IsHandOver) game.NextHand();
                else if (game.CurrentSeat == 0) game.Act(0, PokerAction.Call);
                else game.PlayComputerTurn();
            }
            computerWins += game.Winners[0];
        }
        Assert.True(computerWins > games * 0.5, $"Computer won {computerWins} of {games}");
    }

    [Fact]
    public void NobodyIsAskedToCallMoreThanAnAllInOpponentBet()
    {
        // Seat 0 is left with 5 chips, then posts them as the big blind against a small blind of 10
        var game = Game(2, "2C 7D AS AH KS KD 9C 4H 5H");
        game.Act(0, PokerAction.Raise, 995);
        game.Act(1, PokerAction.Call);
        while (!game.IsHandOver) game.Act(game.CurrentSeat!.Value, PokerAction.Call);
        Assert.Equal([5, 1995], game.Seats.Select(s => s.Chips));

        game.NextHand();

        Assert.True(game.IsHandOver); // Seat 1 already covers it, so there's nothing to decide
        Assert.Equal([1], game.Winners);
        Assert.Equal(2000, game.Seats[1].Chips);
    }
}
