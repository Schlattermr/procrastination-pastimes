using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TwentyFortyEightController(GameManager<TwentyFortyEightGame> games, ResultRecorder results) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting("newGame")]
    public IActionResult Create()
    {
        var (id, game) = games.Create();
        return Ok(View(id, game));
    }

    [HttpGet("{id:guid}")]
    public Task<IActionResult> Get(Guid id) => Update(id, _ => true);

    // Sliding against a wall changes nothing, which isn't a mistake
    [HttpPost("{id:guid}/slide")]
    public Task<IActionResult> Slide(Guid id, SlideDto slide) => Update(id, game =>
    {
        game.Move(slide.Direction);
        return true;
    });

    private async Task<IActionResult> Update(Guid id, Func<TwentyFortyEightGame, bool> action)
    {
        var game = games.Find(id);
        if (game == null)
        {
            return NotFound("This game has expired.");
        }

        object view;
        bool justEnded;
        lock (game)
        {
            var overBefore = game.IsWon || game.IsStuck;
            if (!action(game))
            {
                return BadRequest("You can't do that right now.");
            }
            justEnded = !overBefore && (game.IsWon || game.IsStuck);
            view = View(id, game);
        }

        if (justEnded)
        {
            await results.RecordAsync(User, "2048", game.IsWon);
        }
        return Ok(view);
    }

    private static object View(Guid id, TwentyFortyEightGame game) => new
    {
        id,
        tiles = game.Cells.Select((tile, cell) => tile == null ? null : new { id = tile.Id, value = tile.Value, cell }).Where(tile => tile != null).ToList(),
        joined = game.Joined.Select(one => new { id = one.Tile.Id, value = one.Tile.Value, cell = one.Cell }).ToList(),
        score = game.Score,
        moves = game.Moves,
        won = game.IsWon,
        stuck = game.IsStuck
    };
}
