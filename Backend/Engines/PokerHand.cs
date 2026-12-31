using System.Numerics;

namespace Engines;

/// <summary>Finds the best five-card poker hand</summary>
public static class PokerHand
{
    private static readonly string[] Names =
        ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];

    /// <summary>Scores the best hand in five to seven cards; a higher score wins, and equal scores tie</summary>
    public static int Score(ReadOnlySpan<Card> cards)
    {
        Span<int> counts = stackalloc int[15];
        Span<int> suitRanks = stackalloc int[4]; // One bit per rank
        var ranks = 0;
        foreach (var card in cards)
        {
            var rank = card.CardNumber == Number.Ace ? 14 : (int)card.CardNumber;
            counts[rank]++;
            ranks |= 1 << rank;
            suitRanks[(int)card.CardSuit!] |= 1 << rank;
        }

        var flush = 0;
        foreach (var suit in suitRanks)
        {
            if (BitOperations.PopCount((uint)suit) >= 5) flush = suit;
        }

        if (flush != 0 && StraightHigh(flush) is > 0 and var straightFlush) return Encode(8, [straightFlush]);

        // Ranks grouped by how many there are, highest first
        int four = 0, three = 0, pair = 0, secondPair = 0;
        for (var rank = 14; rank >= 2; rank--)
        {
            if (counts[rank] == 4) four = rank;
            else if (counts[rank] == 3 && three == 0) three = rank;
            else if (counts[rank] >= 2 && pair == 0) pair = rank; // Also a second three of a kind
            else if (counts[rank] >= 2 && secondPair == 0) secondPair = rank;
        }

        if (four > 0) return WithKickers(7, ranks, 1, four);
        if (three > 0 && pair > 0) return Encode(6, [three, pair]);
        if (flush != 0) return WithKickers(5, flush, 5);
        if (StraightHigh(ranks) is > 0 and var straight) return Encode(4, [straight]);
        if (three > 0) return WithKickers(3, ranks, 2, three);
        if (secondPair > 0) return WithKickers(2, ranks, 1, pair, secondPair);
        if (pair > 0) return WithKickers(1, ranks, 3, pair);
        return WithKickers(0, ranks, 5);
    }

    public static string Name(int score) =>
        score >> 20 == 8 && ((score >> 16) & 15) == 14 ? "Royal flush" : Names[score >> 20];

    private static int StraightHigh(int ranks)
    {
        if ((ranks & (1 << 14)) != 0) ranks |= 1 << 1; // Aces also count as one
        for (var high = 14; high >= 5; high--)
        {
            var run = 0b11111 << (high - 4);
            if ((ranks & run) == run) return high;
        }
        return 0;
    }

    private static int WithKickers(int category, int ranks, int kickers, params ReadOnlySpan<int> main)
    {
        Span<int> values = stackalloc int[5];
        var count = 0;
        foreach (var rank in main)
        {
            values[count++] = rank;
            ranks &= ~(1 << rank);
        }
        for (var rank = 14; rank >= 2 && kickers > 0; rank--)
        {
            if ((ranks & (1 << rank)) == 0) continue;
            values[count++] = rank;
            kickers--;
        }
        return Encode(category, values[..count]);
    }

    private static int Encode(int category, ReadOnlySpan<int> values)
    {
        var score = category << 20;
        for (var i = 0; i < values.Length; i++)
        {
            score |= values[i] << (16 - 4 * i);
        }
        return score;
    }
}
