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

public record BetDto(int Bet);

public record RoomStartDto(int Computers);

public record RoomNameDto([Required, StringLength(20)] string Name);

public record CardDto(int Number, int Suit)
{
    public static CardDto? From(Card? card) => card == null ? null : new((int)card.CardNumber, (int)card.CardSuit!);

    // Face-down cards are sent as null, so the browser never knows what they are
    public static CardDto? IfFaceUp(Card? card) => card is { FacingUp: true } ? From(card) : null;
}
