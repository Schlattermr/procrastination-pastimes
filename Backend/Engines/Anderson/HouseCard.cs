namespace Engines;

public enum HouseColor { Teal, Orange, Pink, Purple }

/// <summary>What is on a card. The numbers are equal to their values.</summary>
public enum HouseFace
{
    Zero, One, Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten,
    TimeOut, Encore, UTurn, CleanSweep, DrawThree, DrawFive,
    BoomerangFive, WildDrawSeven, BoomerangNine, WildDrawEleven, ColorHunt, WildSweep, PackedHouse
}

/// <summary>A card of House of Anderson. Wild cards have no color.</summary>
public readonly record struct HouseCard(HouseFace Face, HouseColor? Color)
{
    public bool IsWild => Color == null;

    /// <summary>How many cards it makes the next player draw</summary>
    public int Draws => Face switch
    {
        HouseFace.DrawThree => 3,
        HouseFace.DrawFive or HouseFace.BoomerangFive => 5,
        HouseFace.WildDrawSeven => 7,
        HouseFace.BoomerangNine => 9,
        HouseFace.WildDrawEleven => 11,
        _ => 0
    };

    public bool Reverses => Face is HouseFace.UTurn or HouseFace.BoomerangFive or HouseFace.BoomerangNine;

    /// <summary>What it costs to still have it at the end of a round</summary>
    public int Points => Face == HouseFace.PackedHouse ? 50 : IsWild ? 25 : Face <= HouseFace.Ten ? (int)Face : 15;

    public static List<HouseCard> NewShuffled()
    {
        var deck = new List<HouseCard>();
        foreach (var color in Enum.GetValues<HouseColor>())
        {
            for (var face = HouseFace.Zero; face <= HouseFace.DrawFive; face++)
            {
                var copies = face is HouseFace.TimeOut or HouseFace.UTurn or HouseFace.CleanSweep or HouseFace.DrawThree ? 3 : 2;
                deck.AddRange(Enumerable.Repeat(new HouseCard(face, color), copies));
            }
        }
        foreach (var (face, copies) in new[]
        {
            (HouseFace.BoomerangFive, 8), (HouseFace.WildDrawSeven, 4), (HouseFace.BoomerangNine, 4), (HouseFace.WildDrawEleven, 4),
            (HouseFace.ColorHunt, 8), (HouseFace.WildSweep, 8), (HouseFace.PackedHouse, 2)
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
/// <param name="Discard">The color to throw away, for the wild sweep</param>
/// <param name="Target">Who to swap hands with, for a seven</param>
public readonly record struct HousePlay(HouseCard Card, int Count = 1, HouseColor? Color = null, HouseColor? Discard = null, int? Target = null);

public enum HouseEventKind { Played, JumpedIn, Drew, PickedColor, Out, Back, OneLeft }

/// <summary>Something that happened, for the other players to read</summary>
/// <param name="Count">Cards played or drawn</param>
/// <param name="Other">Who a seven was swapped with</param>
public readonly record struct HouseEvent(int Number, int Seat, HouseEventKind Kind, HouseCard? Card, int Count, int? Other, HouseColor? Color);
