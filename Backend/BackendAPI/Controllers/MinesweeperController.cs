using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MinesweeperController(GameManager<MinesweeperGame> games, ResultRecorder results) : ControllerBase
{
    [HttpPost("{level:alpha}")]
    [EnableRateLimiting("newGame")]
    public IActionResult Create(string level)
    {
        if (!Enum.TryParse<MinesweeperLevel>(level, ignoreCase: true, out var chosen)) return NotFound();
        var (id, game) = games.Add(new MinesweeperGame(chosen));
        return Ok(View(id, game));
    }

    [HttpGet("{id:guid}")]
    public Task<IActionResult> Get(Guid id) => Update(id, _ => true);

    [HttpPost("{id:guid}/open")]
    public Task<IActionResult> Open(Guid id, CellDto target) => Update(id, game => game.Open(target.Cell));

    [HttpPost("{id:guid}/flag")]
    public Task<IActionResult> Flag(Guid id, CellDto target) => Update(id, game => game.Flag(target.Cell));

    private async Task<IActionResult> Update(Guid id, Func<MinesweeperGame, bool> action)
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
            var overBefore = game.IsWon || game.IsLost;
            if (!action(game))
            {
                return BadRequest("You can't do that right now.");
            }
            justEnded = !overBefore && (game.IsWon || game.IsLost);
            view = View(id, game);
        }

        if (justEnded)
        {
            await results.RecordAsync(User, "Minesweeper", game.IsWon);
        }
        return Ok(view);
    }

    private static object View(Guid id, MinesweeperGame game) => new
    {
        id,
        level = game.Level.ToString().ToLowerInvariant(),
        columns = game.Columns,
        cells = Enumerable.Range(0, game.Columns * game.Rows).Select(cell => CellView(game, cell)).ToList(),
        minesLeft = game.MinesLeft,
        won = game.IsWon,
        lost = game.IsLost
    };

    // A number for an open cell. Mines are only shown when the game is over.
    private static object CellView(MinesweeperGame game, int cell)
    {
        if (game.IsOpen(cell)) return game.MinesAround(cell);
        if (game.Exploded == cell) return "exploded";
        if (game.IsLost && game.IsMine(cell) != game.IsFlagged(cell)) return game.IsMine(cell) ? "mine" : "mistake";
        return game.IsFlagged(cell) || (game.IsWon && game.IsMine(cell)) ? "flag" : "closed";
    }
}
