using Microsoft.AspNetCore.HttpOverrides;
using Accessors;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Security.Claims;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// The database, which is one file. DatabaseFile, such as an environment variable, can put it somewhere else.
builder.Services.AddSingleton(_ => new Database(builder.Configuration["DatabaseFile"] is { Length: > 0 } file ? file : Database.DefaultFile));
builder.Services.AddScoped<UserAccessor>();
builder.Services.AddScoped<LeaderboardAccessor>();
builder.Services.AddScoped<ResultRecorder>();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<ResultAccessor>();
builder.Services.AddSingleton<SavedGameAccessor>();

// Games in progress are kept in memory, and GameSaver copies them to the database.
AddPersistent(new GameManager<SolitaireGame>());
AddPersistent(new GameManager<BlackjackGame>());
AddPersistent(new GameManager<VideoPokerGame>());
AddPersistent(new GameManager<MinesweeperGame>());
AddPersistent(new GameManager<TwentyFortyEightGame>());
AddPersistent(new RoomManager<StandoffGame>());
AddPersistent(new RoomManager<PokerGame>());
AddPersistent(new RoomManager<CrazyEightsGame>());
AddPersistent(new RoomManager<HeartsGame>());
AddPersistent(new RoomManager<AndersonUnoGame>());
AddPersistent(new RoomManager<MemoryGame>());
AddPersistent(new RoomManager<BlackjackTable>());
AddPersistent(new RoomManager<VideoPokerTable>());
AddPersistent(new RoomManager<ConnectFourGame>());
AddPersistent(new RoomManager<CheckersGame>());
AddPersistent(new RoomManager<BattleshipGame>());
AddPersistent(new RoomManager<DominoesGame>());
AddPersistent(new RoomManager<AllFivesGame>());
AddPersistent(new RoomManager<MexicanTrainGame>());
AddPersistent(new RoomManager<FortyTwoGame>());
AddPersistent(new RoomManager<JuryGame>());
AddPersistent(new RoomManager<ControlRoomGame>());
AddPersistent(new RoomManager<ScavengerGame>());
AddPersistent(new RoomManager<VolumeGame>());
AddPersistent(new RoomManager<FridgeGame>());
AddPersistent(new GameManager<BabyGame>());
builder.Services.AddHostedService<GameSaver>();

void AddPersistent<T>(T store) where T : class, IPersistent
{
    builder.Services.AddSingleton(store);
    builder.Services.AddSingleton<IPersistent>(store);
}

// Session cookie issued at login. It stops working at logout, even if someone copied it.
AddPersistent(new LoginSessions(TimeProvider.System));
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

var database = app.Services.GetRequiredService<Database>();
await database.CreateAsync();
app.Logger.LogInformation("The database is {File}", database.File);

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

await app.RunAsync(); // Run the application.
