using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class HeartsController(RoomManager<HeartsGame> rooms, ResultRecorder results)
    : RoomController<HeartsGame>(rooms, results, "Hearts")
{
    [HttpPost("{code}/{seatId:guid}/pass")]
    public Task<IActionResult> Pass(string code, Guid seatId, HeartsPassDto pass) =>
        PlayAsync(code, seatId, (game, seat) => game.Pass(seat, pass.HandIndexes), "Choose three cards to pass.");

    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, CardPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex), "That card can't be played.");

    protected override object GameView(HeartsGame game, int you)
    {
        return new
        {
            hand = game.Hand(you).Select(card => new { card = CardDto.From(card), allowed = game.MayPlay(you, card) }).ToList(),
            handNumber = game.HandNumber,
            passTo = game.IsPassing ? (you + game.PassTo) % HeartsGame.Players : (int?)null,
            hasPassed = game.HasPassed(you),
            received = game.Received(you)?.Select(CardDto.From).ToList(),
            heartsBroken = game.HeartsBroken,
            turn = game.IsPassing ? null : game.CurrentSeat,
            table = game.Table.Select(PlayView).ToList(),
            lastTrick = game.LastTrick == null ? null : new
            {
                number = game.LastTrick.Number,
                plays = game.LastTrick.Plays.Select(PlayView).ToList(),
                winner = game.LastTrick.Winner,
                points = game.LastTrick.Points
            },
            points = game.Points,
            scores = game.Scores,
            lastHand = game.LastHand,
            limit = HeartsGame.PointLimit
        };

        static object PlayView(HeartsPlay play) => new { seat = play.Seat, card = CardDto.From(play.Card) };
    }
}
