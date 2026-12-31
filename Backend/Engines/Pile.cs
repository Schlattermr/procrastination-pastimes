using System;
using System.Collections.Generic;

namespace Engines;

public class Pile() : IPile
{
    public List<Card> cards = new List<Card>();

    public int Count()
    {
        return cards.Count;
    }

    public Card? TopCard()
    {
        return cards.FirstOrDefault(); // null if the pile is empty
    }

    public Card? LastCard()
    {
        return cards.LastOrDefault(); // null if the pile is empty
    }

    public bool IsEmpty()
    {
        return cards.Count == 0;
    }

    public int IndexCard(Card card)
    {
        return cards.IndexOf(card); // returns -1 if not found
    }
}
