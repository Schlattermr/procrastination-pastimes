using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class MemoryController(RoomManager<MemoryGame> rooms, ResultRecorder results)
    : RoomController<MemoryGame>(rooms, results, "Memory Match")
{
    [HttpPost("{code}/{seatId:guid}/flip")]
    public Task<IActionResult> Flip(string code, Guid seatId, MemoryFlipDto flip) =>
        PlayAsync(code, seatId, (game, seat) => game.Flip(seat, flip.Index), "That card can't be turned over.");

    protected override object GameView(MemoryGame game, int you)
    {
        object Face(int index) => new { index, card = CardDto.From(game.Cards[index]) };
        var yourLast = game.Turns.LastOrDefault(turn => turn.Seat == you)?.Number ?? 0;
        return new
        {
            // Cards that are still on the table stay secret
            taken = game.TakenIn.Select((turn, i) => turn == null ? null : new { turn, seat = game.Turns[turn.Value - 1].Seat, card = CardDto.From(game.Cards[i]) }).ToList(),
            pick = game.FirstPick is { } first ? Face(first) : null,
            // What happened since your last turn, so the browser can show it
            turns = game.Turns.Where(turn => turn.Number >= yourLast)
                .Select(turn => new { number = turn.Number, seat = turn.Seat, cards = new[] { Face(turn.First), Face(turn.Second) }, match = turn.IsMatch }).ToList(),
            turnCount = game.Turns.Count,
            limit = game.Players == 1 ? MemoryGame.TurnLimit : (int?)null,
            scores = game.Scores,
            turn = game.CurrentSeat
        };
    }
}
