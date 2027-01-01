using System.Security.Claims;
using Accessors;
using BackendAPI.DTOs;
using BackendAPI.Services;
using Managers;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    // Verified against when the user doesn't exist, so response time doesn't reveal which usernames are real
    private static readonly string DummyHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString());

    private readonly UserAccessor _userAccessor;
    private readonly LoginSessions _sessions;
    private readonly IMemoryCache _cache;
    private readonly ILogger<AuthController> _logger;
    private readonly string _connectionString;

    public AuthController(UserAccessor userAccessor, LoginSessions sessions, IMemoryCache cache, IConfiguration configuration, ILogger<AuthController> logger)
    {
        _userAccessor = userAccessor;
        _sessions = sessions;
        _cache = cache;
        _logger = logger;
        _connectionString = configuration.GetConnectionString("DefaultConnection")!; // checked at startup
    }

    // Endpoint for user registration
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        try
        {
            // Hash the password using bcrypt
            var hashedPassword = BCrypt.Net.BCrypt.HashPassword(dto.Password);

            // Add user to database, unless the username is taken
            if (!await _userAccessor.AddNewUserAsync(dto.Username, hashedPassword, _connectionString))
            {
                return BadRequest("Username already exists.");
            }

            return Ok("User registered successfully.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during registration");
            return StatusCode(500, "An internal error occurred during registration.");
        }
    }

    // Endpoint for user login
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        try
        {
            var user = await _userAccessor.FindAsync(dto.Username, _connectionString);
            var passwordHash = user == null ? null : await _userAccessor.GetPasswordHashAsync(user.UserId, _connectionString);

            var isPasswordValid = VerifyPassword(dto.Password, passwordHash ?? DummyHash);
            if (passwordHash == null || !isPasswordValid)
            {
                _logger.LogWarning("Failed login attempt from {RemoteIp}", HttpContext.Connection.RemoteIpAddress);
                return Unauthorized("Invalid username or password.");
            }

            // Logging in again replaces this browser's previous login
            _sessions.End(User.FindFirstValue(ClaimTypes.Sid));

            // Issue the session cookie that identifies this user on later requests
            var identity = new ClaimsIdentity(
                [
                    new Claim(ClaimTypes.NameIdentifier, user!.UserId.ToString()),
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Sid, _sessions.Create(user.UserId))
                ],
                CookieAuthenticationDefaults.AuthenticationScheme);
            await HttpContext.SignInAsync(new ClaimsPrincipal(identity));

            return Ok(new { username = user.Username });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during login");
            return StatusCode(500, "An internal error occurred during login.");
        }
    }

    // Lets the frontend know who is logged in; username is null for guests
    [HttpGet("me")]
    [DisableRateLimiting]
    public IActionResult Me()
    {
        return Ok(new { username = User.Identity?.Name });
    }

    [HttpPost("logout")]
    [DisableRateLimiting]
    public async Task<IActionResult> Logout()
    {
        _sessions.End(User.FindFirstValue(ClaimTypes.Sid));
        await HttpContext.SignOutAsync();
        return Ok("Logged out.");
    }

    // Deletes the account of whoever is logged in. The password makes sure it's them, and not someone who found their computer.
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(PasswordDto dto)
    {
        if (ResultRecorder.UserIdOf(User) is not { } userId)
        {
            return Unauthorized("Log in to delete your account.");
        }

        try
        {
            var passwordHash = await _userAccessor.GetPasswordHashAsync(userId, _connectionString);
            if (passwordHash == null || !VerifyPassword(dto.Password, passwordHash))
            {
                _logger.LogWarning("Wrong password for deleting an account from {RemoteIp}", HttpContext.Connection.RemoteIpAddress);
                return BadRequest("That's not your password.");
            }

            await _userAccessor.DeleteAsync(userId, _connectionString);
            _sessions.EndAll(userId);
            _cache.Remove(LeaderboardController.CacheKey);
            await HttpContext.SignOutAsync();
            return Ok("Account deleted.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error while deleting an account");
            return StatusCode(500, "Your account couldn't be deleted. Please try again.");
        }
    }

    private static bool VerifyPassword(string password, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
        catch (BCrypt.Net.SaltParseException)
        {
            return false; // Stored value isn't a bcrypt hash (e.g. the seeded test users)
        }
    }
}
