using System.Security.Claims;
using Accessors;
using BackendAPI.Controllers;
using Microsoft.Extensions.Caching.Memory;

namespace BackendAPI.Services;

// Saves finished games for logged-in players: wins to the leaderboard, and every result to the player's own record
public class ResultRecorder(LeaderboardAccessor leaderboard, ResultAccessor results, IMemoryCache cache, IConfiguration configuration, ILogger<ResultRecorder> logger)
{
    public static int? UserIdOf(ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ? userId : null;

    public async Task RecordAsync(ClaimsPrincipal user, string gameName, bool won, int? moves = null, DateOnly? daily = null)
    {
        if (UserIdOf(user) is not { } userId)
        {
            return; // Guests aren't on the leaderboard
        }

        var connectionString = configuration.GetConnectionString("DefaultConnection")!;
        try
        {
            // The game is over either way, so a problem here must not fail the request
            if (won)
            {
                await leaderboard.RecordWinAsync(userId, gameName, connectionString);
                cache.Remove(LeaderboardController.CacheKey);
            }
            await results.AddAsync(userId, new ResultRow(gameName, won, moves, daily, DateOnly.FromDateTime(DateTime.Now)), connectionString);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to record a {Game} result", gameName);
        }
    }
}
