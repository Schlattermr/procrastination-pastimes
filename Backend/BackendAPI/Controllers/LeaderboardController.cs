using Microsoft.AspNetCore.Mvc;
using Accessors;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LeaderboardController : ControllerBase
{
    private readonly LeaderboardAccessor _leaderboardAccessor;
    private readonly ILogger<LeaderboardController> _logger;
    private readonly string _connectionString;

    public LeaderboardController(LeaderboardAccessor leaderboardAccessor, IConfiguration configuration, ILogger<LeaderboardController> logger)
    {
        _leaderboardAccessor = leaderboardAccessor;
        _logger = logger;
        _connectionString = configuration.GetConnectionString("DefaultConnection")!; // checked at startup
    }

    [HttpGet]
    public async Task<IActionResult> GetLeaderboardData()
    {
        try
        {
            // Get top 5 leaderboard usernames and wins in descending order
            var leaderboardData = await _leaderboardAccessor.GrabLeaderboardDataAsync(_connectionString);

            return Ok(leaderboardData);
        }
        catch (Exception ex)
        {
            // Log the details, but don't expose database errors to the client
            _logger.LogError(ex, "Failed to load leaderboard");
            return StatusCode(500, "Failed to load leaderboard.");
        }
    }
}
