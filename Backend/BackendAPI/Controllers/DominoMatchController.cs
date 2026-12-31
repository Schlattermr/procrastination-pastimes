using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Dominoes and All Fives look the same to a player
public abstract class DominoMatchController<TGame>(RoomManager<TGame> rooms, ResultRecorder results, string gameName)
    : RoomController<TGame>(rooms, results, gameName) where TGame : DominoMatch, ITableGame<TGame>
{
    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, DominoPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex, play.End), "That tile doesn't fit there.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    public Task<IActionResult> Draw(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat), "You can still play a tile.");

    // Anyone at the table can go on. If two people do at once, the second one changes nothing.
    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.RoundNumber != next.AfterRound || game.NextRound(), "This round isn't finished.");

    protected override object GameView(TGame game, int you) => new
    {
        hand = game.Hand(you).Select(tile => new { tile = DominoDto.From(tile), ends = game.CurrentSeat == you ? game.EndsFor(tile).Select(end => end.ToString()).ToList() : [] }).ToList(),
        line = game.Line.Select(DominoDto.From).ToList(),
        up = game.Up.Select(DominoDto.From).ToList(),
        down = game.Down.Select(DominoDto.From).ToList(),
        center = game.Center,
        round = game.RoundNumber,
        goal = game.Goal,
        boneyard = game.BoneyardCount,
        endTotal = game.EndTotal,
        turn = game.CurrentSeat,
        roundOver = game.IsRoundOver,
        lastRound = !game.IsRoundOver ? null : new { winner = game.LastRound!.Winner, points = game.LastRound.Points, blocked = game.LastRound.IsBlocked },
        seats = game.LastTurns.Select((last, seat) => new
        {
            score = game.Scores[seat],
            tiles = game.Hand(seat).Count,
            left = game.IsRoundOver ? game.Hand(seat).Select(DominoDto.From).ToList() : null, // Everyone shows their tiles afterwards
            last = last == null ? null : new { played = last.Played is { } tile ? DominoDto.From(tile) : null, drew = last.Drew, points = last.Points }
        }).ToList()
    };
}

public class DominoesController(RoomManager<DominoesGame> rooms, ResultRecorder results)
    : DominoMatchController<DominoesGame>(rooms, results, "Dominoes");

public class AllFivesController(RoomManager<AllFivesGame> rooms, ResultRecorder results)
    : DominoMatchController<AllFivesGame>(rooms, results, "All Fives");
