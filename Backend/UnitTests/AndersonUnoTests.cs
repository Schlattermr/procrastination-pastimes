using Engines;
using Managers;
using static Engines.HouseColor;
using static Engines.HouseFace;

namespace UnitTests;

public class AndersonUnoTests
{
    private static HouseCard C(HouseFace face, HouseColor? color = null) => new(face, color);
    private static HouseCard[] Junk(int count) => [.. Enumerable.Repeat(C(One, Green), count)];

    // Hands are filled up with green ones. A red five starts the pile, and the stock is what comes after it.
    private static AndersonUnoGame Start(HouseCard[][] hands, params HouseCard[] stock) =>
        new(hands.Length, 0, [.. hands.SelectMany(hand => hand.Concat(Junk(7 - hand.Length))), C(Five, Red), .. stock, .. Junk(80)]);

    private static AndersonUnoGame Everyone(int players, params HouseCard[] first) =>
        Start([first, .. Enumerable.Range(1, players - 1).Select(_ => Array.Empty<HouseCard>())]);

    [Fact]
    public void TheDeckHasAllCards()
    {
        var deck = HouseCard.NewShuffled();
        Assert.Equal(190, deck.Count);
        Assert.Equal(38, deck.Count(card => card.IsWild));
        Assert.Equal(8, deck.Count(card => card.Face == Ten));
        Assert.All(new[] { Skip, Reverse, DiscardAll, DrawTwo }, face => Assert.Equal(12, deck.Count(card => card.Face == face)));
        Assert.All(new[] { SkipEveryone, DrawFour, WildReverseDrawFour, WildRoulette, WildDiscardAll }, face => Assert.Equal(8, deck.Count(card => card.Face == face)));
        Assert.All(new[] { WildDrawSix, WildReverseDrawEight, WildDrawTen }, face => Assert.Equal(4, deck.Count(card => card.Face == face)));
        Assert.Equal(2, deck.Count(card => card.Face == WildSuddenDeath));
        Assert.Equal([7, 10, 15, 15, 25, 50], new[] { C(Seven, Red), C(Ten, Red), C(DrawFour, Red), C(SkipEveryone, Red), C(WildDrawTen), C(WildSuddenDeath) }.Select(card => card.Points));
    }

    [Fact]
    public void ACardHasToMatchTheColorOrTheFace()
    {
        var game = Start([[C(Five, Blue), C(Three, Blue), C(Three, Red)], []]);
        Assert.False(game.Play(0, new(C(Three, Blue))));
        Assert.False(game.Play(1, new(C(One, Green)))); // Not their turn
        Assert.False(game.Play(0, new(C(Nine, Red)))); // Doesn't have it
        Assert.True(game.Play(0, new(C(Five, Blue))));
        Assert.Equal(1, game.CurrentSeat);
        Assert.Equal(Blue, game.Color);
    }

    [Fact]
    public void DrawCardsAreStackedUntilSomeoneTakesThem()
    {
        var game = Start([[C(DrawFour, Red)], [C(DrawTwo, Blue), C(WildDrawSix)], []]);
        Assert.True(game.Play(0, new(C(DrawFour, Red))));
        Assert.False(game.Play(1, new(C(DrawTwo, Blue)))); // Too low
        Assert.False(game.Play(1, new(C(WildDrawSix)))); // Needs a color
        Assert.True(game.Play(1, new(C(WildDrawSix), Color: Blue)));
        Assert.Equal(10, game.Pending);
        Assert.True(game.Draw(2));
        Assert.Equal(17, game.Hand(2).Count);
        Assert.Equal((0, 0), (game.Pending, game.CurrentSeat));
    }

    [Fact]
    public void TwoIdenticalCardsCountTwice()
    {
        var game = Everyone(3, C(DrawFour, Red), C(DrawFour, Red), C(DrawTwo, Red));
        Assert.False(game.Play(0, new(C(DrawTwo, Red), 2)));
        Assert.True(game.Play(0, new(C(DrawFour, Red), 2)));
        Assert.Equal(8, game.Pending);

        game = Everyone(4, C(Skip, Red), C(Skip, Red));
        Assert.True(game.Play(0, new(C(Skip, Red), 2)));
        Assert.Equal(3, game.CurrentSeat);
    }

    [Fact]
    public void AnyoneWithTheSameCardCanJumpIn()
    {
        var game = Start([[C(Three, Red)], [], [C(Three, Red), C(Three, Blue)], []]);
        game.Play(0, new(C(Three, Red)));
        Assert.False(game.Play(2, new(C(Three, Blue))));
        Assert.True(game.Play(2, new(C(Three, Red))));
        Assert.Equal(3, game.CurrentSeat); // Goes on from whoever jumped in
        Assert.Equal(HouseEventKind.JumpedIn, game.Events[^1].Kind);
    }

    [Fact]
    public void ReversingDrawCardsHitThePlayerBefore()
    {
        var game = Everyone(4, C(WildReverseDrawEight));
        Assert.True(game.Play(0, new(C(WildReverseDrawEight), Color: Green)));
        Assert.Equal((3, 8), (game.CurrentSeat, game.Pending));
        Assert.True(game.Draw(3));
        Assert.Equal(2, game.CurrentSeat);
    }

    [Theory]
    [InlineData(Ten)]
    [InlineData(SkipEveryone)]
    public void SomeCardsGiveAnotherTurn(HouseFace face)
    {
        var game = Everyone(3, C(face, Red));
        Assert.True(game.Play(0, new(C(face, Red))));
        Assert.Equal(0, game.CurrentSeat);
    }

    [Fact]
    public void ReverseOnlyTurnsTheDirectionForTwoPlayers()
    {
        var game = Everyone(2, C(Reverse, Red));
        Assert.True(game.Play(0, new(C(Reverse, Red))));
        Assert.Equal(1, game.CurrentSeat);
        Assert.False(game.IsClockwise);

        game = Everyone(2, C(Skip, Red)); // Unlike this one
        Assert.True(game.Play(0, new(C(Skip, Red))));
        Assert.Equal(0, game.CurrentSeat);
    }

    [Fact]
    public void ReverseWithTwoPlayersLeftChangesWhereAZeroPassesTheHands()
    {
        var game = Start([[C(WildDrawTen), C(WildDrawTen), C(Reverse, Blue)], [], [C(Three, Blue), C(Zero, Blue), C(Nine, Yellow)]]);
        game.Play(0, new(C(WildDrawTen), 2, Blue));
        game.Draw(1); // Out
        Assert.True(game.Play(2, new(C(Three, Blue))));
        Assert.True(game.Play(0, new(C(Reverse, Blue))));
        Assert.Equal(2, game.CurrentSeat);
        Assert.True(game.Play(2, new(C(Zero, Blue))));
        Assert.Contains(C(Nine, Yellow), game.Hand(1)); // The other way round, 0 would have got it
        Assert.True(game.IsOut(0));
    }

    [Fact]
    public void TwoReversesAreAnotherTurn()
    {
        var game = Everyone(4, C(Reverse, Red), C(Reverse, Red));
        Assert.True(game.Play(0, new(C(Reverse, Red), 2)));
        Assert.Equal(0, game.CurrentSeat);
        Assert.True(game.IsClockwise);
    }

    [Theory]
    [InlineData(WildReverseDrawFour, 8)]
    [InlineData(WildReverseDrawEight, 16)]
    public void TwoReversingDrawCardsComeBack(HouseFace face, int cards)
    {
        HouseCard[] hand = [C(face), C(face), C(Three, Blue), C(WildDrawTen)];
        var game = Everyone(4, hand);
        Assert.True(game.Play(0, new(C(face), 2, Blue)));
        Assert.Equal((0, cards), (game.CurrentSeat, game.Pending));
        Assert.False(game.Play(0, new(C(Three, Blue)))); // Only another draw card passes them on
        Assert.True(game.Play(0, new(C(WildDrawTen), Color: Blue)));
        Assert.Equal((1, cards + 10), (game.CurrentSeat, game.Pending));

        game = Everyone(4, hand);
        game.Play(0, new(C(face), 2, Blue));
        Assert.True(game.Draw(0)); // Or they take their own cards
        Assert.Equal(5 + cards, game.Hand(0).Count);
        Assert.Equal((1, 0), (game.CurrentSeat, game.Pending));
    }

    [Fact]
    public void ASixIsAnOrdinaryCard()
    {
        var game = Everyone(3, C(Six, Red));
        game.Play(0, new(C(Six, Red)));
        Assert.Equal(1, game.CurrentSeat);
    }

    [Fact]
    public void OneCardLeftIsAnnounced()
    {
        var game = Everyone(3, [C(DiscardAll, Red), C(Nine, Blue), .. Enumerable.Repeat(C(Two, Red), 5)]);
        Assert.True(game.Play(0, new(C(DiscardAll, Red))));
        Assert.Single(game.Hand(0));
        Assert.Contains(game.Events, e => e is { Kind: HouseEventKind.OneLeft, Seat: 0 });
    }

    [Fact]
    public void WhoeverIsOutCountsAllTheirCards()
    {
        var game = Start([[C(WildDrawTen), C(WildDrawTen)], []]);
        game.Play(0, new(C(WildDrawTen), 2, Blue));
        game.Draw(1); // Out, and the round is over because only one player is left
        Assert.Equal(0, game.RoundWinner);
        Assert.Equal(25, game.Hand(1).Count);
        Assert.Equal(5, game.Hand(0).Count);
        Assert.Equal([0, 25], game.Totals); // Nothing for the winner, although they have cards left
    }

    [Fact]
    public void SevenSwapsHands()
    {
        var game = Everyone(3, C(Seven, Red), C(Nine, Blue));
        Assert.False(game.Play(0, new(C(Seven, Red))));
        Assert.False(game.Play(0, new(C(Seven, Red), Target: 0)));
        Assert.True(game.Play(0, new(C(Seven, Red), Target: 2)));
        Assert.Equal((7, 6), (game.Hand(0).Count, game.Hand(2).Count));
        Assert.Contains(C(Nine, Blue), game.Hand(2));
    }

    [Fact]
    public void ZeroPassesHandsAlsoToThoseWhoAreOut()
    {
        var game = Start([[C(WildDrawTen), C(WildDrawTen)], [], [C(WildDrawTen), C(Zero, Blue), C(Nine, Yellow)]]);
        // Player 1 has to take 20 cards and is out
        Assert.True(game.Play(0, new(C(WildDrawTen), 2, Blue)));
        Assert.True(game.Draw(1));
        Assert.True(game.IsOut(1));
        Assert.Equal(2, game.CurrentSeat);
        Assert.False(game.IsRoundOver);

        Assert.True(game.Play(2, new(C(Zero, Blue)))); // 0 gets the hand of 2, 1 the one of 0, and 2 the big one of 1
        Assert.True(game.IsOut(2));
        Assert.False(game.IsOut(1));
        Assert.Contains(C(Nine, Yellow), game.Hand(0));
        Assert.Equal(5, game.Hand(1).Count);
        Assert.Equal(0, game.CurrentSeat);
        Assert.Equal([HouseEventKind.Back, HouseEventKind.Out], game.Events.TakeLast(2).Select(e => e.Kind));
    }

    [Fact]
    public void DiscardAllTakesTheColorAlong()
    {
        var game = Everyone(3, C(DiscardAll, Red), C(Two, Red), C(Skip, Red));
        game.Play(0, new(C(DiscardAll, Red)));
        Assert.Equal(Junk(4), game.Hand(0));
        Assert.Equal(C(DiscardAll, Red), game.Top);

        game = Everyone(3, C(WildDiscardAll), C(Two, Blue));
        Assert.False(game.Play(0, new(C(WildDiscardAll), Color: Blue)));
        Assert.True(game.Play(0, new(C(WildDiscardAll), Color: Blue, Discard: Green)));
        Assert.Equal([C(Two, Blue)], game.Hand(0));
        Assert.Equal(Blue, game.Color);
    }

    [Fact]
    public void RouletteMakesTheNextPlayerDrawUntilTheColorTurnsUp()
    {
        HouseCard[] stock = [C(Two, Red), C(WildDrawSix), C(Four, Blue), C(Five, Yellow), C(Six, Blue)];
        var game = Start([[C(WildRoulette), C(WildRoulette)], [], []], stock);
        Assert.False(game.Play(0, new(C(WildRoulette)))); // Whoever plays it names the color
        Assert.True(game.Play(0, new(C(WildRoulette), Color: Blue)));
        Assert.Equal(C(Four, Blue), game.Hand(1)[^1]);
        Assert.Equal(10, game.Hand(1).Count);
        Assert.Equal((2, Blue), (game.CurrentSeat, game.Color));

        game = Start([[C(WildRoulette), C(WildRoulette)], [], []], stock);
        Assert.True(game.Play(0, new(C(WildRoulette), 2, Blue))); // Two of them: until it turns up twice
        Assert.Equal(12, game.Hand(1).Count);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    public void RouletteCanKnockSomeoneOut(int players)
    {
        var game = Everyone(players, C(WildRoulette)); // Only green ones in the stock
        Assert.True(game.Play(0, new(C(WildRoulette), Color: Blue)));
        Assert.True(game.IsOut(1));
        Assert.Equal(25, game.Hand(1).Count);
        Assert.Equal(players == 2, game.IsRoundOver);
        Assert.Equal(players == 2 ? null : 2, game.CurrentSeat);
    }

    [Fact]
    public void SuddenDeathFillsEveryHand()
    {
        var game = Everyone(3, C(WildSuddenDeath));
        game.Play(0, new(C(WildSuddenDeath), Color: Yellow));
        Assert.All(Enumerable.Range(0, 3), seat => Assert.Equal(24, game.Hand(seat).Count));
    }

    [Fact]
    public void SuddenDeathGoesInTheOrderOfPlay()
    {
        var game = Start([[C(Reverse, Red), C(One, Red)], [], [], [C(Reverse, Green), C(WildSuddenDeath)]], C(Nine, Yellow));
        game.Play(0, new(C(Reverse, Red))); // Now it goes 0, 3, 2, 1
        Assert.True(game.Play(3, new(C(WildSuddenDeath), Color: Yellow)));
        Assert.Equal([2, 1, 0, 3], game.Events.TakeLast(4).Select(e => e.Seat));
        Assert.Contains(C(Nine, Yellow), game.Hand(2));
    }

    [Fact]
    public void HigherDrawCardsNeedTheColorOrHaveToBeWild()
    {
        var game = Start([[C(DrawTwo, Red)], [C(DrawFour, Blue), C(DrawFour, Red), C(DrawTwo, Yellow), C(WildDrawSix)], [C(DrawFour, Red), C(WildDrawTen)]]);
        game.Play(0, new(C(DrawTwo, Red)));
        Assert.False(game.Fits(C(DrawFour, Blue)));
        Assert.True(game.Fits(C(DrawTwo, Yellow))); // The same card in another color
        Assert.True(game.Fits(C(WildDrawSix)));
        Assert.False(game.Fits(C(Three, Red)));
        Assert.True(game.Play(1, new(C(DrawFour, Red))));
        Assert.Equal(6, game.Pending);
        Assert.False(game.Fits(C(DrawTwo, Red)));
        Assert.True(game.Play(2, new(C(WildDrawTen), Color: Blue)));
        Assert.Equal(16, game.Pending);
    }

    [Fact]
    public void DrawsOneCardIfNothingFits()
    {
        var game = Start([[], []], C(Two, Blue), C(Two, Red));
        Assert.True(game.Draw(0));
        Assert.Equal(8, game.Hand(0).Count);
        Assert.Equal(1, game.CurrentSeat); // It didn't fit, so the turn is over

        Assert.True(game.Draw(1));
        Assert.Equal(1, game.CurrentSeat); // It fits, and can be played right away
        Assert.False(game.Draw(1));
        Assert.True(game.Play(1, new(C(Two, Red))));
    }

    [Fact]
    public void WhatIsLeftCountsAgainstYou()
    {
        var game = Start([[.. Enumerable.Repeat(C(Two, Red), 6), C(Two, Red)], [C(WildDrawTen), C(Skip, Blue), C(Nine, Yellow)]]);
        while (!game.IsRoundOver)
        {
            if (game.CurrentSeat == 0) game.Play(0, new(C(Two, Red), game.Hand(0).Count > 1 ? 2 : 1));
            else game.Play(0, new(C(Two, Red))); // Jumps in on themselves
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
            var game = AndersonUnoGame.Create(players, 0);
            for (var step = 0; !game.IsOver; step++)
            {
                Assert.InRange(step, 0, 50000);
                if (step % 50 == 0) game = Snapshot.Load<AndersonUnoGame>(Snapshot.Save(game))!;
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
        var room = new RoomManager<AndersonUnoGame>().Create(isSolo: true);
        var seat = room.Join("Ann")!;
        room.Start(seat, 3);
        while (room.Game!.CurrentSeat == 0 && !room.Game.IsWaiting) { }
        var moves = room.Game.Events.Count;
        for (var i = 0; i < 20; i++) room.Touch(seat);
        Assert.Equal(moves, room.Game.Events.Count);
    }
}
