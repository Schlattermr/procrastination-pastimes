using BackendAPI.Data; // Import the namespace for AppDBContext
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Accessors;
using BackendAPI;
using Engines;
using Managers;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Security.Claims;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// The connection string holds credentials, so it must come from user secrets or an environment variable (see README).
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrEmpty(connectionString))
{
    throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured. See README for setup.");
}

builder.Services.AddDbContext<AppDBContext>(options => options.UseSqlServer(connectionString));

// Register UserAccessor as a scoped service.
builder.Services.AddScoped<UserAccessor>();
builder.Services.AddScoped<LeaderboardAccessor>();
builder.Services.AddScoped<WinRecorder>();

// Games in progress are kept in memory.
builder.Services.AddSingleton<GameManager<SolitaireGame>>();
builder.Services.AddSingleton<GameManager<BlackjackGame>>();
builder.Services.AddSingleton<RoomManager<StandoffGame>>();
builder.Services.AddSingleton<RoomManager<PokerGame>>();

// Session cookie issued at login. It stops working at logout, even if someone copied it.
builder.Services.AddSingleton(new LoginSessions(TimeProvider.System));
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.ExpireTimeSpan = LoginSessions.IdleLimit;
        options.Events.OnValidatePrincipal = context =>
        {
            var sessions = context.HttpContext.RequestServices.GetRequiredService<LoginSessions>();
            if (!sessions.Use(context.Principal?.FindFirstValue(ClaimTypes.Sid)))
            {
                context.RejectPrincipal();
            }
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization();

// The frontend's proxy runs on this computer; get the player's real address from it.
builder.Services.Configure<ForwardedHeadersOptions>(options => options.ForwardedHeaders = ForwardedHeaders.XForwardedFor);

// Per IP address and minute: 20 login/register requests to slow down password guessing, and 30 new games.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", context => PerIpAddress(context, 20));
    options.AddPolicy("newGame", context => PerIpAddress(context, 30));

    static RateLimitPartition<string> PerIpAddress(HttpContext context, int limit) =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = TimeSpan.FromMinutes(1) });
});

// Add CORS policy to allow requests from React frontend.
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp", policy =>
    {
        policy.WithOrigins("http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials(); // Required for the session cookie
    });
});

var app = builder.Build();

app.UseForwardedHeaders();

// Apply the CORS policy.
app.UseCors("AllowReactApp");

// Middleware pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}
app.UseHttpsRedirection(); // Redirect HTTP to HTTPS.
app.UseAuthentication();   // Identify the user from the session cookie.
app.UseAuthorization();    // Enable authorization for protected endpoints.
app.UseRateLimiter();
app.MapControllers();      // Map API controllers to endpoints.

app.Run(); // Run the application.
