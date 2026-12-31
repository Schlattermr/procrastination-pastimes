namespace Engines;

/// <summary>
/// One game of Klondike solitaire (draw one). Adds turn handling, undo and named piles to the rules.
/// Piles are named "tableau0" to "tableau6", "foundation0" to "foundation3" (indexed by suit) and "discard".
/// </summary>
public class SolitaireGame : SolitaireRules
{
    private readonly Stack<List<(Card Card, bool FacingUp)>[]> history = new();

    public IReadOnlyList<TableauPile> Tableaus { get; }
    public IReadOnlyList<FoundationPile> Foundations { get; }
    public int Moves { get; private set; }
    public bool CanUndo => history.Count > 0 && !WinSolitaire();

    // Once every card is face up and the stock is used, the rest is just clicking
    public bool CanAutoFinish => !WinSolitaire() && Stock.IsEmpty() && Discard.IsEmpty()
        && Tableaus.All(pile => pile.cards.All(card => card.FacingUp));

    private IEnumerable<Pile> AllPiles => [.. Tableaus, .. Foundations, Stock, Discard];

    public SolitaireGame()
    {
        Tableaus = [Tableau1, Tableau2, Tableau3, Tableau4, Tableau5, Tableau6, Tableau7];
        Foundations = [FoundationClubs, FoundationDiamonds, FoundationHearts, FoundationSpades];
        CreateBoard();
    }

    /// <summary>Turns over the next stock card, or recycles the discard when the stock is empty</summary>
    public bool Draw()
    {
        if (Stock.IsEmpty() && Discard.IsEmpty())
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
        if (source == null || cardIndex < 0 || cardIndex >= source.Count())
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
            history.Pop();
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

        foreach (var (pile, saved) in AllPiles.Zip(history.Pop()))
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
        history.Push(AllPiles.Select(pile => pile.cards.Select(card => (card, card.FacingUp)).ToList()).ToArray());
    }
}
