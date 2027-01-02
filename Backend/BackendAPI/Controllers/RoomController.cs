using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

// Everything that games with several players have in common: solo games, lobbies, polling and leaving.
// Players are identified by their seat's secret id rather than their login, so guests can play
// and several windows of the same browser can each have their own seat.
// gameName is null if playing alone is a different game with its own controller; then there are no solo rooms and nothing is recorded.
[ApiController]
[Route("api/[controller]")]
public abstract class RoomController<TGame>(RoomManager<TGame> rooms, ResultRecorder results, string? gameName) : ControllerBase
    where TGame : class, ITableGame<TGame>
{
    /// <summary>What one player may see. Never include hidden cards that aren't theirs.</summary>
    protected abstract object GameView(TGame game, int you);

    [HttpPost("solo")]
    [EnableRateLimiting("newGame")]
    public IActionResult Solo(RoomStartDto start)
    {
        if (gameName == null) return NotFound();
        var room = rooms.Create(isSolo: true);
        lock (room)
        {
            var seat = room.Join("You")!;
            return room.Start(seat, start.Computers) ? Ok(View(room, seat)) : BadRequest("That number of opponents isn't possible.");
        }
    }

    [HttpPost("host")]
    [EnableRateLimiting("newGame")]
    public IActionResult Host(RoomNameDto player)
    {
        var room = rooms.Create(isSolo: false);
        lock (room)
        {
            return Ok(View(room, room.Join(player.Name.Trim())!));
        }
    }

    [HttpPost("join/{code}")]
    [EnableRateLimiting("newGame")]
    public IActionResult Join(string code, RoomNameDto player)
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
    public Task<IActionResult> Get(string code, Guid seatId) => RecordAsync(code, seatId, (_, _) => true);

    [HttpPost("{code}/{seatId:guid}/start")]
    public IActionResult Start(string code, Guid seatId, RoomStartDto start) =>
        Update(code, seatId, (room, seat) => room.Start(seat, start.Computers), "The game can't start with this number of players.");

    [HttpPost("{code}/{seatId:guid}/leave")]
    public IActionResult Leave(string code, Guid seatId) => Update(code, seatId, (room, seat) =>
    {
        room.Leave(seat);
        return true;
    });

    /// <summary>Does something in the game for one player, and saves the result if that finishes a solo game</summary>
    protected Task<IActionResult> PlayAsync(string code, Guid seatId, Func<TGame, int, bool> action, string error) =>
        RecordAsync(code, seatId, (room, seat) => room.Play(seat, action), error);

    /// <summary>Gets something for one player that is too big to send with every poll, or a 404 if they may not see it</summary>
    protected IActionResult Look(string code, Guid seatId, Func<TGame, int, object?> find)
    {
        var room = rooms.Find(code);
        if (room == null) return NotFound();
        lock (room)
        {
            var seat = room.Seats.ToList().FindIndex(s => s.Id == seatId && !s.IsComputer && !s.HasLeft);
            return room.Game != null && seat >= 0 && find(room.Game, seat) is { } found ? Ok(found) : NotFound();
        }
    }

    // In some games the computer takes its time, so they can also end while the player is only looking
    private async Task<IActionResult> RecordAsync(string code, Guid seatId, Func<GameRoom<TGame>, RoomSeat, bool> action, string error = "")
    {
        bool? wonSolo = null;
        var result = Update(code, seatId, action, error, (room, seat) => wonSolo = IsWonBy(room, seat));

        if (wonSolo is { } won && gameName != null)
        {
            await results.RecordAsync(User, gameName, won);
        }
        return result;
    }

    // Several winners are a draw, unless they are a team
    private static bool IsWonBy(GameRoom<TGame> room, RoomSeat seat)
    {
        var winners = room.Game!.Winners;
        return (winners.Count == 1 || TGame.HasTeams) && winners.Any(winner => room.Seats[winner] == seat);
    }

    private IActionResult Update(string code, Guid seatId, Func<GameRoom<TGame>, RoomSeat, bool> action, string error = "",
        Action<GameRoom<TGame>, RoomSeat>? onSoloEnd = null)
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

            var wasPlaying = room.Game != null && !room.IsFinished; // So the end of a game is only noticed once
            room.Touch(seat);
            var done = action(room, seat);
            if (wasPlaying && room.IsSolo && room.IsFinished) onSoloEnd?.Invoke(room, seat);
            return done ? Ok(View(room, seat)) : BadRequest(error);
        }
    }

    // Opponents' seat ids are secret, so only the player's own is included
    private object View(GameRoom<TGame> room, RoomSeat seat)
    {
        var you = room.Seats.ToList().IndexOf(seat);
        return new
        {
            code = room.Code,
            seatId = seat.Id,
            solo = room.IsSolo,
            you,
            isHost = room.Host == seat,
            players = room.Seats.Select(s => new
            {
                name = s.Name,
                computer = s.IsComputer,
                away = !s.IsComputer && s.IsAutomatic
            }).ToList(),
            over = room.IsFinished,
            winners = room.Game?.Winners ?? [],
            game = room.Game == null || you < 0 ? null : GameView(room.Game, you)
        };
    }
}
