using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class ConnectFourController(RoomManager<ConnectFourGame> rooms, ResultRecorder results)
    : RoomController<ConnectFourGame>(rooms, results, "Connect Four")
{
    [HttpPost("{code}/{seatId:guid}/drop")]
    public Task<IActionResult> Drop(string code, Guid seatId, ConnectFourDropDto drop) =>
        PlayAsync(code, seatId, (game, seat) => game.Drop(seat, drop.Column), "That column is full.");

    protected override object GameView(ConnectFourGame game, int you) => new
    {
        cells = game.Cells,
        last = game.LastCell,
        line = game.WinningLine,
        turn = game.CurrentSeat
    };
}
