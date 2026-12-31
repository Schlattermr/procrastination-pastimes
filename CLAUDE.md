# CardGameApp

Web card games (War, Solitaire): ASP.NET Core API on .NET 11, React 19 + Vite frontend, SQL Server LocalDB.

## Commands

Run from the repo root unless noted.

- API: `dotnet run --project Backend/BackendAPI/BackendAPI.csproj` (http://localhost:5013)
- Frontend: `npm start` in `frontend/` (http://localhost:3000)
- Backend tests: `dotnet test Backend/UnitTests/UnitTests.csproj`
- Frontend tests: `npm test -- --run` in `frontend/` (plain `npm test` stays in watch mode)
- Build everything: `dotnet build CardGameApp.sln`, and `npm run build` in `frontend/`

Stop a running API before building the solution; it locks its own output files.

## Layout

- `Backend/BackendAPI`: controllers, DTOs, startup (`Program.cs`)
- `Backend/Managers`: coordinates the engines, e.g. dealing a deck
- `Backend/Engines`: game rules and models, no I/O; covered by `Backend/UnitTests`
- `Backend/Accessors`: all SQL, using parameterized queries through `DatabaseUtilities`
- `Backend/View`: leftover MVC project, not used by the React app
- `frontend/src/components`: one component per page
- `csce361.sql`: schema and seed data; not safe to run twice

Git tracks both `Backend/` and `backend/` paths. They are the same folder on Windows; don't try to "fix" the casing in passing.

## Rules

- Never commit credentials. The connection string is `ConnectionStrings:DefaultConnection`, from .NET user secrets or the `ConnectionStrings__DefaultConnection` environment variable. The API won't start without it.
- Keep the frontend on port 3000; the API's CORS policy allows only that origin.
- Take the user's identity from the session cookie (`User.Identity`), never from the request body. Frontend calls that need it must set `credentials: "include"`.
- Don't return exception messages to clients; log them with `ILogger`.
- Files containing JSX must end in `.jsx`, or the Vite build fails.
- Keep `Microsoft.Data.SqlClient` on the major version that EF Core's SqlServer package depends on.
- New NuGet packages restore through the repo's `nuget.config`.

## Gotchas

- The waiting room is in memory: it holds at most 6 players, War starts at exactly 6, and restarting the API is the only way to empty it.
- `TestUser1` and `TestUser2` are seed rows without real password hashes, so they can't log in.
- Login and register share a limit of 20 requests per minute per IP address.
- `obj/project.assets.json` and `obj/project.nuget.cache` files are tracked and change on restore; leave them out of commits unless packages changed.
