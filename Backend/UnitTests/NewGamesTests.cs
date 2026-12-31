using Engines;
using Managers;

namespace UnitTests;

public class NewGamesTests
{
    // Cards written as rank and suit, such as "8H" or "10C"
    private static List<Card> Cards(string text) => text.Split(' ').Select(card => new Card
    {
        CardNumber = card[..^1] switch { "A" => Number.Ace, "J" => Number.Jack, "Q" => Number.Queen, "K" => Number.King, var n => (Number)int.Parse(n) },
        CardSuit = (Suit)"CDHS".IndexOf(card[^1]), FacingUp = false, Game = GameType.Solitaire
    }).ToList();

    private static List<Card> DeckStartingWith(string text)
    {
        var first = Cards(text);
        var rest = new Deck().CreateDeck(GameType.Solitaire).Where(card => !first.Any(f => f.CardNumber == card.CardNumber && f.CardSuit == card.CardSuit));
        return [.. first, .. rest];
    }

    private static int Find(IReadOnlyList<Card> hand, string card)
    {
        var wanted = Cards(card)[0];
        return hand.ToList().FindIndex(c => c.CardNumber == wanted.CardNumber && c.CardSuit == wanted.CardSuit);
    }

    // You hold 8H 5C KD ..., the other player 5D ..., and 5S is on the table with 9H next in the stock
    private static CrazyEightsGame Eights() => new(DeckStartingWith("8H 5C KD QD JD 10D 9D 5D 2C 3C 4C 6C 7C 9C 5S 9H 2S"), 2);

    [Fact]
    public void CrazyEightsNeedsAMatchingCard()
    {
        var game = Eights();
        Assert.False(game.Play(0, Find(game.Hand(0), "KD")));
        Assert.False(game.Play(1, Find(game.Hand(1), "5D"))); // Not their turn
        Assert.True(game.Play(0, Find(game.Hand(0), "5C")));
        Assert.Equal(Suit.Clubs, game.Suit);
        Assert.Equal(1, game.CurrentSeat);
    }

    [Fact]
    public void CrazyEightsLetsAnEightChooseTheSuit()
    {
        var game = Eights();
        var eight = Find(game.Hand(0), "8H");
        Assert.False(game.Play(0, eight));
        Assert.False(game.Play(0, eight, (Suit)7));
        Assert.True(game.Play(0, eight, Suit.Diamonds));
        Assert.False(game.Play(1, Find(game.Hand(1), "2C")));
        Assert.True(game.Play(1, Find(game.Hand(1), "5D")));
    }

    [Fact]
    public void CrazyEightsEndsTheTurnWhenTheDrawnCardDoesNotFit()
    {
        var game = Eights();
        Assert.False(game.Keep(0));
        Assert.True(game.Draw(0)); // The nine of hearts doesn't go on the five of spades
        Assert.Equal(1, game.CurrentSeat);
        Assert.True(game.Draw(1)); // The two of spades does
        Assert.Equal(1, game.CurrentSeat);
        Assert.False(game.Draw(1));
        Assert.True(game.Keep(1));
        Assert.Equal((8, 8), (game.Hand(0).Count, game.Hand(1).Count));
    }

    [Fact]
    public void CrazyEightsNeverLosesACard()
    {
        for (var i = 0; i < 40; i++)
        {
            var game = CrazyEightsGame.Create(2 + i % 5, 0);
            for (var turn = 0; !game.IsOver; turn++)
            {
                Assert.InRange(turn, 0, 5000);
                game.PlayComputerTurn();
            }
            Assert.NotEmpty(game.Winners);
        }
    }

    // Seat 0 has all the clubs, 1 the diamonds, 2 the hearts, 3 the spades
    private static HeartsGame OneSuitEach() => new(new[] { "C", "D", "H", "S" }
        .SelectMany(suit => Cards(string.Join(' ', "2 3 4 5 6 7 8 9 10 J Q K A".Split(' ').Select(rank => rank + suit)))).ToList());

    [Fact]
    public void HeartsPassesThreeCardsToTheLeftFirst()
    {
        var game = OneSuitEach();
        Assert.False(game.Pass(0, [0, 1]));
        Assert.False(game.Pass(0, [0, 0, 1]));
        Assert.False(game.Play(0, 0)); // Still passing
        Assert.True(game.Pass(2, [0, 1, 2])); // In any order
        Assert.True(game.Pass(0, [0, 1, 2]));
        Assert.False(game.Pass(0, [3, 4, 5]));
        Assert.True(game.Pass(3, [0, 1, 2]));
        Assert.Equal(13, game.Hand(1).Count);
        Assert.True(game.Pass(1, [0, 1, 2]));

        Assert.All(game.Hand(1).Take(3), card => Assert.Equal(Suit.Clubs, card.CardSuit));
        Assert.Equal(3, game.Received(1)!.Count);
        Assert.Equal(1, game.CurrentSeat); // Got the two of clubs
        Assert.False(game.Play(1, 1));
        Assert.True(game.Play(1, 0));
    }

    [Fact]
    public void HeartsMustFollowSuitAndKeepsPointsOutOfTheFirstTrick()
    {
        var game = OneSuitEach();
        for (var seat = 0; seat < 4; seat++) game.Pass(seat, [0, 1, 2]);
        game.Play(1, 0);
        // Seat 2 holds three diamonds and ten hearts, so it has to throw a diamond
        Assert.False(game.MayPlay(2, game.Hand(2)[^1]));
        Assert.True(game.MayPlay(2, game.Hand(2)[0]));
        game.Play(2, 0);
        // Seat 3 holds three hearts and ten spades
        Assert.False(game.MayPlay(3, Cards("QS")[0]));
        Assert.True(game.MayPlay(3, Cards("KS")[0]));
        game.Play(3, Find(game.Hand(3), "KS"));
        Assert.True(game.Play(0, 0));
        Assert.Equal(0, game.LastTrick!.Winner);
        Assert.False(game.HeartsBroken);
    }

    [Fact]
    public void HeartsHandsAlwaysCost26OrShootTheMoon()
    {
        for (var i = 0; i < 40; i++)
        {
            var game = HeartsGame.Create(4, 0);
            var hand = game.HandNumber;
            while (!game.IsOver)
            {
                game.PlayComputerTurn();
                if (game.HandNumber == hand && !game.IsOver) continue;
                hand = game.HandNumber;
                Assert.Contains(game.LastHand!.Sum(), new[] { 26, 78 });
            }
            Assert.True(game.Scores.Max() >= HeartsGame.PointLimit);
            Assert.All(game.Winners, seat => Assert.Equal(game.Scores.Min(), game.Scores[seat]));
        }
    }

    [Fact]
    public void MemoryKeepsPairsAndGivesAnotherTurn()
    {
        var game = new MemoryGame(Cards("AH KC AD KS 2H 2D"), 2);
        Assert.True(game.Flip(0, 0));
        Assert.False(game.Flip(0, 0)); // The same card
        Assert.True(game.Flip(0, 2));
        Assert.Equal((0, 1), (game.CurrentSeat, game.Scores[0]));
        Assert.False(game.Flip(0, 2)); // Already taken
        game.Flip(0, 1);
        game.Flip(0, 4);
        Assert.Equal(1, game.CurrentSeat);
        Assert.False(game.Turns[^1].IsMatch);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(20, 0)]
    public void MemoryAloneIsWonWithinTheTurnLimit(int misses, int winners)
    {
        var game = MemoryGame.Create(1, 0);
        var pairs = Enumerable.Range(0, game.Cards.Count).GroupBy(i => game.Cards[i].CardNumber).Select(group => group.ToArray()).ToList();
        for (var i = 0; i < misses; i++)
        {
            game.Flip(0, pairs[0][0]);
            game.Flip(0, pairs[1][0]);
        }
        foreach (var pair in pairs)
        {
            game.Flip(0, pair[0]);
            game.Flip(0, pair[1]);
        }
        Assert.True(game.IsOver);
        Assert.Equal(winners, game.Winners.Count);
    }

    [Theory]
    [InlineData("AH KH QH JH 10H", "Royal flush")]
    [InlineData("9H KH QH JH 10H", "Straight flush")]
    [InlineData("9H 9C 9S 9D 10H", "Four of a kind")]
    [InlineData("9H 9C 9S 2D 2H", "Full house")]
    [InlineData("AH 2C 3S 4D 5H", "Straight")]
    [InlineData("AH AC 3S 3D 5H", "Two pair")]
    [InlineData("JH JC 3S 4D 5H", "Jacks or better")]
    [InlineData("AH AC 3S 4D 5H", "Jacks or better")]
    [InlineData("10H 10C 3S 4D 5H", null)]
    public void VideoPokerKnowsItsPrizes(string hand, string? prize) => Assert.Equal(prize, VideoPokerGame.PrizeFor(Cards(hand))?.Name);

    [Fact]
    public void VideoPokerReplacesOnlyCardsThatAreNotHeld()
    {
        var game = new VideoPokerGame();
        Assert.False(game.Draw([]));
        Assert.False(game.Deal(15));
        Assert.True(game.Deal(100, DeckStartingWith("JH 3S JC 4D 5H KD KH KS")));
        Assert.False(game.Deal(100));
        Assert.False(game.Draw([5]));
        Assert.True(game.Draw([0, 2]));
        Assert.Equal(Cards("JH KD JC KH KS").Select(card => card.CardNumber), game.Hand.Select(card => card.CardNumber));
        Assert.Equal(("Full house", 900, 1300, true), (game.HandName, game.Won, game.Chips, game.IsWon));
    }

    [Fact]
    public void RoomsFollowTheNumberOfPlayersOfTheirGame()
    {
        var hearts = new RoomManager<HeartsGame>().Create(isSolo: true);
        var seat = hearts.Join("Ann")!;
        Assert.False(hearts.Start(seat, 2));
        Assert.True(hearts.Start(seat, 3));

        var memory = new RoomManager<MemoryGame>().Create(isSolo: true);
        Assert.True(memory.Start(memory.Join("Ann")!, 0));
    }
}
