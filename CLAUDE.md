# Procrastination Pastimes

Card games (Solitaire for one player; Crazy Eights, Standoff, Memory Match, Blackjack, Hearts, Poker and Video Poker for several): ASP.NET Core API on .NET 11, React 19 + Vite frontend, SQL Server LocalDB.

## Commands

Run from the repo root unless noted.

- API: `dotnet run --project Backend/BackendAPI/BackendAPI.csproj` (http://localhost:5013)
- Frontend: `npm start` in `Frontend/` (http://localhost:3000)
- Share on the local network: `npm run lan` in `Frontend/` (serves the built app, not the source)
- Backend tests: `dotnet test Backend/UnitTests/UnitTests.csproj`
- Frontend tests: `npm test -- --run` in `Frontend/` (plain `npm test` stays in watch mode)
- Build everything: `dotnet build ProcrastinationPastimes.sln`, and `npm run build` in `Frontend/`

Stop a running API before building the solution; it locks its own output files.

## Layout

- `Backend/BackendAPI`: controllers, DTOs, startup (`Program.cs`)
- `Backend/Managers`: keeps games in progress in memory (`GameManager<T>` for the one-player games; `RoomManager<T>` and `GameRoom<T>` for the lobbies, seats and computer turns of the room games, which are the ones for several players)
- `Backend/Engines`: game rules and models, no I/O; covered by `Backend/UnitTests`. The `...Game` classes are the entry points. Room games implement `ITableGame`, whose `MinSeats` and `MaxSeats` must match `seats` in `games.js`
- `Backend/Accessors`: all SQL, using parameterized queries through `DatabaseUtilities`
- `Backend/BackendAPI/GameSaver.cs`: copies games in progress and logins to the `SavedGames` table every 2 seconds and loads them at startup. `Managers/Snapshot.cs` turns a game into bytes by copying its fields, so rules classes need nothing extra; it handles simple values, arrays, lists and the project's own classes. Mark a field `[NonSerialized]` to leave it out
- `Backend/Engines/DailyDeal.cs` (Solitaire deal of the day, checked to be winnable) and `PlayerStats.cs` (streaks and achievements, worked out from the `GameResults` table)
- `Backend/View`: leftover MVC project, not used by the React app
- `Frontend/src/components`: one component per page, plus `PlayingCard`
- `Backend/BackendAPI/Controllers/RoomController.cs` and `Frontend/src/components/RoomGame.jsx`: menu, lobby and seats shared by the room games
- `Frontend/src/useGame.js` (one-player games) and `useRoom.js` (room games, polls every second in multiplayer; `useReveal` keeps a finished round on screen for a moment): all server requests go through `api.js`
- `Frontend/src/components/Invite.jsx`: invite link and QR code. `/network-address` in `vite.config.js` tells it the address other devices can reach
- `Frontend/src/components/Progress.jsx`: the record page, and what a player earned after a game
- `Frontend/src/components/Failure.jsx`: catches a page that crashes, so the rest of the site stays. `Close.jsx`: the close button (and Escape) of the pages on top of the arcade, such as the login and the record
- `Frontend/src/components/Rules.jsx`: the rules card of every game, opened from the machine and the homepage. Keep it in step with the engines
- `Frontend/src/components/Cabinet.jsx`: the arcade machine every game is played on (marquee, screen, control panel); put a player's moves in `controls`. `games.js` lists the machines, and `app.css` holds the design tokens and each machine's colors
- `Frontend/src/arcade/`: the 3D room (three.js, loaded separately from the rest). `room.js` has the lights, camera positions and drawing loop, `cabinet.js` the machines, `textures.js` everything printed on them, `screen.js` the moving pictures on their screens. `bake.js` joins all meshes that never change; mark a mesh `userData.live` if it has to stay separate. A new machine needs a spot in `SPOTS`; neighbors share their lights, because every light slows down every pixel. `Arcade.jsx` shows it behind every page and flies the camera when the route changes; `ArcadeTour.jsx` is the homepage on top of it, where the sideways scroll position moves the camera and the first stop pans towards the pointer. The room stops drawing during a game or while a rules card is open
- `Frontend/src/settings.js` holds the player's settings (`components/Settings.jsx` is the screen) and puts them on `<html>` as classes for `app.css`. Use `isCalm()` and `.calm` for reduced motion, not the media query, and never lower the room's resolution below `QUALITIES`: it looks grainy
- Without WebGL or a graphics chip the homepage is `FlatFloor` in `Homepage.jsx`; keep both working. The tests run without WebGL
- `Frontend/src/useCardFlow.js` animates cards that move, turn over or are dealt; `PageFlow.jsx` has `FlowLink` for links between pages, which zooms between the flat floor and a game; `sound.js` makes the sounds and `music.js` the two tunes, which are written there as notes; no audio files
- `Database/schema.sql`: schema and seed data; not safe to run twice. `Database/updates.sql`: later changes, run after it; every statement must be safe to run again. Neither names a database; pass it with `sqlcmd -d`
- `README.md`: what the project is and how to run it, with pictures in `docs/screenshots`. Keep its table of games in step with `games.js`
- `.github/workflows/checks.yml`: tests, builds and vulnerability checks on every push, on Linux, so paths are case-sensitive there. Pin actions to a commit

## Rules

- Never commit credentials. The connection string is `ConnectionStrings:DefaultConnection`, from .NET user secrets or the `ConnectionStrings__DefaultConnection` environment variable. The API won't start without it.
- The browser calls `/api` on port 3000, and Vite passes it on to the API at 5013. Don't bind the API itself to the network.
- Take the user's identity from the session cookie (`User.Identity`), never from the request body. Seats in room games are separate: each browser window holds a secret seat id, so one browser can fill several seats. Never send a seat id to other players.
- Game rules run on the server, which also records wins (`ResultRecorder`). The browser only sends moves, and never receives hidden cards.
- A login only works while its id is in `LoginSessions` (in memory; only hashes of the ids are saved). Registering rejects the passwords in `common-passwords.txt`; the register page lists the rules of `RegisterDto`, so change them together.
- Vite sends the pages' security headers (`vite.config.js`). `npm run lan` has a strict content security policy: anything loaded from another site has to be added there.
- Don't return exception messages to clients; log them with `ILogger`.
- Files containing JSX must end in `.jsx`, or the Vite build fails.
- Keep `Microsoft.Data.SqlClient` on the major version that EF Core's SqlServer package depends on.
- New NuGet packages restore through the repo's `nuget.config`. Commit the `packages.lock.json` files with them; if a restore fails with NU1403, a package's contents changed, so find out why instead of deleting the lock file.
- Install frontend packages with `npm ci`; use `npm install` only to add or update one.
- Pin MCP servers and other tools that Claude runs to an exact version, never `@latest`. Treat changes to `.claude/` as code: review them.

## Gotchas

- When a room game is over, nobody is next: `game.turn` is null, so don't look up a name with it.
- Blackjack and Video Poker are two games each: solo (`BlackjackGame`, `VideoPokerGame`) has a goal of 1,000 chips and is an ordinary one-player game, and multiplayer (`BlackjackTable`, `VideoPokerTable`) is a room game of ten rounds without a goal. The tables pass no game name to `RoomController`, so they have no solo rooms and never record results. In `RoomGame.jsx`, `Solo` and `api` connect the two.
- A new game needs a row in the `Games` table, added in `Database/updates.sql`, or its results aren't saved.
- Of the room games, only solo games count for the leaderboard and a player's record, since anyone could win multiplayer against their own windows.
- Players of room games who leave, or aren't heard from for 2 minutes, are played by the computer.
- Changing the fields of a game class drops the saved games of that kind at the next start; the frontend then starts a new one. Without the `SavedGames` table games still work, but don't survive a restart. Guests can play, but only logged-in players' wins are saved.
- Standoff is a variation on War in which players choose their cards. Its rules are described on `StandoffGame` and on its rules card (`Rules.jsx`).
- `TestUser1` and `TestUser2` are seed rows without real password hashes, so they can't log in.
- Per IP address and minute: 20 login/register requests and 30 new or joined games.
- `obj/project.assets.json` and `obj/project.nuget.cache` files are tracked and change on restore; leave them out of commits unless packages changed.
