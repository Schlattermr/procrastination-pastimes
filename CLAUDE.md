# CardGameApp

Card games (Solitaire and Blackjack for one player; Standoff and Poker for 1 to 6 people): ASP.NET Core API on .NET 11, React 19 + Vite frontend, SQL Server LocalDB.

## Commands

Run from the repo root unless noted.

- API: `dotnet run --project Backend/BackendAPI/BackendAPI.csproj` (http://localhost:5013)
- Frontend: `npm start` in `Frontend/` (http://localhost:3000)
- Share on the local network: `npm run lan` in `Frontend/` (serves the built app, not the source)
- Backend tests: `dotnet test Backend/UnitTests/UnitTests.csproj`
- Frontend tests: `npm test -- --run` in `Frontend/` (plain `npm test` stays in watch mode)
- Build everything: `dotnet build CardGameApp.sln`, and `npm run build` in `Frontend/`

Stop a running API before building the solution; it locks its own output files.

## Layout

- `Backend/BackendAPI`: controllers, DTOs, startup (`Program.cs`)
- `Backend/Managers`: keeps games in progress in memory (`GameManager<T>` for Solitaire and Blackjack; `RoomManager<T>` and `GameRoom<T>` for the lobbies, seats and computer turns of Standoff and Poker)
- `Backend/Engines`: game rules and models, no I/O; covered by `Backend/UnitTests`. `SolitaireGame`, `BlackjackGame`, `StandoffGame` and `PokerGame` are the entry points. Games with several players implement `ITableGame`
- `Backend/Accessors`: all SQL, using parameterized queries through `DatabaseUtilities`
- `Backend/View`: leftover MVC project, not used by the React app
- `Frontend/src/components`: one component per page, plus `PlayingCard`
- `Backend/BackendAPI/Controllers/RoomController.cs` and `Frontend/src/components/RoomGame.jsx`: menu, lobby and seats shared by Standoff and Poker
- `Frontend/src/useGame.js` (one-player games) and `useRoom.js` (Standoff and Poker, polls every second in multiplayer): all server requests go through `api.js`
- `Frontend/src/components/Rules.jsx`: the rules card of every game, opened from the machine and the homepage. Keep it in step with the engines
- `Frontend/src/components/Cabinet.jsx`: the arcade machine every game is played on (marquee, screen, control panel); put a player's moves in `controls`. `games.js` lists the machines, and `app.css` holds the design tokens and each machine's colors
- `Frontend/src/arcade/`: the 3D room (three.js, loaded separately from the rest). `room.js` has the lights, camera positions and drawing loop, `cabinet.js` the machines, `textures.js` everything printed on them, `screen.js` the moving pictures on their screens. `bake.js` joins all meshes that never change; mark a mesh `userData.live` if it has to stay separate. `Arcade.jsx` shows it behind every page and flies the camera when the route changes; `ArcadeTour.jsx` is the homepage on top of it, where the sideways scroll position moves the camera. The room stops drawing during a game or while a rules card is open
- Without WebGL or a graphics chip the homepage is `FlatFloor` in `Homepage.jsx`; keep both working. The tests run without WebGL
- `Frontend/src/useCardFlow.js` animates cards that move, turn over or are dealt; `PageFlow.jsx` has `FlowLink` for links between pages, which zooms between the flat floor and a game; `sound.js` makes the sounds, off by default
- `csce361.sql`: schema and seed data; not safe to run twice

## Rules

- Never commit credentials. The connection string is `ConnectionStrings:DefaultConnection`, from .NET user secrets or the `ConnectionStrings__DefaultConnection` environment variable. The API won't start without it.
- The browser calls `/api` on port 3000, and Vite passes it on to the API at 5013. Don't bind the API itself to the network.
- Take the user's identity from the session cookie (`User.Identity`), never from the request body. Standoff and Poker seats are separate: each browser window holds a secret seat id, so one browser can fill several seats. Never send a seat id to other players.
- Game rules run on the server, which also records wins (`WinRecorder`). The browser only sends moves, and never receives hidden cards.
- A login only works while its id is in `LoginSessions` (in memory, so restarting the API logs everyone out). Registering rejects the passwords in `common-passwords.txt`.
- Vite sends the pages' security headers (`vite.config.js`). `npm run lan` has a strict content security policy: anything loaded from another site has to be added there.
- Don't return exception messages to clients; log them with `ILogger`.
- Files containing JSX must end in `.jsx`, or the Vite build fails.
- Keep `Microsoft.Data.SqlClient` on the major version that EF Core's SqlServer package depends on.
- New NuGet packages restore through the repo's `nuget.config`. Commit the `packages.lock.json` files with them; if a restore fails with NU1403, a package's contents changed, so find out why instead of deleting the lock file.
- Install frontend packages with `npm ci`; use `npm install` only to add or update one.
- Pin MCP servers and other tools that Claude runs to an exact version, never `@latest`. Treat changes to `.claude/` as code: review them.

## Gotchas

- A new game needs a row in the `Games` table, in `csce361.sql` and in existing databases, or its wins aren't saved.
- Only solo Standoff and Poker wins count for the leaderboard, since anyone could win multiplayer against their own windows.
- Standoff and Poker players who leave, or aren't heard from for 2 minutes, are played by the computer.
- Games in progress are lost when the API restarts; the frontend then starts a new one. Guests can play, but only logged-in players' wins are saved.
- Standoff is a variation on War in which players choose their cards. Its rules are described on `StandoffGame` and on its rules card (`Rules.jsx`).
- `TestUser1` and `TestUser2` are seed rows without real password hashes, so they can't log in.
- Per IP address and minute: 20 login/register requests and 30 new or joined games.
- `obj/project.assets.json` and `obj/project.nuget.cache` files are tracked and change on restore; leave them out of commits unless packages changed.
