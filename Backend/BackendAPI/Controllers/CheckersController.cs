using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class CheckersController(RoomManager<CheckersGame> rooms, ResultRecorder results)
    : RoomController<CheckersGame>(rooms, results, "Checkers")
{
    [HttpPost("{code}/{seatId:guid}/move")]
    public Task<IActionResult> Move(string code, Guid seatId, CheckersMoveDto move) =>
        PlayAsync(code, seatId, (game, seat) => game.Move(seat, move.From, move.To), "That piece can't go there.");

    protected override object GameView(CheckersGame game, int you) => new
    {
        pieces = Enumerable.Range(0, CheckersGame.Size * CheckersGame.Size).Where(square => game.SeatAt(square) != null)
            .Select(square => new { square, seat = game.SeatAt(square), king = game.IsKing(square) }).ToList(),
        steps = game.CurrentSeat == you ? game.Steps.Select(step => new { from = step.From, to = step.To, jump = step.Captured != null }).ToList() : [],
        path = game.LastPath,
        captured = game.LastCaptured,
        turn = game.CurrentSeat
    };
}
