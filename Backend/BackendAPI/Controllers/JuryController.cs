using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class JuryController(RoomManager<JuryGame> rooms, ResultRecorder results)
    : RoomController<JuryGame>(rooms, results, null)
{
    [HttpPost("{code}/{seatId:guid}/go")]
    public Task<IActionResult> Go(string code, Guid seatId, CourtGoDto go) =>
        PlayAsync(code, seatId, (game, seat) => game.Go(seat, go.Stage), "You don't have the floor.");

    // Another juror may have been quicker, or the plea just over, which is no mistake
    [HttpPost("{code}/{seatId:guid}/object")]
    public Task<IActionResult> Object(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Object(seat) || game.IsJuror(seat), "Only the jury can object.");

    [HttpPost("{code}/{seatId:guid}/vote")]
    public Task<IActionResult> Vote(string code, Guid seatId, CourtVoteDto vote) =>
        PlayAsync(code, seatId, (game, seat) => game.Vote(seat, vote.Side, vote.FirstSaidIt, vote.SecondSaidIt), "You can't vote now.");

    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.CaseNumber != next.AfterRound || game.NextCase(), "This case isn't closed.");

    protected override object GameView(JuryGame game, int you)
    {
        var isResult = game.Stage == CourtStage.Result;
        return new
        {
            live = true,
            turn = game.CurrentSeat,
            stage = game.Stage.ToString(),
            number = game.CaseNumber,
            count = game.CaseCount,
            kind = game.Case.Kind.ToString(),
            question = game.Case.Question,
            twist = game.Twist,
            objection = game.Objection is { } text ? new { seat = game.Objector, text } : null,
            secondsLeft = game.TimeLeft is { } left ? (int)Math.Ceiling(left.TotalSeconds) : (int?)null,
            speaker = game.Speaker,
            sides = game.Lawyers.Select((seat, side) => new
            {
                seat,
                claim = side == 0 ? game.Case.First : game.Case.Second,
                // A secret until both have spoken
                word = seat == you || game.Stage >= CourtStage.Vote ? game.WordOf(side) : null,
                votes = isResult ? game.VotesFor(side) : (int?)null,
                used = isResult ? game.UsedWord(side) : (bool?)null
            }).ToList(),
            voted = Enumerable.Range(0, game.Players).Select(game.HasVoted).ToList(),
            scores = game.Scores
        };
    }
}
