using Accessors;
using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SolitaireController(GameManager<SolitaireGame> games, ResultRecorder results, ResultAccessor scores, IConfiguration configuration,
    ILogger<SolitaireController> logger) : ControllerBase
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Now);

    [HttpPost]
    [EnableRateLimiting("newGame")]
    public IActionResult Create()
    {
        var (id, game) = games.Create();
        return Ok(View(id, game));
    }

    /// <summary>Starts today's deal, which is the same for everyone</summary>
    [HttpPost("daily")]
    [EnableRateLimiting("newGame")]
    public IActionResult CreateDaily()
    {
        var (id, game) = games.Add(DailyDeal.For(Today));
        return Ok(View(id, game));
    }

    [HttpGet("daily/scores")]
    public async Task<IActionResult> DailyScores()
    {
        try
        {
            return Ok(await scores.GetDailyScoresAsync(Today, configuration.GetConnectionString("DefaultConnection")!));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to load the daily scores");
            return StatusCode(500, "Today's scores aren't available right now.");
        }
    }

    // Yesterday's daily deal can be finished, but not opened again
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id) =>
        games.Find(id)?.Daily < Today ? NotFound("That daily deal is over.") : await Update(id, _ => true);

    [HttpPost("{id:guid}/draw")]
    public Task<IActionResult> Draw(Guid id) => Update(id, game => game.Draw());

    [HttpPost("{id:guid}/move")]
    public Task<IActionResult> Move(Guid id, SolitaireMoveDto move) =>
        Update(id, game => game.Move(move.From, move.CardIndex, move.To));

    [HttpPost("{id:guid}/undo")]
    public Task<IActionResult> Undo(Guid id) => Update(id, game => game.Undo());

    [HttpPost("{id:guid}/finish")]
    public Task<IActionResult> Finish(Guid id) => Update(id, game => game.AutoFinish());

    private async Task<IActionResult> Update(Guid id, Func<SolitaireGame, bool> action)
    {
        var game = games.Find(id);
        if (game == null)
        {
            return NotFound("This game has expired.");
        }

        object view;
        bool justWon;
        lock (game)
        {
            var wonBefore = game.WinSolitaire();
            if (!action(game))
            {
                return BadRequest("That move isn't allowed.");
            }
            justWon = !wonBefore && game.WinSolitaire();
            view = View(id, game);
        }

        if (justWon)
        {
            await results.RecordAsync(User, "Solitaire", true, game.Moves, game.Daily);
        }
        return Ok(view);
    }

    private static object View(Guid id, SolitaireGame game) => new
    {
        id,
        daily = game.Daily,
        stockCount = game.Stock.Count(),
        discardCount = game.Discard.Count(),
        discard = CardDto.From(game.Discard.LastCard()),
        foundations = game.Foundations.Select(pile => new { count = pile.Count(), card = CardDto.From(pile.LastCard()) }).ToList(),
        tableau = game.Tableaus.Select(pile => pile.cards.Select(CardDto.IfFaceUp).ToList()).ToList(),
        moves = game.Moves,
        canUndo = game.CanUndo,
        canFinish = game.CanAutoFinish,
        won = game.WinSolitaire()
    };
}
