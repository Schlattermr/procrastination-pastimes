using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Blackjack for several players. BlackjackController is the game for one.
public class BlackjackTableController(RoomManager<BlackjackTable> rooms, ResultRecorder results)
    : RoomController<BlackjackTable>(rooms, results, null)
{
    [HttpPost("{code}/{seatId:guid}/bet")]
    public Task<IActionResult> Bet(string code, Guid seatId, BetDto bet) => MoveAsync(code, seatId, (game, seat) => game.Bet(seat, bet.Bet));

    [HttpPost("{code}/{seatId:guid}/hit")]
    public Task<IActionResult> Hit(string code, Guid seatId) => MoveAsync(code, seatId, (game, seat) => game.Hit(seat));

    [HttpPost("{code}/{seatId:guid}/stand")]
    public Task<IActionResult> Stand(string code, Guid seatId) => MoveAsync(code, seatId, (game, seat) => game.Stand(seat));

    [HttpPost("{code}/{seatId:guid}/double")]
    public Task<IActionResult> Double(string code, Guid seatId) => MoveAsync(code, seatId, (game, seat) => game.Double(seat));

    [HttpPost("{code}/{seatId:guid}/split")]
    public Task<IActionResult> Split(string code, Guid seatId) => MoveAsync(code, seatId, (game, seat) => game.Split(seat));

    private Task<IActionResult> MoveAsync(string code, Guid seatId, Func<BlackjackTable, int, bool> move) =>
        PlayAsync(code, seatId, move, "You can't do that right now.");

    protected override object GameView(BlackjackTable game, int you) => new
    {
        round = game.Round,
        rounds = BlackjackTable.Rounds,
        betting = game.IsBetting,
        // The dealer's second card stays hidden until everyone is done
        dealer = game.Dealer.Cards.Select((card, i) => i == 0 || game.IsBetting ? CardDto.From(card) : null).ToList(),
        dealerTotal = game.IsBetting && game.Dealer.Cards.Count > 0 ? game.Dealer.Total : (int?)null,
        canDouble = game.Players[you].CanDouble,
        canSplit = game.Players[you].CanSplit,
        seats = game.Players.Select((player, seat) => new
        {
            chips = player.Chips,
            playing = game.IsActive(seat),
            bet = game.BetOf(seat),
            hands = player.Hands.Select(BlackjackController.HandView).ToList(),
            activeHand = player.ActiveHand
        }).ToList()
    };
}
