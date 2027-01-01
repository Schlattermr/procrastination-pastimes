using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class FourInARowController(RoomManager<FourInARowGame> rooms, ResultRecorder results)
    : RoomController<FourInARowGame>(rooms, results, "Four in a Row")
{
    [HttpPost("{code}/{seatId:guid}/drop")]
    public Task<IActionResult> Drop(string code, Guid seatId, FourInARowDropDto drop) =>
        PlayAsync(code, seatId, (game, seat) => game.Drop(seat, drop.Column), "That column is full.");

    protected override object GameView(FourInARowGame game, int you) => new
    {
        cells = game.Cells,
        last = game.LastCell,
        line = game.WinningLine,
        turn = game.CurrentSeat
    };
}
