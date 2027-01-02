using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class VolumeKnobController(RoomManager<VolumeGame> rooms, ResultRecorder results)
    : RoomController<VolumeGame>(rooms, results, null)
{
    // Somebody else may have been quicker, which is no mistake
    [HttpPost("{code}/{seatId:guid}/begin")]
    public Task<IActionResult> Begin(string code, Guid seatId, NextRoundDto round) =>
        PlayAsync(code, seatId, (game, _) => game.Begin(round.AfterRound) || game.Round >= round.AfterRound, "This round can't start yet.");

    [HttpPost("{code}/{seatId:guid}/speak")]
    public Task<IActionResult> Speak(string code, Guid seatId, LevelDto heard) =>
        PlayAsync(code, seatId, (game, seat) => game.Speak(seat, heard.Level), "It's not your turn to speak.");

    [HttpPost("{code}/{seatId:guid}/sneak")]
    public Task<IActionResult> Sneak(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Sneak(seat), "It's not your turn to sneak.");

    [HttpPost("{code}/{seatId:guid}/escape")]
    public Task<IActionResult> Escape(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Escape(seat), "Too late, it woke up.");

    // The thief may just have escaped, which is no mistake
    [HttpPost("{code}/{seatId:guid}/wake")]
    public Task<IActionResult> Wake(string code, Guid seatId, TurnDto heard) =>
        PlayAsync(code, seatId, (game, seat) => game.Wake(seat, heard.Turn) || heard.Turn < game.Turn, "Your phone isn't listening.");

    protected override object GameView(VolumeGame game, int you) => new
    {
        live = true,
        turn = game.CurrentSeat,
        turnNumber = game.Turn,
        number = game.Round,
        count = game.RoundCount,
        playing = game.IsPlaying,
        snack = game.IsSnackRound,
        guard = game.Guard,
        target = game.IsSnackRound ? (int?)null : game.Target,
        idea = game.IsPlaying ? game.Idea : null,
        sneaking = game.IsSneaking,
        secondsLeft = game.SecondsLeft,
        caught = Enumerable.Range(0, game.Players).Select(game.IsCaught).ToList(),
        lastShot = game.LastShot,
        lastTheft = game.LastTheft,
        scores = game.Scores
    };
}
