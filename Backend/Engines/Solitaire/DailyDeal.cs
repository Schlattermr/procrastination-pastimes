namespace Engines;

/// <summary>A Solitaire deal that is the same for everyone on a given day, and that can be won</summary>
public static class DailyDeal
{
    private const int Tries = 30;
    private static readonly Lock CacheLock = new();
    private static (DateOnly Day, int Seed)? latest;

    public static SolitaireGame For(DateOnly day)
    {
        lock (CacheLock)
        {
            if (latest?.Day != day)
            {
                var seed = day.DayNumber * 1000;
                while (!CanBeWon(seed)) seed++;
                latest = (day, seed);
            }
            return new SolitaireGame(Shuffled(latest.Value.Seed), day);
        }
    }

    // A seeded Random always gives the same numbers, also in later versions of .NET
    private static List<Card> Shuffled(int seed)
    {
        var cards = new Deck().CreateDeck(GameType.Solitaire).ToArray();
        new Random(seed).Shuffle(cards);
        return [.. cards];
    }

    // Plays the deal a number of times. Winning once is proof; deals that are too hard for this simple player are skipped.
    private static bool CanBeWon(int seed)
    {
        var random = new Random(seed);
        return Enumerable.Range(0, Tries).Any(_ => PlayOut(new SolitaireGame(Shuffled(seed)), random));
    }

    private static bool PlayOut(SolitaireGame game, Random random)
    {
        var idleDraws = 0;
        while (!game.WinSolitaire() && !game.CanAutoFinish)
        {
            if (ToFoundation(game) || Uncover(game, random) || (random.Next(5) > 0 && FromDiscard(game)))
            {
                idleDraws = 0;
            }
            else if (idleDraws++ > 2 * (game.Stock.Count() + game.Discard.Count()) + 2 || !game.Draw())
            {
                return false;
            }
        }
        return true;
    }

    private static bool ToFoundation(SolitaireGame game)
    {
        for (var i = 0; i < game.Tableaus.Count; i++)
        {
            if (FitsFoundation(game, game.Tableaus[i].LastCard())) return game.Move($"tableau{i}", game.Tableaus[i].Count() - 1, null);
        }
        return FitsFoundation(game, game.Discard.LastCard()) && game.Move("discard", game.Discard.Count() - 1, null);
    }

    // Moves a whole run if that turns over a card or, for anything but a king, empties a column
    private static bool Uncover(SolitaireGame game, Random random)
    {
        var first = random.Next(game.Tableaus.Count);
        for (var n = 0; n < game.Tableaus.Count; n++)
        {
            var from = (first + n) % game.Tableaus.Count;
            var cards = game.Tableaus[from].cards;
            var run = cards.FindIndex(card => card.FacingUp);
            if (run < 0 || (run == 0 && cards[0].CardNumber == Number.King)) continue;
            if (FindColumn(game, cards[run], from) is { } to) return game.Move($"tableau{from}", run, $"tableau{to}");
        }
        return false;
    }

    private static bool FromDiscard(SolitaireGame game) =>
        game.Discard.LastCard() is { } card && FindColumn(game, card, -1) is { } to && game.Move("discard", game.Discard.Count() - 1, $"tableau{to}");

    private static bool FitsFoundation(SolitaireGame game, Card? card) =>
        card != null && game.Foundations[(int)card.CardSuit!].Count() == card.GetCardValue() - 1;

    private static int? FindColumn(SolitaireGame game, Card card, int except)
    {
        for (var i = 0; i < game.Tableaus.Count; i++)
        {
            var last = game.Tableaus[i].LastCard();
            if (i != except && (last == null ? card.CardNumber == Number.King
                : last.IsBlack() != card.IsBlack() && last.GetCardValue() == card.GetCardValue() + 1)) return i;
        }
        return null;
    }
}
