using Engines;
using Managers;

namespace UnitTests;

public class DominoTests
{
    // The given tiles first, then the rest of the set
    private static List<Domino> Tiles(int highest, params int[] numbers)
    {
        var first = numbers.Select(number => new Domino(number / 10, number % 10)).ToList();
        return [.. first, .. Domino.NewShuffled(highest).Except(first).OrderBy(tile => tile.Pips)];
    }

    [Fact]
    public void SetsHaveEveryTileOnce()
    {
        Assert.Equal(28, Domino.NewShuffled(6).Distinct().Count());
        Assert.Equal(55, Domino.NewShuffled(9).Distinct().Count());
    }

    [Fact]
    public void TilesMustMatchAnEndAndDrawingIsOnlyAllowedWhenNothingFits()
    {
        var game = new DominoesGame(2, 0, Tiles(6, 65, 54, 53, 52, 51, 50, 44, 66, 63, 62, 61, 60, 33, 32));
        Assert.False(game.Draw(0));
        Assert.True(game.Play(0, 0, DominoEnd.Right)); // 6-5
        Assert.False(game.Play(1, 0, DominoEnd.Right)); // 6-6 doesn't fit a 5
        Assert.True(game.Play(1, 0, DominoEnd.Left));
        Assert.True(game.Play(0, 0, DominoEnd.Right)); // 5-4
        Assert.Equal([new PlacedDomino(6, 6), new PlacedDomino(6, 5), new PlacedDomino(5, 4)], game.Line);
        Assert.Equal(1, game.Center); // The first tile stays where it is
        Assert.False(game.Play(0, 0, DominoEnd.Right)); // Not their turn
    }

    [Fact]
    public void PlayingYourLastTileScoresWhatTheOthersHold()
    {
        var game = new DominoesGame(2, 0, Tiles(6, 66, 65, 55, 54, 44, 43, 33, 63, 62, 61, 60, 11, 10, 20));
        while (!game.IsRoundOver)
        {
            var seat = game.CurrentSeat!.Value;
            var index = game.Hand(seat).ToList().FindIndex(tile => game.EndsFor(tile).Contains(DominoEnd.Right));
            if (index >= 0) game.Play(seat, index, DominoEnd.Right);
            else if (game.CanPlay(seat)) game.PlayComputerTurn();
            else game.Draw(seat);
        }
        var round = game.LastRound!;
        if (round is { Winner: { } winner, IsBlocked: false })
        {
            Assert.Empty(game.Hand(winner));
            Assert.Equal(game.Hand(1 - winner).Sum(tile => tile.Pips), round.Points);
            Assert.Equal(round.Points, game.Scores[winner]);
        }
        Assert.True(game.NextRound() || game.IsOver);
    }

    [Fact]
    public void AllFivesScoresTheEndsAndGrowsFourWaysFromTheFirstDouble()
    {
        var game = new AllFivesGame(2, 0, Tiles(6, 55, 65, 10, 20, 30, 40, 11, 51, 54, 53, 21, 31, 41, 22));
        game.Play(0, 0, DominoEnd.Right); // The double five counts on both sides
        Assert.Equal(10, game.Scores[0]);
        Assert.Equal([DominoEnd.Left, DominoEnd.Right], game.EndsFor(new Domino(5, 1)));
        game.Play(1, 0, DominoEnd.Right); // 5-1: 10 and 1
        Assert.Equal(11, game.EndTotal);
        Assert.Equal(0, game.Scores[1]);
        game.Play(0, 0, DominoEnd.Left); // 6-5: 6 and 1
        Assert.Equal(7, game.EndTotal);
        Assert.Equal([DominoEnd.Up, DominoEnd.Down], game.EndsFor(new Domino(5, 4)));
        game.Play(1, 0, DominoEnd.Up);
        Assert.Equal(11, game.EndTotal);
        Assert.Equal([new PlacedDomino(5, 4)], game.Up);
        Assert.Equal(1, game.Center);
    }

    [Fact]
    public void ADoubleOnATrainHasToBeCoveredFirst()
    {
        // Two players get twelve tiles each, and 9-9 is the engine
        var game = new MexicanTrainGame(2, 0, Tiles(9, 98, 88, 87, 10, 20, 30, 40, 50, 60, 21, 31, 41, 97, 96, 95, 77, 66, 55, 54, 53, 52, 51, 43, 42));
        Assert.Equal(9, game.Engine);
        Assert.Equal([0, 2], game.TrainsFor(0, new Domino(9, 8)));
        Assert.True(game.Play(0, Index(game, 0, 98), 0));
        Assert.Equal([1, 2], game.TrainsFor(1, new Domino(9, 7)));
        Assert.True(game.Play(1, Index(game, 1, 97), 1));
        Assert.True(game.Play(0, Index(game, 0, 88), 0));
        Assert.Equal(0, game.CurrentSeat);
        Assert.Equal(0, game.OpenDouble);
        Assert.True(game.Play(0, Index(game, 0, 87), 0));
        Assert.Null(game.OpenDouble);
        Assert.Equal(1, game.CurrentSeat);
        Assert.Equal([new Domino(8, 8), new Domino(8, 7)], game.LastTurns[0]!.Played);
    }

    [Fact]
    public void GettingStuckOpensYourTrain()
    {
        var game = new MexicanTrainGame(2, 0, Tiles(9, 10, 20, 30, 40, 50, 60, 70, 80, 21, 31, 41, 51, 98, 97, 96, 95, 94, 93, 92, 91, 90, 88, 77, 66));
        Assert.False(game.CanPlay(0));
        Assert.True(game.Draw(0));
        if (game.CurrentSeat == 0) return; // Drew a nine, which fits
        Assert.True(game.IsOpen(0));
        Assert.Contains(0, game.TrainsFor(1, new Domino(9, 8)));
        Assert.True(game.Play(1, 0, 0));
        Assert.True(game.IsOpen(0)); // Only closes when the player plays on it
    }

    private static int Index(MexicanTrainGame game, int seat, int tile) => game.Hand(seat).ToList().IndexOf(new Domino(tile / 10, tile % 10));

    private static FortyTwoGame Texan() => new(0, Tiles(6,
        66, 65, 64, 63, 62, 61, 55, // Seat 0
        54, 53, 52, 51, 44, 43, 42,
        60, 50, 40, 30, 20, 10, 0,
        41, 33, 32, 31, 22, 21, 11));

    [Fact]
    public void BidsGoUpAndTheDealerCannotPassIfAllOthersDid()
    {
        var game = Texan();
        Assert.False(game.Bid(0, 29));
        Assert.False(game.Bid(0, 43));
        Assert.True(game.Bid(0, 32));
        Assert.False(game.Bid(1, 32));
        Assert.True(game.Bid(1, 0));
        Assert.True(game.Bid(2, 84));
        Assert.True(game.Bid(3, 0));
        Assert.Equal(2, game.Bidder);
        Assert.False(game.NameTrump(0, 6));
        Assert.True(game.NameTrump(2, 0));

        var passed = Texan();
        for (var seat = 0; seat < 3; seat++) Assert.True(passed.Bid(seat, 0));
        Assert.False(passed.Bid(3, 0));
        Assert.True(passed.Bid(3, 30));
    }

    [Fact]
    public void TrumpsWinAndTheHandEndsOnceTheBidIsMade()
    {
        var game = Texan();
        game.Bid(0, 42);
        for (var seat = 1; seat < 4; seat++) game.Bid(seat, 0);
        game.NameTrump(0, 6);
        while (!game.IsHandOver)
        {
            var seat = game.CurrentSeat!.Value;
            var index = game.Hand(seat).ToList().FindIndex(tile => game.MayPlay(seat, tile));
            Assert.True(game.Play(seat, index));
            if (game.Table.Count == 0) Assert.Equal(0, TeamWinner(game));
        }
        Assert.Equal(new FortyTwoHand(1, 0, 42, true, 0, 1), game.LastHand);
        Assert.Equal([1, 0], game.Marks);
        Assert.True(game.NextHand());
        Assert.Equal(1, game.CurrentSeat); // The deal moves on

        static int TeamWinner(FortyTwoGame game) => FortyTwoGame.TeamOf(game.LastTrick!.Winner);
    }

    [Fact]
    public void ATrumpDoesNotFollowItsOtherNumber()
    {
        var game = Texan();
        game.Bid(0, 30);
        for (var seat = 1; seat < 4; seat++) game.Bid(seat, 0);
        game.NameTrump(0, 5);
        Assert.True(game.Play(0, game.Hand(0).ToList().IndexOf(new Domino(6, 4)))); // Leads sixes
        Assert.All(game.Hand(1), tile => Assert.True(game.MayPlay(1, tile))); // Has no six
        game.Play(1, game.Hand(1).ToList().IndexOf(new Domino(4, 4)));
        Assert.False(game.MayPlay(2, new Domino(5, 0)));
        Assert.True(game.MayPlay(2, new Domino(6, 0)));
    }

    [Fact]
    public void EveryTrickAndCountAddsUpTo42() =>
        Assert.Equal(FortyTwoGame.AllPoints, 7 + Domino.NewShuffled(6).Sum(FortyTwoGame.CountOf));

    [Fact]
    public void ComputersMakeSensibleBids()
    {
        var (made, hands) = (0, 0);
        for (var i = 0; i < 30; i++)
        {
            var game = FortyTwoGame.Create(4, i % 4);
            while (!game.IsOver)
            {
                if (!game.IsHandOver)
                {
                    game.PlayComputerTurn();
                    continue;
                }
                hands++;
                if (game.LastHand!.IsMade) made++;
                game.NextHand();
            }
        }
        Assert.InRange((double)made / hands, 0.4, 0.95);
    }

    [Fact]
    public void TwoFriendsArePartnersAt42()
    {
        var room = new RoomManager<FortyTwoGame>().Create(isSolo: false);
        var ann = room.Join("Ann")!;
        room.Join("Ben");
        Assert.True(room.Start(ann, 2));
        Assert.Equal(["Ann", "Computer 1", "Ben", "Computer 2"], room.Seats.Select(seat => seat.Name));
    }
}
