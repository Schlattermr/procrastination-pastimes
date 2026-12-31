using System.Security.Claims;
using Accessors;

namespace BackendAPI;

// Saves wins to the leaderboard for logged-in players
public class WinRecorder(LeaderboardAccessor leaderboard, IConfiguration configuration, ILogger<WinRecorder> logger)
{
    public async Task RecordAsync(ClaimsPrincipal user, string gameName)
    {
        if (!int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return; // Guests aren't on the leaderboard
        }

        try
        {
            await leaderboard.RecordWinAsync(userId, gameName, configuration.GetConnectionString("DefaultConnection")!);
        }
        catch (Exception ex)
        {
            // The player still won, so don't fail the request
            logger.LogError(ex, "Failed to record a {Game} win", gameName);
        }
    }
}
