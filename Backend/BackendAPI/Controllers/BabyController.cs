using BackendAPI.DTOs;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BackendAPI.Controllers;

// One phone plays this for everybody, so there are no seats, and no results are recorded
[ApiController]
[Route("api/[controller]")]
public class BabyController(GameManager<BabyGame> games) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting("newGame")]
    public IActionResult Create()
    {
        var (id, game) = games.Create();
        return Ok(View(id, game));
    }

    [HttpGet("{id:guid}")]
    public IActionResult Get(Guid id) => Update(id, _ => true);

    [HttpPost("{id:guid}/start")]
    public IActionResult Start(Guid id, BabyStartDto start)
    {
        var names = start.Names.Select(name => name?.Trim() ?? "").ToList(); // JSON can hold null
        if (names.Exists(name => name.Length is 0 or > 20) || names.Distinct(StringComparer.OrdinalIgnoreCase).Count() < names.Count)
        {
            return BadRequest("Everybody needs a name of their own.");
        }
        return Update(id, game => game.Start(names, start.Needs, start.Pace));
    }

    [HttpPost("{id:guid}/soothe")]
    public IActionResult Soothe(Guid id, SootheDto soothed) => Update(id, game => game.Soothe(soothed.Number) || soothed.Number <= game.NeedNumber);

    [HttpPost("{id:guid}/finish")]
    public IActionResult Finish(Guid id) => Update(id, game => game.Finish());

    private IActionResult Update(Guid id, Func<BabyGame, bool> action)
    {
        if (games.Find(id) is not { } game) return NotFound("This game has expired.");
        lock (game)
        {
            game.Tick();
            return action(game) ? Ok(View(id, game)) : BadRequest("You can't do that right now.");
        }
    }

    private static object View(Guid id, BabyGame game)
    {
        var isCrying = game.Stage == BabyStage.Crying;
        return new
        {
            id,
            stage = game.Stage.ToString(),
            players = game.Names.Select((name, i) => new { name, soothed = game.Soothed[i], meltdowns = game.Meltdowns[i] }).ToList(),
            called = isCrying ? game.Called : (int?)null,
            need = isCrying ? game.Need.ToString() : null,
            number = game.NeedNumber,
            needsLeft = isCrying ? game.NeedsLeft : 0,
            secondsLeft = game.SecondsLeft,
            lastEvent = game.LastEvent
        };
    }
}
