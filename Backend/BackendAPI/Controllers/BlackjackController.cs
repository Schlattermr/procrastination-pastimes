using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BlackjackController(GameManager<BlackjackGame> games, ResultRecorder results) : ControllerBase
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

    [HttpPost("{id:guid}/hit")]
    public Task<IActionResult> Hit(Guid id) => Update(id, game => game.Hit());

    [HttpPost("{id:guid}/stand")]
    public Task<IActionResult> Stand(Guid id) => Update(id, game => game.Stand());

    [HttpPost("{id:guid}/double")]
    public Task<IActionResult> Double(Guid id) => Update(id, game => game.Double());

    [HttpPost("{id:guid}/split")]
    public Task<IActionResult> Split(Guid id) => Update(id, game => game.Split());

    private async Task<IActionResult> Update(Guid id, Func<BlackjackGame, bool> action)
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
            await results.RecordAsync(User, "Blackjack", game.IsWon);
        }
        return Ok(view);
    }

    internal static object HandView(BlackjackHand hand) => new
    {
        cards = hand.Cards.Select(CardDto.From).ToList(),
        total = hand.Total,
        bet = hand.Bet,
        result = hand.Result
    };

    private static object View(Guid id, BlackjackGame game) => new
    {
        id,
        chips = game.Chips,
        target = BlackjackGame.TargetChips,
        // The dealer's second card stays hidden until the round is over
        dealer = game.Dealer.Cards.Select((card, i) => i == 0 || game.IsRoundOver ? CardDto.From(card) : null).ToList(),
        dealerTotal = game.IsRoundOver && game.Dealer.Cards.Count > 0 ? game.Dealer.Total : (int?)null,
        hands = game.Hands.Select(HandView).ToList(),
        activeHand = game.ActiveHand,
        canDouble = game.CanDouble,
        canSplit = game.CanSplit,
        won = game.IsWon,
        lost = game.IsLost
    };
}
