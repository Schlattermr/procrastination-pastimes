using BackendAPI.DTOs;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

// Players are identified by their seat's secret id rather than their login, so guests can play
// and several windows of the same browser can each have their own seat.
[ApiController]
[Route("api/[controller]")]
public class StandoffController(StandoffRoomManager rooms, WinRecorder wins) : ControllerBase
{
    [HttpPost("solo")]
    [EnableRateLimiting("newGame")]
    public IActionResult Solo(StandoffStartDto start)
    {
        var room = rooms.Create(isSolo: true);
        lock (room)
        {
            var seat = room.Join("You")!;
            return room.Start(seat, start.Computers) ? Ok(View(room, seat)) : BadRequest("Choose 1 to 5 opponents.");
        }
    }

    [HttpPost("host")]
    [EnableRateLimiting("newGame")]
    public IActionResult Host(StandoffNameDto player)
    {
        var room = rooms.Create(isSolo: false);
        lock (room)
        {
            return Ok(View(room, room.Join(player.Name.Trim())!));
        }
    }

    [HttpPost("join/{code}")]
    [EnableRateLimiting("newGame")]
    public IActionResult Join(string code, StandoffNameDto player)
    {
        var room = rooms.Find(code);
        if (room == null || room.IsSolo)
        {
            return NotFound("There's no game with that code.");
        }

        lock (room)
        {
            var seat = room.Join(player.Name.Trim());
            return seat == null ? BadRequest("That game is full or has already started.") : Ok(View(room, seat));
        }
    }

    [HttpGet("{code}/{seatId:guid}")]
    public IActionResult Get(string code, Guid seatId) => Update(code, seatId, (_, _) => true);

    [HttpPost("{code}/{seatId:guid}/start")]
    public IActionResult Start(string code, Guid seatId, StandoffStartDto start) =>
        Update(code, seatId, (room, seat) => room.Start(seat, start.Computers), "The game can't start yet. It needs 2 to 6 players.");

    [HttpPost("{code}/{seatId:guid}/play")]
    public async Task<IActionResult> Play(string code, Guid seatId, StandoffPlayDto play)
    {
        var wonSolo = false;
        var result = Update(code, seatId, (room, seat) =>
        {
            var played = room.Play(seat, play.HandIndex);
            // No plays are allowed after the game ends, so this is only true once per game
            wonSolo = played && room.IsSolo && room.Game!.Winners is [var winner] && room.Seats[winner] == seat;
            return played;
        }, "That card can't be played.");

        if (wonSolo)
        {
            await wins.RecordAsync(User, "Standoff");
        }
        return result;
    }

    [HttpPost("{code}/{seatId:guid}/leave")]
    public IActionResult Leave(string code, Guid seatId) => Update(code, seatId, (room, seat) =>
    {
        room.Leave(seat);
        return true;
    });

    private IActionResult Update(string code, Guid seatId, Func<StandoffRoom, StandoffSeat, bool> action, string error = "")
    {
        var room = rooms.Find(code);
        if (room == null)
        {
            return NotFound("This game has ended.");
        }

        lock (room)
        {
            var seat = room.Seats.FirstOrDefault(s => s.Id == seatId && !s.IsComputer && !s.HasLeft);
            if (seat == null)
            {
                return NotFound("You're no longer in this game.");
            }

            room.Touch(seat);
            return action(room, seat) ? Ok(View(room, seat)) : BadRequest(error);
        }
    }

    // What one player is allowed to see: only their own hand, and never their opponents' seat ids
    private static object View(StandoffRoom room, StandoffSeat seat)
    {
        var game = room.Game;
        var you = room.Seats.ToList().IndexOf(seat);
        return new
        {
            code = room.Code,
            seatId = seat.Id,
            solo = room.IsSolo,
            you,
            isHost = room.Host == seat,
            players = room.Seats.Select((s, i) => new
            {
                name = s.Name,
                computer = s.IsComputer,
                away = !s.IsComputer && s.IsAutomatic,
                score = game?.Scores[i] ?? 0,
                cards = game?.Hand(i).Count ?? 0
            }).ToList(),
            game = game == null || you < 0 ? null : new
            {
                hand = game.Hand(you).Select(CardDto.From).ToList(),
                deckCount = game.DeckCount,
                cardsInPlay = game.CardsInPlay,
                pot = game.Pot,
                turn = game.IsOver ? (int?)null : game.CurrentSeat,
                table = game.Table.Select(PlayView).ToList(),
                lastRound = game.LastRound == null ? null : new
                {
                    number = game.LastRound.Number,
                    plays = game.LastRound.Plays.Select(PlayView).ToList(),
                    winner = game.LastRound.Winner,
                    cardsWon = game.LastRound.CardsWon
                },
                over = game.IsOver,
                winners = game.Winners
            }
        };

        static object PlayView(Engines.StandoffPlay play) => new { seat = play.Seat, card = CardDto.From(play.Card) };
    }
}
