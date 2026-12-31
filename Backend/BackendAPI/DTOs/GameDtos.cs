using System.ComponentModel.DataAnnotations;
using Engines;

namespace BackendAPI.DTOs;

public record SolitaireMoveDto([Required, StringLength(20)] string From, int CardIndex, [StringLength(20)] string? To);

public record StandoffPlayDto(int HandIndex);

public record StandoffStartDto(int Computers);

public record StandoffNameDto([Required, StringLength(20)] string Name);

public record CardDto(int Number, int Suit)
{
    public static CardDto? From(Card? card) => card == null ? null : new((int)card.CardNumber, (int)card.CardSuit!);

    // Face-down cards are sent as null, so the browser never knows what they are
    public static CardDto? IfFaceUp(Card? card) => card is { FacingUp: true } ? From(card) : null;
}
