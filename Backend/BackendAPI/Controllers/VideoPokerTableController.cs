using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Video poker for several players. VideoPokerController is the game for one.
public class VideoPokerTableController(RoomManager<VideoPokerTable> rooms, ResultRecorder results)
    : RoomController<VideoPokerTable>(rooms, results, null)
{
    [HttpPost("{code}/{seatId:guid}/deal")]
    public Task<IActionResult> Deal(string code, Guid seatId, BetDto bet) =>
        PlayAsync(code, seatId, (game, seat) => game.Deal(seat, bet.Bet), "You can't bet right now.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    public Task<IActionResult> Draw(string code, Guid seatId, VideoPokerDrawDto draw) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat, draw.Held), "You can't draw right now.");

    protected override object GameView(VideoPokerTable game, int you) => new
    {
        round = game.Round,
        rounds = VideoPokerTable.Rounds,
        prizes = VideoPokerGame.Prizes,
        seats = game.Machines.Select((machine, seat) => new
        {
            chips = machine.Chips,
            playing = game.IsActive(seat),
            finished = game.HasFinished(seat),
            bet = machine.Bet,
            hand = machine.Hand.Select(CardDto.From).ToList(),
            holding = machine.IsHolding,
            handName = machine.HandName,
            paid = machine.Won
        }).ToList()
    };
}
