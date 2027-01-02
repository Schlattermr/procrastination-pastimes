using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class FridgeController(RoomManager<FridgeGame> rooms, ResultRecorder results)
    : RoomController<FridgeGame>(rooms, results, null)
{
    [HttpPost("{code}/{seatId:guid}/other")]
    public Task<IActionResult> Other(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.ChangeTarget(seat), "It's not your turn.");

    [HttpPost("{code}/{seatId:guid}/point")]
    public Task<IActionResult> Point(string code, Guid seatId, PointDto aim) =>
        PlayAsync(code, seatId, (game, seat) => game.Point(seat, aim.Turn, aim.Degrees), "Your time was up.");

    protected override object GameView(FridgeGame game, int you) => new
    {
        live = true,
        turn = game.CurrentSeat,
        turnNumber = game.Turn,
        number = game.Round,
        count = game.RoundCount,
        target = game.IsOver ? null : game.Target,
        spins = game.Spins,
        twist = game.IsOver ? null : game.Twist,
        secondsLeft = game.SecondsLeft,
        aims = game.Aims,
        scores = game.Scores
    };
}
