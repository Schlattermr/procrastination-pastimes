namespace Engines;

/// <summary>A tile with two numbers, the higher one first</summary>
public readonly record struct Domino(int High, int Low)
{
    public bool IsDouble => High == Low;
    public int Pips => High + Low;
    public bool Has(int number) => High == number || Low == number;

    /// <summary>The number on the other side</summary>
    public int Other(int number) => High == number ? Low : High;

    /// <param name="highest">6 for the usual set of 28, 9 for one of 55</param>
    public static List<Domino> NewShuffled(int highest)
    {
        var set = Enumerable.Range(0, highest + 1).SelectMany(high => Enumerable.Range(0, high + 1).Select(low => new Domino(high, low))).ToArray();
        Random.Shared.Shuffle(set);
        return [.. set];
    }
}

/// <summary>A tile on the table. A line goes on from <paramref name="To"/>.</summary>
public readonly record struct PlacedDomino(int From, int To)
{
    public bool IsDouble => From == To;
}
