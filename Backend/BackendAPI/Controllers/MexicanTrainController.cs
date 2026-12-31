using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class MexicanTrainController(RoomManager<MexicanTrainGame> rooms, ResultRecorder results)
    : RoomController<MexicanTrainGame>(rooms, results, "Mexican Train")
{
    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, TrainPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex, play.Train), "That tile doesn't fit there.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    public Task<IActionResult> Draw(string code, Guid seatId) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat), "You can still play a tile.");

    // Anyone at the table can go on. If two people do at once, the second one changes nothing.
    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.RoundNumber != next.AfterRound || game.NextRound(), "This round isn't finished.");

    protected override object GameView(MexicanTrainGame game, int you) => new
    {
        hand = game.Hand(you).Select(tile => new { tile = DominoDto.From(tile), trains = game.CurrentSeat == you ? game.TrainsFor(you, tile) : [] }).ToList(),
        engine = game.Engine,
        // The last one is the Mexican train
        trains = game.Trains.Select((tiles, train) => new
        {
            tiles = tiles.Select(DominoDto.From).ToList(),
            end = game.EndOf(train),
            open = train == game.MexicanTrain || game.IsOpen(train)
        }).ToList(),
        openDouble = game.OpenDouble,
        round = game.RoundNumber,
        rounds = MexicanTrainGame.Rounds,
        boneyard = game.BoneyardCount,
        turn = game.CurrentSeat,
        roundOver = game.IsRoundOver,
        lastRound = !game.IsRoundOver ? null : new { winner = game.LastRound!.Winner, pips = game.LastRound.Pips },
        seats = game.LastTurns.Select((last, seat) => new
        {
            total = game.Totals[seat],
            tiles = game.Hand(seat).Count,
            // Never says which tile was drawn
            last = last == null ? null : new { played = last.Played.Select(DominoDto.From).ToList(), drew = last.Drew, stuck = last.IsStuck }
        }).ToList()
    };
}
