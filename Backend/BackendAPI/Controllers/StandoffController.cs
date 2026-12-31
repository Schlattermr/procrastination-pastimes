using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

public class StandoffController(RoomManager<StandoffGame> rooms, ResultRecorder results)
    : RoomController<StandoffGame>(rooms, results, "Standoff")
{
    [HttpPost("{code}/{seatId:guid}/play")]
    public Task<IActionResult> Play(string code, Guid seatId, CardPlayDto play) =>
        PlayAsync(code, seatId, (game, seat) => game.Play(seat, play.HandIndex), "That card can't be played.");

    protected override object GameView(StandoffGame game, int you)
    {
        return new
        {
            hand = game.Hand(you).Select(CardDto.From).ToList(),
            scores = game.Scores,
            deckCount = game.DeckCount,
            cardsInPlay = game.CardsInPlay,
            pot = game.Pot,
            turn = game.CurrentSeat,
            table = game.Table.Select(PlayView).ToList(),
            lastRound = game.LastRound == null ? null : new
            {
                number = game.LastRound.Number,
                plays = game.LastRound.Plays.Select(PlayView).ToList(),
                winner = game.LastRound.Winner,
                cardsWon = game.LastRound.CardsWon
            }
        };

        static object PlayView(StandoffPlay play) => new { seat = play.Seat, card = CardDto.From(play.Card) };
    }
}
