using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VideoPokerController(GameManager<VideoPokerGame> games, ResultRecorder results) : ControllerBase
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

    [HttpPost("{id:guid}/deal")]
    public Task<IActionResult> Deal(Guid id, BetDto bet) => Update(id, game => game.Deal(bet.Bet));

    [HttpPost("{id:guid}/draw")]
    public Task<IActionResult> Draw(Guid id, VideoPokerDrawDto draw) => Update(id, game => game.Draw(draw.Held));

    private async Task<IActionResult> Update(Guid id, Func<VideoPokerGame, bool> action)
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
            await results.RecordAsync(User, "Video Poker", game.IsWon);
        }
        return Ok(view);
    }

    private static object View(Guid id, VideoPokerGame game) => new
    {
        id,
        chips = game.Chips,
        target = VideoPokerGame.TargetChips,
        bet = game.Bet,
        hand = game.Hand.Select(CardDto.From).ToList(),
        holding = game.IsHolding,
        handName = game.HandName,
        paid = game.Won,
        prizes = VideoPokerGame.Prizes,
        won = game.IsWon,
        lost = game.IsLost
    };
}
