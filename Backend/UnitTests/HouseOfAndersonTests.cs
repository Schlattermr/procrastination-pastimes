using Engines;
using Managers;
using static Engines.HouseColor;
using static Engines.HouseFace;

namespace UnitTests;

public class HouseOfAndersonTests
{
    private static HouseCard C(HouseFace face, HouseColor? color = null) => new(face, color);
    private static HouseCard[] Junk(int count) => [.. Enumerable.Repeat(C(One, Teal), count)];

    // Hands are filled up with teal ones. A pink five starts the pile, and the stock is what comes after it.
    private static HouseOfAndersonGame Start(HouseCard[][] hands, params HouseCard[] stock) =>
        new(hands.Length, 0, [.. hands.SelectMany(hand => hand.Concat(Junk(7 - hand.Length))), C(Five, Pink), .. stock, .. Junk(80)]);

    private static HouseOfAndersonGame Everyone(int players, params HouseCard[] first) =>
        Start([first, .. Enumerable.Range(1, players - 1).Select(_ => Array.Empty<HouseCard>())]);

    [Fact]
    public void TheDeckHasAllCards()
    {
        var deck = HouseCard.NewShuffled();
        Assert.Equal(190, deck.Count);
        Assert.Equal(38, deck.Count(card => card.IsWild));
        Assert.Equal(8, deck.Count(card => card.Face == Ten));
        Assert.All(new[] { Detour, UTurn, CleanSweep, DrawThree }, face => Assert.Equal(12, deck.Count(card => card.Face == face)));
        Assert.All(new[] { Encore, DrawFive, BoomerangFive, ColorHunt, WildSweep }, face => Assert.Equal(8, deck.Count(card => card.Face == face)));
        Assert.All(new[] { WildDrawSeven, BoomerangNine, WildDrawEleven }, face => Assert.Equal(4, deck.Count(card => card.Face == face)));
        Assert.Equal(2, deck.Count(card => card.Face == PackedHouse));
        Assert.Equal([7, 10, 15, 15, 25, 50], new[] { C(Seven, Pink), C(Ten, Pink), C(DrawFive, Pink), C(Encore, Pink), C(WildDrawEleven), C(PackedHouse) }.Select(card => card.Points));
    }

    [Fact]
    public void ACardHasToMatchTheColorOrTheFace()
    {
        var game = Start([[C(Five, Purple), C(Three, Purple), C(Three, Pink)], []]);
        Assert.False(game.Play(0, new(C(Three, Purple))));
        Assert.False(game.Play(1, new(C(One, Teal)))); // Not their turn
        Assert.False(game.Play(0, new(C(Nine, Pink)))); // Doesn't have it
        Assert.True(game.Play(0, new(C(Five, Purple))));
        Assert.Equal(1, game.CurrentSeat);
        Assert.Equal(Purple, game.Color);
    }

    [Fact]
    public void DrawCardsAreStackedUntilSomeoneTakesThem()
    {
        var game = Start([[C(DrawFive, Pink)], [C(DrawThree, Purple), C(WildDrawSeven)], []]);
        Assert.True(game.Play(0, new(C(DrawFive, Pink))));
        Assert.False(game.Play(1, new(C(DrawThree, Purple)))); // Too low
        Assert.False(game.Play(1, new(C(WildDrawSeven)))); // Needs a color
        Assert.True(game.Play(1, new(C(WildDrawSeven), Color: Purple)));
        Assert.Equal(12, game.Pending);
        Assert.True(game.Draw(2));
        Assert.Equal(19, game.Hand(2).Count);
        Assert.Equal((0, 0), (game.Pending, game.CurrentSeat));
    }

    [Fact]
    public void TwoIdenticalCardsCountTwice()
    {
        var game = Everyone(3, C(DrawFive, Pink), C(DrawFive, Pink), C(DrawThree, Pink));
        Assert.False(game.Play(0, new(C(DrawThree, Pink), 2)));
        Assert.True(game.Play(0, new(C(DrawFive, Pink), 2)));
        Assert.Equal(10, game.Pending);

        game = Everyone(4, C(Detour, Pink), C(Detour, Pink));
        Assert.True(game.Play(0, new(C(Detour, Pink), 2)));
        Assert.Equal(3, game.CurrentSeat);
    }

    [Fact]
    public void AnyoneWithTheSameCardCanJumpIn()
    {
        var game = Start([[C(Three, Pink)], [], [C(Three, Pink), C(Three, Purple)], []]);
        game.Play(0, new(C(Three, Pink)));
        Assert.False(game.Play(2, new(C(Three, Purple))));
        Assert.True(game.Play(2, new(C(Three, Pink))));
        Assert.Equal(3, game.CurrentSeat); // Goes on from whoever jumped in
        Assert.Equal(HouseEventKind.JumpedIn, game.Events[^1].Kind);
    }

    [Fact]
    public void ReversingDrawCardsHitThePlayerBefore()
    {
        var game = Everyone(4, C(BoomerangNine));
        Assert.True(game.Play(0, new(C(BoomerangNine), Color: Teal)));
        Assert.Equal((3, 9), (game.CurrentSeat, game.Pending));
        Assert.True(game.Draw(3));
        Assert.Equal(2, game.CurrentSeat);
    }

    [Theory]
    [InlineData(Ten)]
    [InlineData(Encore)]
    public void SomeCardsGiveAnotherTurn(HouseFace face)
    {
        var game = Everyone(3, C(face, Pink));
        Assert.True(game.Play(0, new(C(face, Pink))));
        Assert.Equal(0, game.CurrentSeat);
    }

    [Fact]
    public void UTurnOnlyTurnsTheDirectionForTwoPlayers()
    {
        var game = Everyone(2, C(UTurn, Pink));
        Assert.True(game.Play(0, new(C(UTurn, Pink))));
        Assert.Equal(1, game.CurrentSeat);
        Assert.False(game.IsClockwise);

        game = Everyone(2, C(Detour, Pink)); // Unlike this one
        Assert.True(game.Play(0, new(C(Detour, Pink))));
        Assert.Equal(0, game.CurrentSeat);
    }

    [Fact]
    public void UTurnWithTwoPlayersLeftChangesWhereAZeroPassesTheHands()
    {
        var game = Start([[C(WildDrawEleven), C(WildDrawEleven), C(UTurn, Purple)], [], [C(Three, Purple), C(Zero, Purple), C(Nine, Orange)]]);
        game.Play(0, new(C(WildDrawEleven), 2, Purple));
        game.Draw(1); // Out
        Assert.True(game.Play(2, new(C(Three, Purple))));
        Assert.True(game.Play(0, new(C(UTurn, Purple))));
        Assert.Equal(2, game.CurrentSeat);
        Assert.True(game.Play(2, new(C(Zero, Purple))));
        Assert.Contains(C(Nine, Orange), game.Hand(1)); // The other way round, 0 would have got it
        Assert.True(game.IsOut(0));
    }

    [Fact]
    public void TwoUTurnsAreAnotherTurn()
    {
        var game = Everyone(4, C(UTurn, Pink), C(UTurn, Pink));
        Assert.True(game.Play(0, new(C(UTurn, Pink), 2)));
        Assert.Equal(0, game.CurrentSeat);
        Assert.True(game.IsClockwise);
    }

    [Theory]
    [InlineData(BoomerangFive, 10)]
    [InlineData(BoomerangNine, 18)]
    public void TwoReversingDrawCardsComeBack(HouseFace face, int cards)
    {
        HouseCard[] hand = [C(face), C(face), C(Three, Purple), C(WildDrawEleven)];
        var game = Everyone(4, hand);
        Assert.True(game.Play(0, new(C(face), 2, Purple)));
        Assert.Equal((0, cards), (game.CurrentSeat, game.Pending));
        Assert.False(game.Play(0, new(C(Three, Purple)))); // Only another draw card passes them on
        Assert.True(game.Play(0, new(C(WildDrawEleven), Color: Purple)));
        Assert.Equal((1, cards + 11), (game.CurrentSeat, game.Pending));

        game = Everyone(4, hand);
        game.Play(0, new(C(face), 2, Purple));
        Assert.True(game.Draw(0)); // Or they take their own cards
        Assert.Equal(5 + cards, game.Hand(0).Count);
        Assert.Equal((1, 0), (game.CurrentSeat, game.Pending));
    }

    [Fact]
    public void ASixIsAnOrdinaryCard()
    {
        var game = Everyone(3, C(Six, Pink));
        game.Play(0, new(C(Six, Pink)));
        Assert.Equal(1, game.CurrentSeat);
    }

    [Fact]
    public void OneCardLeftIsAnnounced()
    {
        var game = Everyone(3, [C(CleanSweep, Pink), C(Nine, Purple), .. Enumerable.Repeat(C(Two, Pink), 5)]);
        Assert.True(game.Play(0, new(C(CleanSweep, Pink))));
        Assert.Single(game.Hand(0));
        Assert.Contains(game.Events, e => e is { Kind: HouseEventKind.OneLeft, Seat: 0 });
    }

    [Fact]
    public void WhoeverIsOutCountsAllTheirCards()
    {
        var game = Start([[C(WildDrawEleven), C(WildDrawEleven)], []]);
        game.Play(0, new(C(WildDrawEleven), 2, Purple));
        game.Draw(1); // Out, and the round is over because only one player is left
        Assert.Equal(0, game.RoundWinner);
        Assert.Equal(26, game.Hand(1).Count);
        Assert.Equal(5, game.Hand(0).Count);
        Assert.Equal([0, 26], game.Totals); // Nothing for the winner, although they have cards left
    }

    [Fact]
    public void SevenSwapsHands()
    {
        var game = Everyone(3, C(Seven, Pink), C(Nine, Purple));
        Assert.False(game.Play(0, new(C(Seven, Pink))));
        Assert.False(game.Play(0, new(C(Seven, Pink), Target: 0)));
        Assert.True(game.Play(0, new(C(Seven, Pink), Target: 2)));
        Assert.Equal((7, 6), (game.Hand(0).Count, game.Hand(2).Count));
        Assert.Contains(C(Nine, Purple), game.Hand(2));
    }

    [Fact]
    public void ZeroPassesHandsAlsoToThoseWhoAreOut()
    {
        var game = Start([[C(WildDrawEleven), C(WildDrawEleven)], [], [C(WildDrawEleven), C(Zero, Purple), C(Nine, Orange)]]);
        // Player 1 has to take 22 cards and is out
        Assert.True(game.Play(0, new(C(WildDrawEleven), 2, Purple)));
        Assert.True(game.Draw(1));
        Assert.True(game.IsOut(1));
        Assert.Equal(2, game.CurrentSeat);
        Assert.False(game.IsRoundOver);

        Assert.True(game.Play(2, new(C(Zero, Purple)))); // 0 gets the hand of 2, 1 the one of 0, and 2 the big one of 1
        Assert.True(game.IsOut(2));
        Assert.False(game.IsOut(1));
        Assert.Contains(C(Nine, Orange), game.Hand(0));
        Assert.Equal(5, game.Hand(1).Count);
        Assert.Equal(0, game.CurrentSeat);
        Assert.Equal([HouseEventKind.Back, HouseEventKind.Out], game.Events.TakeLast(2).Select(e => e.Kind));
    }

    [Fact]
    public void CleanSweepTakesTheColorAlong()
    {
        var game = Everyone(3, C(CleanSweep, Pink), C(Two, Pink), C(Detour, Pink));
        game.Play(0, new(C(CleanSweep, Pink)));
        Assert.Equal(Junk(4), game.Hand(0));
        Assert.Equal(C(CleanSweep, Pink), game.Top);

        game = Everyone(3, C(WildSweep), C(Two, Purple));
        Assert.False(game.Play(0, new(C(WildSweep), Color: Purple)));
        Assert.True(game.Play(0, new(C(WildSweep), Color: Purple, Discard: Teal)));
        Assert.Equal([C(Two, Purple)], game.Hand(0));
        Assert.Equal(Purple, game.Color);
    }

    [Fact]
    public void ColorHuntMakesTheNextPlayerDrawUntilTheColorTurnsUp()
    {
        HouseCard[] stock = [C(Two, Pink), C(WildDrawSeven), C(Four, Purple), C(Five, Orange), C(Six, Purple)];
        var game = Start([[C(ColorHunt), C(ColorHunt)], [], []], stock);
        Assert.False(game.Play(0, new(C(ColorHunt)))); // Whoever plays it names the color
        Assert.True(game.Play(0, new(C(ColorHunt), Color: Purple)));
        Assert.Equal(C(Four, Purple), game.Hand(1)[^1]);
        Assert.Equal(10, game.Hand(1).Count);
        Assert.Equal((2, Purple), (game.CurrentSeat, game.Color));

        game = Start([[C(ColorHunt), C(ColorHunt)], [], []], stock);
        Assert.True(game.Play(0, new(C(ColorHunt), 2, Purple))); // Two of them: until it turns up twice
        Assert.Equal(12, game.Hand(1).Count);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    public void ColorHuntCanKnockSomeoneOut(int players)
    {
        var game = Everyone(players, C(ColorHunt)); // Only teal ones in the stock
        Assert.True(game.Play(0, new(C(ColorHunt), Color: Purple)));
        Assert.True(game.IsOut(1));
        Assert.Equal(26, game.Hand(1).Count);
        Assert.Equal(players == 2, game.IsRoundOver);
        Assert.Equal(players == 2 ? null : 2, game.CurrentSeat);
    }

    [Fact]
    public void PackedHouseFillsEveryHand()
    {
        var game = Everyone(3, C(PackedHouse));
        game.Play(0, new(C(PackedHouse), Color: Orange));
        Assert.All(Enumerable.Range(0, 3), seat => Assert.Equal(25, game.Hand(seat).Count));
    }

    [Fact]
    public void PackedHouseGoesInTheOrderOfPlay()
    {
        var game = Start([[C(UTurn, Pink), C(One, Pink)], [], [], [C(UTurn, Teal), C(PackedHouse)]], C(Nine, Orange));
        game.Play(0, new(C(UTurn, Pink))); // Now it goes 0, 3, 2, 1
        Assert.True(game.Play(3, new(C(PackedHouse), Color: Orange)));
        Assert.Equal([2, 1, 0, 3], game.Events.TakeLast(4).Select(e => e.Seat));
        Assert.Contains(C(Nine, Orange), game.Hand(2));
    }

    [Fact]
    public void HigherDrawCardsNeedTheColorOrHaveToBeWild()
    {
        var game = Start([[C(DrawThree, Pink)], [C(DrawFive, Purple), C(DrawFive, Pink), C(DrawThree, Orange), C(WildDrawSeven)], [C(DrawFive, Pink), C(WildDrawEleven)]]);
        game.Play(0, new(C(DrawThree, Pink)));
        Assert.False(game.Fits(C(DrawFive, Purple)));
        Assert.True(game.Fits(C(DrawThree, Orange))); // The same card in another color
        Assert.True(game.Fits(C(WildDrawSeven)));
        Assert.False(game.Fits(C(Three, Pink)));
        Assert.True(game.Play(1, new(C(DrawFive, Pink))));
        Assert.Equal(8, game.Pending);
        Assert.False(game.Fits(C(DrawThree, Pink)));
        Assert.True(game.Play(2, new(C(WildDrawEleven), Color: Purple)));
        Assert.Equal(19, game.Pending);
    }

    [Fact]
    public void DrawsOneCardIfNothingFits()
    {
        var game = Start([[], []], C(Two, Purple), C(Two, Pink));
        Assert.True(game.Draw(0));
        Assert.Equal(8, game.Hand(0).Count);
        Assert.Equal(1, game.CurrentSeat); // It didn't fit, so the turn is over

        Assert.True(game.Draw(1));
        Assert.Equal(1, game.CurrentSeat); // It fits, and can be played right away
        Assert.False(game.Draw(1));
        Assert.True(game.Play(1, new(C(Two, Pink))));
    }

    [Fact]
    public void WhatIsLeftCountsAgainstYou()
    {
        var game = Start([[.. Enumerable.Repeat(C(Two, Pink), 6), C(Two, Pink)], [C(WildDrawEleven), C(Detour, Purple), C(Nine, Orange)]]);
        while (!game.IsRoundOver)
        {
            if (game.CurrentSeat == 0) game.Play(0, new(C(Two, Pink), game.Hand(0).Count > 1 ? 2 : 1));
            else game.Play(0, new(C(Two, Pink))); // Jumps in on themselves
        }
        Assert.Equal(0, game.RoundWinner);
        Assert.Equal([0, 25 + 15 + 9 + 4], game.Totals);
        Assert.Null(game.CurrentSeat);
        Assert.True(game.NextRound());
        Assert.Equal((2, 1), (game.RoundNumber, game.CurrentSeat));
    }

    [Fact]
    public void ComputersPlayWholeGamesWithoutLosingCards()
    {
        for (var i = 0; i < 40; i++)
        {
            var players = 2 + i % 5;
            var game = HouseOfAndersonGame.Create(players, 0);
            for (var step = 0; !game.IsOver; step++)
            {
                Assert.InRange(step, 0, 50000);
                if (step % 50 == 0) game = Snapshot.Load<HouseOfAndersonGame>(Snapshot.Save(game))!;
                if (game.IsRoundOver)
                {
                    game.NextRound();
                    continue;
                }
                game.Tick(_ => true);
                game.PassTime(TimeSpan.FromSeconds(1.45)); // Long enough to jump in, but not always for a turn
                game.Tick(_ => true);
                if (!game.IsWaiting) game.PlayComputerTurn();
                Assert.True(game.CurrentSeat is not { } turn || !game.IsOut(turn));
            }
            Assert.NotEmpty(game.Losers);
            Assert.DoesNotContain(game.Losers[0], game.Winners);
        }
    }

    [Fact]
    public void TheComputerLeavesPeopleTimeToAct()
    {
        var room = new RoomManager<HouseOfAndersonGame>().Create(isSolo: true);
        var seat = room.Join("Ann")!;
        room.Start(seat, 3);
        while (room.Game!.CurrentSeat == 0 && !room.Game.IsWaiting) { }
        var moves = room.Game.Events.Count;
        for (var i = 0; i < 20; i++) room.Touch(seat);
        Assert.Equal(moves, room.Game.Events.Count);
    }
}
