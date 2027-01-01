using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Accessors;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LeaderboardController : ControllerBase
{
    /// <summary>Every visit of the homepage asks for it, so it's kept for a moment. ResultRecorder drops it after a win.</summary>
    public const string CacheKey = "leaderboard";
    private static readonly TimeSpan CacheTime = TimeSpan.FromSeconds(10);

    private readonly IMemoryCache _cache;
    private readonly LeaderboardAccessor _leaderboardAccessor;
    private readonly ILogger<LeaderboardController> _logger;
    private readonly string _connectionString;

    public LeaderboardController(LeaderboardAccessor leaderboardAccessor, IMemoryCache cache, IConfiguration configuration, ILogger<LeaderboardController> logger)
    {
        _leaderboardAccessor = leaderboardAccessor;
        _cache = cache;
        _logger = logger;
        _connectionString = configuration.GetConnectionString("DefaultConnection")!; // checked at startup
    }

    [HttpGet]
    public async Task<IActionResult> GetLeaderboardData()
    {
        try
        {
            // Get top 5 leaderboard usernames and wins in descending order
            var leaderboardData = await _cache.GetOrCreateAsync(CacheKey, entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = CacheTime;
                return _leaderboardAccessor.GrabLeaderboardDataAsync(_connectionString);
            });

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
