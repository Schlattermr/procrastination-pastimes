using BackendAPI.DTOs;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SolitaireController(GameManager<SolitaireGame> games, WinRecorder wins) : ControllerBase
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
            await wins.RecordAsync(User, "Solitaire");
        }
        return Ok(view);
    }

    private static object View(Guid id, SolitaireGame game) => new
    {
        id,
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
