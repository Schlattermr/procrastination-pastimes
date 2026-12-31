using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Cards are named instead of numbered: someone may jump in or pass the hands around while a move is on its way
public class HouseOfAndersonController(RoomManager<HouseOfAndersonGame> rooms, ResultRecorder results)
    : RoomController<HouseOfAndersonGame>(rooms, results, "House of Anderson")
{
    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, HousePlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, new(new(play.Face, play.Color), play.Count, play.Chosen, play.Discard, play.Target)),
            "Too late, or that card doesn't fit.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    public Task<IActionResult> Draw(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat), "You can't draw right now.");

    [HttpPost("{code}/{seatId:guid}/color")]
    public Task<IActionResult> Color(string code, Guid seatId, HouseColorDto pick) =>
        PlayAsync(code, seatId, (game, seat) => game.PickColor(seat, pick.Color), "You can't choose a color right now.");

    // Someone else may have started the next round already
    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.RoundNumber != next.AfterRound || game.NextRound(), "This round isn't finished.");

    protected override object GameView(HouseOfAndersonGame game, int you) => new
    {
        live = true, // Things happen by themselves, even when playing alone
        round = game.RoundNumber,
        limit = HouseOfAndersonGame.LosingScore,
        hand = game.Hand(you).GroupBy(card => card).OrderBy(cards => cards.Key.Color ?? (HouseColor)9).ThenBy(cards => cards.Key.Face).Select(cards => new
        {
            card = HouseCardDto.From(cards.Key),
            count = cards.Count(),
            fits = game.CurrentSeat == you && !game.MustPickColor && !game.IsOut(you) && game.Fits(cards.Key),
            jumps = !game.IsOut(you) && game.CanJumpIn(cards.Key)
        }).ToList(),
        top = HouseCardDto.From(game.Top),
        color = game.Color.ToString(),
        pending = game.Pending,
        stock = game.StockCount,
        clockwise = game.IsClockwise,
        turn = game.CurrentSeat,
        pickColor = game.MustPickColor,
        roundOver = game.IsRoundOver,
        roundWinner = game.RoundWinner,
        losers = game.Losers,
        seats = game.Totals.Select((total, seat) => new { cards = game.Hand(seat).Count, isOut = game.IsOut(seat), total, points = game.RoundPoints[seat] }).ToList(),
        events = game.Events.Select(e => new
        {
            number = e.Number,
            seat = e.Seat,
            kind = e.Kind.ToString(),
            card = e.Card is { } card ? HouseCardDto.From(card) : null,
            count = e.Count,
            other = e.Other,
            color = e.Color?.ToString()
        }).ToList()
    };
}
