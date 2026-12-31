using BackendAPI.Services;
using Accessors;
using Engines;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StatsController(ResultAccessor results, IConfiguration configuration, ILogger<StatsController> logger) : ControllerBase
{
    /// <summary>The logged-in player's own record</summary>
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        if (ResultRecorder.UserIdOf(User) is not { } userId)
        {
            return Unauthorized("Log in to see your record.");
        }

        try
        {
            var connectionString = configuration.GetConnectionString("DefaultConnection")!;
            var wins = await results.GetWinsAsync(userId, connectionString);
            var played = (await results.GetAsync(userId, connectionString))
                .Select(row => new PlayedGame(row.GameName, row.Won, row.Moves, row.DailyDate, row.PlayedOn)).ToList();
            var earlier = wins.ToDictionary(game => game.Key, game => Math.Max(game.Value - played.Count(result => result.Won && result.Game == game.Key), 0));
            return Ok(new PlayerStats([.. wins.Keys], played, earlier, DateOnly.FromDateTime(DateTime.Now)));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to load a player's record");
            return StatusCode(500, "Your record isn't available right now.");
        }
    }
}
