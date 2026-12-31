using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class CrazyEightsController(RoomManager<CrazyEightsGame> rooms, ResultRecorder results)
    : RoomController<CrazyEightsGame>(rooms, results, "Crazy Eights")
{
    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, CrazyEightsPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex, (Suit?)play.Suit), "That card can't be played.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    public Task<IActionResult> Draw(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat), "You can't draw right now.");

    [HttpPost("{code}/{seatId:guid}/keep")]
    public Task<IActionResult> Keep(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Keep(seat), "You have to draw or play a card.");

    protected override object GameView(CrazyEightsGame game, int you) => new
    {
        hand = game.Hand(you).Select(card => new { card = CardDto.From(card), fits = game.CurrentSeat == you && game.Fits(card) }).ToList(),
        top = CardDto.From(game.Top),
        suit = game.Suit,
        stockCount = game.StockCount,
        turn = game.CurrentSeat,
        hasDrawn = game.HasDrawn && game.CurrentSeat == you,
        seats = game.LastTurns.Select((last, seat) => new
        {
            cards = game.Hand(seat).Count,
            // Never says which card was drawn
            last = last == null ? null : new { played = CardDto.From(last.Played), chosen = last.Chosen, drew = last.Drew }
        }).ToList()
    };
}
