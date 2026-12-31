using System;
using System.Collections.Generic;
using Xunit;
using Engines;

namespace UnitTests
{
    public class PileTests
    {
        [Fact]
        public void DrawTopCardWhenIndexIsNotZero()
        {
            // Arrange
            var card1 = new Card
            {
                CardNumber = Number.Ten, CardSuit = Suit.Spades, FacingUp = true, Game = GameType.Solitaire
            };
            var card2 = new Card
            {
                CardNumber = Number.Nine, CardSuit = Suit.Hearts, FacingUp = true, Game = GameType.Solitaire
            };
            var card3 = new Card
            {
                CardNumber = Number.Eight, CardSuit = Suit.Spades, FacingUp = true, Game = GameType.Solitaire
            };
            List<Card> cards =
            [
                card1,
                card2,
                card3
            ];

            var tableauPile = new TableauPile()
            {
                cards = cards
            };

            // Act
            tableauPile.cards.RemoveAt(0);

            // Assert
            Assert.Equal(tableauPile.TopCard(), card2);
        }

        [Fact]
        public void FoundationPileIsComplete()
        {
            // Arrange
            List<Card> cards = [];
            for (int i = 0; i < 13; i++)
            {
                cards.Add(new Card
                {
                    CardNumber = (Number)i, CardSuit = Suit.Clubs, FacingUp = false, Game = GameType.Solitaire
                });
            }

            // Act
            var foundationPile = new FoundationPile
            {
                cards = cards,
                acceptedSuit = Suit.Clubs
            };

            // Assert
            Assert.True(foundationPile.IsComplete());
        }

        [Fact]
        public void TableauPileIsEmpty()
        {
            // Arrange
            List<Card> cards = [];

            // Act
            var tableauPile = new TableauPile()
            {
                cards = cards
            };

            // Assert
            Assert.True(tableauPile.IsEmpty());
        }

    }
}
