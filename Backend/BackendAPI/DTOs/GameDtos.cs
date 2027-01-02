using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Engines;

namespace BackendAPI.DTOs;

public record SolitaireMoveDto([Required, StringLength(20)] string From, int CardIndex, [StringLength(20)] string? To);

public record CardPlayDto(int HandIndex);

/// <param name="Suit">The suit to continue with after an eight</param>
public record CrazyEightsPlayDto(int HandIndex, int? Suit);

public record HeartsPassDto([Required, Length(3, 3)] int[] HandIndexes);

public record MemoryFlipDto(int Index);

public record VideoPokerDrawDto([Required, MaxLength(5)] int[] Held);

/// <param name="RaiseTo">The total bet for this round; only used when raising</param>
public record PokerActionDto([property: JsonConverter(typeof(JsonStringEnumConverter<PokerAction>))] PokerAction Action, int RaiseTo);

public record PokerNextDto(int AfterHand);

public record ConnectFourDropDto(int Column);

public record CheckersMoveDto(int From, int To);

public record ShipDto(int Size, int Cell, bool Across);

public record BattleshipPlaceDto([Required, Length(5, 5)] ShipDto[] Ships);

/// <summary>A place on the board, counted row by row from the top left</summary>
public record CellDto(int Cell);

public record SlideDto([property: JsonConverter(typeof(JsonStringEnumConverter<Direction>))] Direction Direction);

public record DominoPlayDto(int HandIndex, [property: JsonConverter(typeof(JsonStringEnumConverter<DominoEnd>))] DominoEnd End);

public record TrainPlayDto(int HandIndex, int Train);

/// <param name="Stage">The stage that the player wants to end</param>
public record CourtGoDto([property: JsonConverter(typeof(JsonStringEnumConverter<CourtStage>))] CourtStage Stage);

/// <param name="FirstSaidIt">Whether the first speaker used their secret word</param>
public record CourtVoteDto(int Side, bool FirstSaidIt, bool SecondSaidIt);

public record RepairDto(int Machine, int Fix);

public record AlarmDto(int Button);

public record NextRoundDto(int AfterRound);

public record FortyTwoBidDto(int Amount);

public record FortyTwoTrumpDto(int Trump);

public record HousePlayDto(
    [property: JsonConverter(typeof(JsonStringEnumConverter<HouseFace>))] HouseFace Face,
    [property: JsonConverter(typeof(JsonStringEnumConverter<HouseColor>))] HouseColor? Color,
    int Count,
    [property: JsonConverter(typeof(JsonStringEnumConverter<HouseColor>))] HouseColor? Chosen,
    [property: JsonConverter(typeof(JsonStringEnumConverter<HouseColor>))] HouseColor? Discard,
    int? Target);

/// <summary>Sent with the names of its face and color. A wild card has no color.</summary>
public record HouseCardDto(string Face, string? Color)
{
    public static HouseCardDto From(HouseCard card) => new(card.Face.ToString(), card.Color?.ToString());
}

public record BetDto(int Bet);

public record RoomStartDto(int Computers);

public record RoomNameDto([Required, StringLength(20)] string Name);

public record CardDto(int Number, int Suit)
{
    public static CardDto? From(Card? card) => card == null ? null : new((int)card.CardNumber, (int)card.CardSuit!);

    // Face-down cards are sent as null, so the browser never knows what they are
    public static CardDto? IfFaceUp(Card? card) => card is { FacingUp: true } ? From(card) : null;
}

/// <summary>Dominoes are sent as their two numbers</summary>
public static class DominoDto
{
    public static int[] From(Domino tile) => [tile.High, tile.Low];
    public static int[] From(PlacedDomino tile) => [tile.From, tile.To];
}
