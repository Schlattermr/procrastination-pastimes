using System;
using System.Collections.Generic;
using Xunit;
using Engines;

namespace UnitTests
{
    public class DeckTests
    {
        [Fact]
        public void CreateDeck_Solitaire_ShouldReturn52CardsWithoutJokers()
        {
            // Arrange
            var expectedCardCount = 52; // 52 cards + 0 jokers
            var expectedJokerCount = 0;

            // Act
            var result = new Deck();
            var cards = result.CreateDeck(GameType.Solitaire);
            result.cards = cards;
            var actualJokerCount = result.cards.Count(card => card.CardNumber == Number.Joker);

            // Assert
            Assert.Equal(expectedCardCount, result.cards.Count);
            Assert.Equal(expectedJokerCount, actualJokerCount);
            Assert.All(result.cards, card => Assert.False(card.FacingUp));
            Assert.All(result.cards, card => Assert.Equal(GameType.Solitaire, card.Game));
        }

        [Fact]
        public void CreateDeck_Standoff_ShouldReturn54CardsIncludingJokers()
        {
            // Arrange
            const int expectedCardCount = 54; // 52 cards + 2 jokers
            const int expectedJokerCount = 2;

            // Act
            var result = new Deck();
            var cards = result.CreateDeck(GameType.Standoff);
            result.cards = cards;
            var actualJokerCount = result.cards.Count(card => card.CardNumber == Number.Joker);

            // Assert
            Assert.Equal(expectedCardCount, result.cards.Count);
            Assert.Equal(expectedJokerCount, actualJokerCount);
            Assert.All(result.cards, card => Assert.False(card.FacingUp));
            Assert.All(result.cards, card => Assert.Equal(GameType.Standoff, card.Game));
        }

        [Fact]
        public void CreateDeck_InvalidGameType_ShouldReturnEmptyList()
        {
            // Act
            var result = new Deck();
            var cards = result.CreateDeck((GameType)3); // An invalid game type
            result.cards = cards;
            var result2 = new Deck();
            var cards2 = result.CreateDeck((GameType)(-1)); // An invalid game type
            result2.cards = cards2;

            // Assert
            Assert.Empty(result.cards);
            Assert.Empty(result2.cards);
        }

        [Fact]
        public void ShuffleChangesTheOrder()
        {
            var deck = new Deck();
            var ordered = deck.CreateDeck(GameType.Solitaire).ToList();

            var shuffled = deck.Shuffle(ordered.ToList());

            Assert.NotEqual(ordered, shuffled); // The chance of the same order is 1 in 52!
        }

        [Fact]
        public void EmptyDeckReturnsEmpty()
        {
            // Arrange
            var userCards = new List<Card>();

            // Act
            var result = new Deck();
            result.cards = userCards;

            var exception = Assert.Throws<InvalidOperationException>(() => result.Shuffle(userCards));

            // Assert
            Assert.Equal("No Cards in Deck", exception.Message);
        }

        [Fact]
        public void SolitaireCardsStillExistAfterShuffle()
        {
            // Arrange
            var baseDeck = new Deck();
            baseDeck.cards = baseDeck.CreateDeck(GameType.Solitaire);

            // Act
            var result = new Deck();
            result.cards = result.Shuffle(result.CreateDeck(GameType.Solitaire));

            // Assert
            Assert.Equivalent(baseDeck, result);
        }

        [Fact]
        public void StandoffCardsStillExistAfterShuffle()
        {
            // Arrange
            var baseDeck = new Deck();
            baseDeck.cards = baseDeck.CreateDeck(GameType.Standoff);

            // Act
            var result = new Deck();
            result.cards = result.Shuffle(result.CreateDeck(GameType.Standoff));

            // Assert
            Assert.Equivalent(baseDeck, result);
        }
    }
}
