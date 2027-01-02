using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class ScavengerController(RoomManager<ScavengerGame> rooms, ResultRecorder results)
    : RoomController<ScavengerGame>(rooms, results, null)
{
    private readonly RoomManager<ScavengerGame> rooms = rooms;

    // Somebody else may have been quicker, which is no mistake
    [HttpPost("{code}/{seatId:guid}/begin")]
    public Task<IActionResult> Begin(string code, Guid seatId, NextRoundDto round) =>
        PlayAsync(code, seatId, (game, _) => game.Begin(round.AfterRound) || game.Round >= round.AfterRound, "This round can't start yet.");

    [HttpPost("{code}/{seatId:guid}/scan")]
    public Task<IActionResult> Scan(string code, Guid seatId, ScanDto color) =>
        PlayAsync(code, seatId, (game, seat) => game.ScanColor(seat, new CameraColor(color.Red, color.Green, color.Blue)), "Too late, or you already have one.");

    [HttpPost("{code}/{seatId:guid}/photo")]
    [RequestSizeLimit(ScavengerGame.MaxPhotoBytes * 2)] // In base64
    public Task<IActionResult> HandIn(string code, Guid seatId, PhotoDto photo) =>
        PlayAsync(code, seatId, (game, seat) => game.HandIn(seat, photo.Photo), "That photo came too late, or can't be used.");

    [HttpPost("{code}/{seatId:guid}/judge")]
    public Task<IActionResult> Judge(string code, Guid seatId, JudgeDto judgement) =>
        PlayAsync(code, seatId, (game, seat) => game.Judge(seat, judgement.Approved), "You can't vote now.");

    [HttpPost("{code}/{seatId:guid}/found")]
    public Task<IActionResult> Found(string code, Guid seatId, FoundDto found) =>
        PlayAsync(code, seatId, (game, seat) => game.Found(seat, found.Finder), "Only the photographer can say who found it.");

    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.Next(next.AfterRound) || game.Round != next.AfterRound || game.IsOver, "This round isn't over.");

    [HttpGet("{code}/{seatId:guid}/photo/{owner:int}")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Photo(string code, Guid seatId, int owner)
    {
        if (rooms.Find(code) is not { } room) return NotFound();
        lock (room)
        {
            if (!room.Seats.Any(seat => seat.Id == seatId && !seat.HasLeft)) return NotFound();
            return room.Game?.PhotoOf(owner) is { } photo ? File(photo, "image/jpeg") : NotFound();
        }
    }

    protected override object GameView(ScavengerGame game, int you) => new
    {
        live = true,
        turn = game.CurrentSeat,
        stage = game.Stage.ToString(),
        number = game.Round,
        count = game.RoundCount,
        kind = game.Kind.ToString(),
        task = game.Stage == HuntStage.Ready ? null : game.Task, // Nobody gets a head start
        secondsLeft = game.SecondsLeft,
        finished = game.Finished,
        photographer = game.Photographer,
        scan = game.LastScan(you) is { } scan ? new { color = scan.Color.Hex, name = scan.Color.Name, counts = scan.Counts } : null,
        bank = game.Bank.Select(banked => new { seat = banked.Seat, color = banked.Color.Hex }).ToList(),
        photos = Enumerable.Range(0, game.Players).Where(seat => game.PhotoOf(seat) != null).ToList(),
        voted = game.HasVoted(you),
        gained = game.Gained,
        scores = game.Scores
    };
}
