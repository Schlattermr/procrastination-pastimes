using Engines;

namespace UnitTests;

public class StandoffGameTests
{
    private static Card Card(int number) => new()
    {
        CardNumber = (Number)number,
        CardSuit = number == 14 ? Suit.Joker : Suit.Hearts,
        FacingUp = false,
        Game = GameType.Standoff
    };

    // Cards are dealt one at a time to each seat in turn
    private static StandoffGame Game(int players, params int[] numbers) => new(numbers.Select(Card).ToList(), players);

    [Theory]
    [InlineData(new[] { 10, 9 }, new[] { 0 })]
    [InlineData(new[] { 7, 7 }, new[] { 0, 1 })]
    [InlineData(new[] { 14, 13, 5 }, new[] { 0 })]
    [InlineData(new[] { 1, 14 }, new[] { 0 })] // Aces beat jokers...
    [InlineData(new[] { 1, 2 }, new[] { 1 })] // ...but are low otherwise
    [InlineData(new[] { 13, 14, 1 }, new[] { 2 })] // A joker makes aces the highest of all
    [InlineData(new[] { 9, 9, 3 }, new[] { 0, 1 })]
    public void HighestCardFollowsTheRules(int[] numbers, int[] expected)
    {
        var plays = numbers.Select((number, seat) => new StandoffPlay(seat, Card(number))).ToList();

        Assert.Equal(expected, StandoffGame.HighestSeats(plays));
    }

    [Theory]
    [InlineData(2, 54)]
    [InlineData(3, 54)]
    [InlineData(4, 52)]
    [InlineData(5, 50)]
    [InlineData(6, 54)]
    public void EveryoneGetsTheSameNumberOfCards(int players, int cardsInPlay)
    {
        var game = new StandoffGame(players);

        Assert.Equal(cardsInPlay, game.CardsInPlay);
        Assert.All(Enumerable.Range(0, players), seat => Assert.Equal(5, game.Hand(seat).Count));
        Assert.Equal(cardsInPlay / players - 5, game.DeckCount);
    }

    [Fact]
    public void WinnerTakesTheCardsAndLeadsNext()
    {
        var game = Game(3, 5, 13, 4, 2, 2, 2);

        Assert.True(game.Play(0, 0));
        Assert.True(game.Play(1, 0));
        Assert.Null(game.LastRound);
        Assert.True(game.Play(2, 0));

        Assert.Equal([0, 3, 0], game.Scores);
        Assert.Equal(1, game.CurrentSeat);
        Assert.Equal(1, game.LastRound!.Winner);
    }

    [Fact]
    public void PlayingOutOfTurnIsRejected()
    {
        var game = new StandoffGame(3);

        Assert.False(game.Play(1, 0));
        Assert.False(game.Play(0, 5));
        Assert.False(game.Play(0, -1));
        Assert.Empty(game.Table);
    }

    [Fact]
    public void TieAddsFaceDownCardsAndNextWinnerTakesThePot()
    {
        // Seat 0 holds a 7 and four kings, seat 1 five 7s, and both decks have two more cards
        var game = Game(2, 7, 7, 13, 7, 13, 7, 13, 7, 13, 7, 2, 2, 2, 2);

        game.Play(0, 0);
        game.Play(1, 0);
        Assert.Null(game.LastRound!.Winner);
        Assert.Equal(6, game.Pot); // Two played, and two face down each

        game.Play(0, 0);
        game.Play(1, 0);
        Assert.Equal([8, 0], game.Scores);
        Assert.Equal(0, game.Pot);
        Assert.True(game.IsOver); // Seat 1 can't catch up
        Assert.Equal([0], game.Winners);
        Assert.False(game.Play(0, 0));
    }

    [Fact]
    public void ComputerWinsAsCheaplyAsItCan()
    {
        var game = Game(2, 8, 13, 2, 9, 2, 3);

        game.Play(0, 0);
        game.PlayComputerTurn();

        Assert.Equal(Number.Nine, game.LastRound!.Plays[1].Card.CardNumber);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    [InlineData(6)]
    public void ComputersAlwaysFinishAFairGame(int players)
    {
        for (var i = 0; i < 200; i++)
        {
            var game = new StandoffGame(players);
            for (var turns = 0; !game.IsOver; turns++)
            {
                Assert.True(turns <= 54, "The game should end within one pass through the deck");
                game.PlayComputerTurn();
            }

            Assert.InRange(game.Scores.Sum(), 1, game.CardsInPlay);
            Assert.NotEmpty(game.Winners);
        }
    }

    [Fact]
    public void ThinkingBeatsPlayingAtRandom()
    {
        const int games = 2000;
        int randomWins = 0, thoughtfulWins = 0;
        var random = new Random(1);

        for (var i = 0; i < games; i++)
        {
            if (PlayOut(game => random.Next(game.Hand(0).Count))) randomWins++;
            if (PlayOut(Sensible)) thoughtfulWins++;
        }

        // The computer should usually beat random play but be beatable by a sensible player
        Assert.InRange(randomWins / (double)games, 0.02, 0.40);
        Assert.InRange(thoughtfulWins / (double)games, 0.40, 0.75);

        static bool PlayOut(Func<StandoffGame, int> choose)
        {
            var game = new StandoffGame(2);
            while (!game.IsOver)
            {
                if (game.CurrentSeat == 0) Assert.True(game.Play(0, choose(game)));
                else game.PlayComputerTurn();
            }
            return game.Winners is [0];
        }

        // Answers with the cheapest winning card, and leads low unless there is a pot to win
        static int Sensible(StandoffGame game)
        {
            var hand = game.Hand(0).ToList();
            var low = hand.IndexOf(hand.MinBy(c => c.GetCardValue())!);
            if (game.Table.Count == 0)
            {
                return game.Pot > 0 ? hand.IndexOf(hand.MaxBy(c => c.GetCardValue())!) : low;
            }
            var winner = hand.Where(c => StandoffGame.HighestSeats([.. game.Table, new StandoffPlay(0, c)]) is [0]).MinBy(c => c.GetCardValue());
            return winner == null ? low : hand.IndexOf(winner);
        }
    }
}
