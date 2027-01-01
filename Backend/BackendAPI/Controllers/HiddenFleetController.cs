using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class HiddenFleetController(RoomManager<HiddenFleetGame> rooms, ResultRecorder results)
    : RoomController<HiddenFleetGame>(rooms, results, "Hidden Fleet")
{
    [HttpPost("{code}/{seatId:guid}/place")]
    public Task<IActionResult> Place(string code, Guid seatId, HiddenFleetPlaceDto place) => PlayAsync(code, seatId,
        (game, seat) => !place.Ships.Contains(null!) && game.Place(seat, place.Ships.Select(ship => new Ship(ship.Size, ship.Cell, ship.Across)).ToList()), "The ships don't fit like that.");

    [HttpPost("{code}/{seatId:guid}/fire")]
    public Task<IActionResult> Fire(string code, Guid seatId, CellDto target) =>
        PlayAsync(code, seatId, (game, seat) => game.Fire(seat, target.Cell), "You can't fire there.");

    protected override object GameView(HiddenFleetGame game, int you)
    {
        var other = 1 - you;
        return new
        {
            placing = game.IsPlacing,
            ready = game.IsReady(you),
            ships = game.Fleet(you).Select(ship => ShipView(ship, you)).ToList(),
            // Their ships stay secret until they are sunk or the game is over
            theirShips = game.Fleet(other).Where(ship => !game.IsPlacing && (game.IsOver || game.IsSunk(ship, other))).Select(ship => ShipView(ship, other)).ToList(),
            theirSizes = game.Fleet(other).Where(ship => !game.IsSunk(ship, other)).Select(ship => ship.Size).ToList(),
            shots = game.ShotsBy(you).Select(cell => ShotView(cell, other)).ToList(),
            theirShots = game.ShotsBy(other).Select(cell => ShotView(cell, you)).ToList(),
            turn = game.IsPlacing ? null : game.CurrentSeat
        };

        object ShipView(Ship ship, int owner) => new { size = ship.Size, cell = ship.Cell, across = ship.Across, sunk = game.IsSunk(ship, owner) };
        object ShotView(int cell, int owner) => new { cell, hit = game.IsHit(owner, cell) };
    }
}
