namespace Engines;

public class Deck
{
    public List<Card> cards = new List<Card>();

    public static List<Card> NewShuffled(GameType game)
    {
        var deck = new Deck();
        return deck.Shuffle(deck.CreateDeck(game));
    }

    public List<Card> CreateDeck(GameType game)
{
    // Error handling for invalid GameType
    if (game != GameType.Standoff && game != GameType.Solitaire)
    {
            return [];
    }

    // Reset deck
    this.cards = new List<Card>();

    // Array of suit names
    var suits = new[] { Suit.Hearts, Suit.Diamonds, Suit.Clubs, Suit.Spades };

    for (var suitIndex = 0; suitIndex < suits.Length; suitIndex++)
    {
        for (var numberIndex = 1; numberIndex <= 13; numberIndex++)
        {
            // Create a card for each number and suit
            cards.Add(new Card
            {
                CardNumber = (Number)numberIndex,
                CardSuit = suits[suitIndex], // Assign suit
                FacingUp = false,
                Game = game
            });
        }
    }

    // Add two jokers for Standoff
    if (game == GameType.Standoff)
    {
        cards.Add(new Card { CardNumber = (Number)14, CardSuit = Suit.Joker, FacingUp = false, Game = game });
        cards.Add(new Card { CardNumber = (Number)14, CardSuit = Suit.Joker, FacingUp = false, Game = game });
    }
    

    return cards;
}

    public List<Card> Shuffle(List<Card> deck)
    {
        if(deck.Count == 0)
        {
            throw new InvalidOperationException("No Cards in Deck");
        }

        for(int i = deck.Count - 1; i > 0; --i)
        {
            int randomPosition = System.Security.Cryptography.RandomNumberGenerator.GetInt32(i + 1);

            // Swaps cards to a random position
            (deck[i], deck[randomPosition]) = (deck[randomPosition], deck[i]);
        }

        return deck;
    }
}
