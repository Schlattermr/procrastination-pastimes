namespace Engines;

public enum HouseColor { Green, Gold, Red, Blue }

/// <summary>What is on a card. The numbers are equal to their values.</summary>
public enum HouseFace
{
    Zero, One, Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten,
    Skip, SkipEveryone, Reverse, DiscardAll, DrawTwo, DrawFour,
    WildReverseDrawFour, WildDrawSix, WildReverseDrawEight, WildDrawTen, WildRoulette, WildDiscardAll, WildSuddenDeath
}

/// <summary>A card of House of Anderson. Wild cards have no color.</summary>
public readonly record struct HouseCard(HouseFace Face, HouseColor? Color)
{
    public bool IsWild => Color == null;

    /// <summary>How many cards it makes the next player draw</summary>
    public int Draws => Face switch
    {
        HouseFace.DrawTwo => 2,
        HouseFace.DrawFour or HouseFace.WildReverseDrawFour => 4,
        HouseFace.WildDrawSix => 6,
        HouseFace.WildReverseDrawEight => 8,
        HouseFace.WildDrawTen => 10,
        _ => 0
    };

    public bool Reverses => Face is HouseFace.Reverse or HouseFace.WildReverseDrawFour or HouseFace.WildReverseDrawEight;

    /// <summary>What it costs to still have it at the end of a round</summary>
    public int Points => Face == HouseFace.WildSuddenDeath ? 50 : IsWild ? 25 : Face <= HouseFace.Ten ? (int)Face : 15;

    public static List<HouseCard> NewShuffled()
    {
        var deck = new List<HouseCard>();
        foreach (var color in Enum.GetValues<HouseColor>())
        {
            for (var face = HouseFace.Zero; face <= HouseFace.DrawFour; face++)
            {
                var copies = face is HouseFace.Skip or HouseFace.Reverse or HouseFace.DiscardAll or HouseFace.DrawTwo ? 3 : 2;
                deck.AddRange(Enumerable.Repeat(new HouseCard(face, color), copies));
            }
        }
        foreach (var (face, copies) in new[]
        {
            (HouseFace.WildReverseDrawFour, 8), (HouseFace.WildDrawSix, 4), (HouseFace.WildReverseDrawEight, 4), (HouseFace.WildDrawTen, 4),
            (HouseFace.WildRoulette, 8), (HouseFace.WildDiscardAll, 8), (HouseFace.WildSuddenDeath, 2)
        })
        {
            deck.AddRange(Enumerable.Repeat(new HouseCard(face, null), copies));
        }
        var cards = deck.ToArray();
        Random.Shared.Shuffle(cards);
        return [.. cards];
    }
}

/// <summary>What a player wants to do with a card</summary>
/// <param name="Count">2 to play two identical cards at once</param>
/// <param name="Color">The color that comes next, for wild cards</param>
/// <param name="Discard">The color to throw away, for the wild discard all</param>
/// <param name="Target">Who to swap hands with, for a seven</param>
public readonly record struct HousePlay(HouseCard Card, int Count = 1, HouseColor? Color = null, HouseColor? Discard = null, int? Target = null);

public enum HouseEventKind { Played, JumpedIn, Drew, PickedColor, Out, Back, OneLeft }

/// <summary>Something that happened, for the other players to read</summary>
/// <param name="Count">Cards played or drawn</param>
/// <param name="Other">Who a seven was swapped with</param>
public readonly record struct HouseEvent(int Number, int Seat, HouseEventKind Kind, HouseCard? Card, int Count, int? Other, HouseColor? Color);
