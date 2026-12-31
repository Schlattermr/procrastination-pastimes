using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class PokerController(RoomManager<PokerGame> rooms, ResultRecorder results)
    : RoomController<PokerGame>(rooms, results, "Poker")
{
    [HttpPost("{code}/{seatId:guid}/act")]
    public Task<IActionResult> Act(string code, Guid seatId, PokerActionDto move) =>
        PlayAsync(code, seatId, (game, seat) => game.Act(seat, move.Action, move.RaiseTo), "You can't do that right now.");

    // Anyone at the table can deal. If two people do at once, the second one changes nothing.
    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, PokerNextDto next) =>
        PlayAsync(code, seatId, (game, _) => game.HandNumber != next.AfterHand || game.NextHand(), "This hand isn't finished.");

    protected override object GameView(PokerGame game, int you) => new
    {
        handNumber = game.HandNumber,
        handOver = game.IsHandOver,
        bigBlind = game.BigBlind,
        button = game.Button,
        board = game.Board.Select(CardDto.From).ToList(),
        pot = game.Pot,
        turn = game.CurrentSeat,
        log = game.Log.Select(entry => new { seat = entry.Seat, text = entry.Text }).ToList(),
        yourHand = game.Board.Count > 0 && game.Seats[you].Cards.Count > 0
            ? PokerHand.Name(PokerHand.Score([.. game.Seats[you].Cards, .. game.Board])) : null,
        // Only when it's this player's turn
        toCall = game.CurrentSeat == you ? game.ToCall(you) : 0,
        currentBet = game.CurrentBet,
        canRaise = game.CanRaise(you),
        minRaise = game.MinRaise(you),
        maxRaise = game.MaxRaise(you),
        seats = game.Seats.Select((seat, i) => new
        {
            chips = seat.Chips,
            bet = seat.Bet,
            folded = seat.Folded,
            dealtIn = seat.Cards.Count > 0,
            lastAction = seat.LastAction,
            won = seat.Won,
            handName = seat.HandName,
            // Others' cards stay hidden unless they reached a showdown, which is when hands get a name
            cards = i == you || (game.IsHandOver && seat.HandName != null) ? seat.Cards.Select(CardDto.From).ToList() : null
        }).ToList()
    };
}
