using BackendAPI.Data; // Import the namespace for AppDBContext
using Microsoft.EntityFrameworkCore;
using Accessors;
using Microsoft.AspNetCore.Authentication.Cookies;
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

// Session cookie issued at login.
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
    });
builder.Services.AddAuthorization();

// Slow down password guessing: 20 login/register requests per minute per IP address.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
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
