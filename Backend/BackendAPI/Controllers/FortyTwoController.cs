using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class FortyTwoController(RoomManager<FortyTwoGame> rooms, ResultRecorder results)
    : RoomController<FortyTwoGame>(rooms, results, "42")
{
    [HttpPost("{code}/{seatId:guid}/bid")]
    public Task<IActionResult> Bid(string code, Guid seatId, FortyTwoBidDto bid) =>
        PlayAsync(code, seatId, (game, seat) => game.Bid(seat, bid.Amount), "You can't bid that.");

    [HttpPost("{code}/{seatId:guid}/trump")]
    public Task<IActionResult> NameTrump(string code, Guid seatId, FortyTwoTrumpDto choice) =>
        PlayAsync(code, seatId, (game, seat) => game.NameTrump(seat, choice.Trump), "You can't choose the trumps now.");

    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, CardPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex), "That tile can't be played.");

    // Anyone at the table can go on. If two people do at once, the second one changes nothing.
    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.HandNumber != next.AfterRound || game.NextHand(), "This hand isn't finished.");

    protected override object GameView(FortyTwoGame game, int you)
    {
        return new
        {
            hand = game.Hand(you).Select(tile => new { tile = DominoDto.From(tile), allowed = game.MayPlay(you, tile), trump = game.IsTrump(tile) }).ToList(),
            handNumber = game.HandNumber,
            dealer = game.Dealer,
            bids = game.Bids,
            highBid = game.HighBid,
            bidder = game.IsBidding ? null : game.Bidder,
            bidding = game.IsBidding,
            mustBid = game.MustBid(you),
            trump = game.Trump,
            led = game.LedSuit,
            turn = game.CurrentSeat,
            table = game.Table.Select(PlayView).ToList(),
            lastTrick = game.LastTrick == null ? null : new
            {
                number = game.LastTrick.Number,
                plays = game.LastTrick.Plays.Select(PlayView).ToList(),
                winner = game.LastTrick.Winner,
                points = game.LastTrick.Points
            },
            points = game.Points,
            marks = game.Marks,
            goal = FortyTwoGame.MarksToWin,
            handOver = game.IsHandOver,
            lastHand = !game.IsHandOver ? null : new { bidder = game.LastHand!.Bidder, bid = game.LastHand.Bid, made = game.LastHand.IsMade, team = game.LastHand.Team, marks = game.LastHand.Marks }
        };

        static object PlayView(FortyTwoPlay play) => new { seat = play.Seat, tile = DominoDto.From(play.Tile) };
    }
}
