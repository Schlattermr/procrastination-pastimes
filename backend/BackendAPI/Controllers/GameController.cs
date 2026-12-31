using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Collections.Concurrent;
using Engines;
using Managers;

namespace BackendAPI.Controllers
{
    [ApiController]
    [Route("api/game")]
    public class GameController : ControllerBase
    {
        private const int MaxPlayers = 6;
        private static readonly Lock JoinLock = new();
        private static readonly ConcurrentDictionary<string, bool> LoggedInUsers = new ConcurrentDictionary<string, bool>();

        [HttpGet("players")]
        public IActionResult GetLoggedInPlayers()
        {
            var players = LoggedInUsers.Keys.Select(username => new { Username = username }).ToList();
            return Ok(players);
        }

        // Adds the logged-in user. The name comes from the session cookie so users can't join as someone else.
        [Authorize]
        [HttpPost("addPlayer")]
        public IActionResult AddLoggedInPlayer()
        {
            var username = User.Identity!.Name!;

            lock (JoinLock)
            {
                if (LoggedInUsers.ContainsKey(username))
                {
                    return Conflict("User is already logged in.");
                }

                if (LoggedInUsers.Count >= MaxPlayers)
                {
                    return BadRequest("The waiting room is full.");
                }

                LoggedInUsers[username] = true;
            }

            return Ok($"User '{username}' added to the waiting room.");
        }

        [Authorize]
        [HttpPost("initialize")]
        public IActionResult InitializeGame([FromBody] List<string> playerNames)
        {
            if (!IsValidPlayerList(playerNames))
            {
                return BadRequest($"Between 1 and {MaxPlayers} unique player names are required to initialize the game.");
            }
            try
            {
                DeckManager deckManager = new DeckManager();
                Dictionary<string, List<Card>> distributedDeck = deckManager.InitializeAndDistributeDeck(playerNames);

                return Ok(distributedDeck); 
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to initialize game: {ex.Message}");
                return StatusCode(500, "An error occurred while initializing the game.");
            }
        }

        [Authorize]
        [HttpPost("reset")]
        public IActionResult ResetGame([FromBody] List<string> playerNames)
        {
            if (!IsValidPlayerList(playerNames))
            {
                return BadRequest($"Between 1 and {MaxPlayers} unique player names are required to reset the game.");
            }

            try
            {
                DeckManager deckManager = new DeckManager();
                Dictionary<string, List<Card>> newDeck = deckManager.InitializeAndDistributeDeck(playerNames);

                Console.WriteLine("[INFO] Game has been reset.");
                return Ok(newDeck); 
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to reset game: {ex.Message}");
                return StatusCode(500, "An error occurred while resetting the game.");
            }
        }

        private static bool IsValidPlayerList(List<string>? names) =>
            names is { Count: > 0 and <= MaxPlayers }
            && names.All(name => !string.IsNullOrWhiteSpace(name) && name.Length <= 50)
            && names.Distinct().Count() == names.Count;

        [HttpGet("test")]
        public IActionResult TestDeckManager()
        {
            DeckManager manager = new DeckManager();
            manager.Test();
            return Ok("DeckManager test passed.");
        }
    }
}
