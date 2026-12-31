namespace Engines;

/// <summary>
/// One game of Klondike solitaire (draw one). Adds turn handling, undo and named piles to the rules.
/// Piles are named "tableau0" to "tableau6", "foundation0" to "foundation3" (indexed by suit) and "discard".
/// </summary>
public class SolitaireGame : SolitaireRules
{
    /// <summary>More than any real game needs, but stops a script from filling the server's memory</summary>
    public const int MaxUndo = 1000;

    private readonly LinkedList<List<(Card Card, bool FacingUp)>[]> history = new();

    public IReadOnlyList<TableauPile> Tableaus { get; }
    public IReadOnlyList<FoundationPile> Foundations { get; }
    public int Moves { get; private set; }

    /// <summary>The day this was the daily deal, or null for an ordinary game</summary>
    public DateOnly? Daily { get; }
    public bool CanUndo => history.Count > 0 && !WinSolitaire();

    // Once every card is face up and the stock is used, the rest is just clicking
    public bool CanAutoFinish => !WinSolitaire() && Stock.IsEmpty() && Discard.IsEmpty()
        && Tableaus.All(pile => pile.cards.All(card => card.FacingUp));

    private IEnumerable<Pile> AllPiles => [.. Tableaus, .. Foundations, Stock, Discard];

    public SolitaireGame() : this(Deck.NewShuffled(GameType.Solitaire)) { }

    public SolitaireGame(List<Card> cards, DateOnly? daily = null)
    {
        Daily = daily;
        Tableaus = [Tableau1, Tableau2, Tableau3, Tableau4, Tableau5, Tableau6, Tableau7];
        Foundations = [FoundationClubs, FoundationDiamonds, FoundationHearts, FoundationSpades];
        CreateBoard(cards);
    }

    /// <summary>Turns over the next stock card, or recycles the discard when the stock is empty</summary>
    public bool Draw()
    {
        if (WinSolitaire() || (Stock.IsEmpty() && Discard.IsEmpty()))
        {
            return false;
        }

        SaveForUndo();
        DrawFromStockpile();
        Moves++;
        return true;
    }

    /// <summary>
    /// Moves a card, and any cards on top of it, to another pile. Without a target, sends it to its foundation.
    /// </summary>
    /// <returns>Whether the move was legal</returns>
    public bool Move(string from, int cardIndex, string? to)
    {
        var source = FindPile(from);
        if (WinSolitaire() || source == null || cardIndex < 0 || cardIndex >= source.Count())
        {
            return false;
        }

        var card = source.cards[cardIndex];
        var target = to == null ? Foundations[(int)card.CardSuit!] : FindPile(to);
        if (target == null || target == source || target == Discard)
        {
            return false;
        }

        SaveForUndo();
        var countBefore = source.Count();
        if (target is FoundationPile foundation)
        {
            MoveToFoundation(card, source, foundation);
        }
        else
        {
            MoveToTableau(card, source, (TableauPile)target);
        }

        if (source.Count() == countBefore) // The rules rejected the move
        {
            history.RemoveLast();
            return false;
        }

        if (source is TableauPile && source.LastCard() is { } uncovered)
        {
            uncovered.FacingUp = true;
        }

        Moves++;
        return true;
    }

    public bool Undo()
    {
        if (!CanUndo)
        {
            return false;
        }

        var previous = history.Last!.Value;
        history.RemoveLast();
        foreach (var (pile, saved) in AllPiles.Zip(previous))
        {
            pile.cards = saved.Select(entry => entry.Card).ToList();
            saved.ForEach(entry => entry.Card.FacingUp = entry.FacingUp);
        }

        Moves++;
        return true;
    }

    public bool AutoFinish()
    {
        if (!CanAutoFinish)
        {
            return false;
        }

        while (!WinSolitaire())
        {
            for (var i = 0; i < Tableaus.Count; i++)
            {
                while (Move($"tableau{i}", Tableaus[i].Count() - 1, null)) { }
            }
        }

        return true;
    }

    private Pile? FindPile(string name)
    {
        return name == "discard" ? Discard
            : Find("tableau", Tableaus) ?? Find("foundation", Foundations);

        Pile? Find(string prefix, IReadOnlyList<Pile> piles) =>
            name.StartsWith(prefix) && int.TryParse(name[prefix.Length..], out var i) && i >= 0 && i < piles.Count
                ? piles[i]
                : null;
    }

    private void SaveForUndo()
    {
        if (history.Count == MaxUndo)
        {
            history.RemoveFirst();
        }
        history.AddLast(AllPiles.Select(pile => pile.cards.Select(card => (card, card.FacingUp)).ToList()).ToArray());
    }
}
