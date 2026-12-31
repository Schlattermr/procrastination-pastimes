using Engines;

namespace UnitTests;

public class SolitaireGameTests
{
    // A game whose piles the test sets up itself
    private static SolitaireGame EmptyGame()
    {
        var game = new SolitaireGame();
        foreach (Pile pile in (Pile[])[.. game.Tableaus, .. game.Foundations, game.Stock, game.Discard])
        {
            pile.cards = [];
        }
        return game;
    }

    private static Card Card(Number number, Suit suit, bool facingUp = true) =>
        new() { CardNumber = number, CardSuit = suit, FacingUp = facingUp, Game = GameType.Solitaire };

    private static int TotalCards(SolitaireGame game) =>
        game.Tableaus.Sum(p => p.Count()) + game.Foundations.Sum(p => p.Count()) + game.Stock.Count() + game.Discard.Count();

    [Fact]
    public void NewGameIsDealtCorrectly()
    {
        var game = new SolitaireGame();

        Assert.Equal([1, 2, 3, 4, 5, 6, 7], game.Tableaus.Select(p => p.Count()));
        Assert.All(game.Tableaus, p => Assert.Single(p.cards, c => c.FacingUp));
        Assert.Equal(24, game.Stock.Count());
        Assert.Equal(52, TotalCards(game));
    }

    [Fact]
    public void MoveFlipsTheUncoveredCardAndUndoRestoresIt()
    {
        var game = EmptyGame();
        game.Tableaus[0].cards = [Card(Number.Four, Suit.Clubs, false), Card(Number.Queen, Suit.Hearts)];
        game.Tableaus[1].cards = [Card(Number.King, Suit.Spades)];

        Assert.True(game.Move("tableau0", 1, "tableau1"));
        Assert.True(game.Tableaus[0].LastCard()!.FacingUp);

        Assert.True(game.Undo());
        Assert.Equal([2, 1], game.Tableaus.Take(2).Select(p => p.Count()));
        Assert.False(game.Tableaus[0].cards[0].FacingUp);
    }

    [Fact]
    public void HigherCardCannotGoOnLowerCard()
    {
        var game = EmptyGame();
        game.Tableaus[0].cards = [Card(Number.Six, Suit.Hearts)];
        game.Tableaus[1].cards = [Card(Number.Five, Suit.Spades)];

        Assert.False(game.Move("tableau0", 0, "tableau1"));
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void BuriedAceCannotGoToFoundation()
    {
        var game = EmptyGame();
        game.Tableaus[0].cards = [Card(Number.Ace, Suit.Hearts), Card(Number.Five, Suit.Spades)];

        Assert.False(game.Move("tableau0", 0, null));
    }

    [Theory]
    [InlineData("tableau9", 0, "tableau0")]
    [InlineData("nonsense", 0, "tableau0")]
    [InlineData("tableau0", 50, "tableau1")]
    [InlineData("tableau0", -1, "tableau1")]
    [InlineData("tableau0", 0, "discard")]
    [InlineData("tableau0", 0, "tableau0")]
    [InlineData("tableau6", 0, "tableau0")] // face down
    public void InvalidMovesAreRejected(string from, int index, string to)
    {
        var game = new SolitaireGame();

        Assert.False(game.Move(from, index, to));
        Assert.Equal(52, TotalCards(game));
    }

    [Fact]
    public void DrawingThroughTheStockRecyclesIt()
    {
        var game = new SolitaireGame();
        var firstCard = game.Stock.TopCard();

        for (var i = 0; i < 25; i++)
        {
            Assert.True(game.Draw());
        }

        Assert.Equal(24, game.Stock.Count());
        Assert.Same(firstCard, game.Stock.TopCard());
        Assert.False(firstCard!.FacingUp);
    }

    [Fact]
    public void AutoFinishWinsTheGame()
    {
        var game = EmptyGame();
        for (var suit = 0; suit < 4; suit++)
        {
            for (var number = 13; number >= 1; number--)
            {
                game.Tableaus[suit].cards.Add(Card((Number)number, (Suit)suit));
            }
        }

        Assert.True(game.CanAutoFinish);
        Assert.True(game.AutoFinish());
        Assert.True(game.WinSolitaire());
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void FinishedGameCannotBePlayedOnToWinAgain()
    {
        var game = new SolitaireGame();
        var cards = new Deck().CreateDeck(GameType.Solitaire);
        cards.ForEach(card => card.FacingUp = true);
        foreach (var pile in game.Tableaus) pile.cards.Clear();
        game.Stock.cards.Clear();
        for (var suit = 0; suit < 4; suit++)
        {
            game.Foundations[suit].cards = cards.Where(card => card.CardSuit == (Suit)suit).ToList();
        }
        Assert.True(game.WinSolitaire());

        Assert.False(game.Move("foundation0", 12, "tableau0"));
        Assert.True(game.WinSolitaire());
    }

    [Fact]
    public void UndoHistoryIsLimited()
    {
        var game = new SolitaireGame();
        for (var i = 0; i < 3000; i++) Assert.True(game.Draw());

        var undone = 0;
        while (game.Undo()) undone++;
        Assert.Equal(SolitaireGame.MaxUndo, undone);
    }
}
