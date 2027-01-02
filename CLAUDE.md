# Procrastination Pastimes

An arcade with five rooms: cards (Solitaire for one player; Crazy Eights, Standoff, Memory Match, Hearts and Anderson UNO for several), a casino with play chips (Blackjack, Poker and Video Poker), board games (Connect 4, Checkers and Battleship for two; Minesweeper and 2048 for one), dominoes (Dominoes, All Fives, Mexican Train and 42) and a party room for people in the same house (The Jury, Control Room, Scavenger Hunt, Volume Knob, Where's the Fridge? and The Baby): ASP.NET Core API on .NET 11, React 19 + Vite frontend, SQLite.

## Commands

Run from the repo root unless noted.

- API: `dotnet run --project Backend/BackendAPI/BackendAPI.csproj` (http://localhost:5013)
- Frontend: `npm start` in `Frontend/` (http://localhost:3000)
- Share on the local network: `npm run lan` in `Frontend/` (serves the built app, not the source, to other devices at port 3443 over HTTPS)
- Backend tests: `dotnet test Backend/UnitTests/UnitTests.csproj`
- Frontend tests: `npm test -- --run` in `Frontend/` (plain `npm test` stays in watch mode)
- Browser tests: `npm run e2e` in `Frontend/`. Needs Chrome (or `CHROMIUM_PATH`), and nothing else on ports 3000 and 5013. Uses a database of its own (`playwright.config.js`)
- Build everything: `dotnet build ProcrastinationPastimes.sln`, and `npm run build` in `Frontend/`

Stop a running API before building the solution; it locks its own output files.

## Layout

- `Backend/BackendAPI`: controllers, DTOs, startup (`Program.cs`)
- `Backend/Managers`: keeps games in progress in memory (`GameManager<T>` for the one-player games; `RoomManager<T>` and `GameRoom<T>` for the lobbies, seats and computer turns of the room games, which are the ones for several players)
- `Backend/Engines`: game rules and models, no I/O; covered by `Backend/UnitTests`. The `...Game` classes are the entry points. Cards, Solitaire, Blackjack, the poker games, `Boards`, `Dominoes` and `Party` have their own folders, but everything is in the `Engines` namespace. Room games implement `ITableGame`, whose `MinSeats` and `MaxSeats` must match `seats` in `games/catalog.js`
- `Backend/Accessors`: all SQL, using parameterized queries through `Database`, which opens the SQLite file and lets one thing write at a time
- `Backend/BackendAPI/Services/GameSaver.cs`: copies games in progress and logins to the `SavedGames` table every 2 seconds and loads them at startup. `Managers/Snapshot.cs` turns a game into bytes by copying its fields, so rules classes need nothing extra; it handles simple values, arrays, lists and the project's own classes. Mark a field `[NonSerialized]` to leave it out
- `Backend/Engines/Solitaire/DailyDeal.cs` (Solitaire deal of the day, checked to be winnable) and `PlayerStats.cs` (streaks and achievements, worked out from the `GameResults` table)
- `Frontend/src`: `games` has every game (`cards`, `boards`, `dominoes`, `party`) and what they share (`shared`), `pages` the homepage, login and record, `components` the parts used all over, `hooks`, `audio`, and `arcade` for the 3D room
- `Backend/BackendAPI/Controllers/RoomController.cs` and `Frontend/src/games/shared/RoomGame.jsx`: menu, lobby and seats shared by the room games
- `Frontend/src/hooks/useGame.js` (one-player games) and `useRoom.js` (room games, polls every second in multiplayer; `useReveal` keeps a finished round on screen for a moment): all server requests go through `api.js`
- `Frontend/src/games/shared/Invite.jsx`: invite link and QR code. `/network-address` in `vite.config.js` tells it the address other devices can reach
- `Frontend/src/hooks/sensors.js`: the phone's camera, microphone, motion sensors, vibration and wake lock, for the party games; `games/party/Sensor.jsx` is the button that asks for them. Browsers only allow them on HTTPS or localhost, which is why `npm run lan` shares the site over HTTPS with a certificate of its own (`vite.config.js`)
- `Frontend/src/pages/RecordPage.jsx`: the record page, and what a player earned after a game
- `Frontend/src/components/Featured.jsx`: the poster for Anderson UNO on both homepages
- `Frontend/src/components/Failure.jsx`: catches a page that crashes, so the rest of the site stays. `Close.jsx`: the close button (and Escape) of the pages on top of the arcade, such as the login and the record
- `Frontend/src/games/shared/Rules.jsx`: the rules card of every game, opened from the machine and the homepage. Keep it in step with the engines
- `Frontend/src/games/shared/Cabinet.jsx`: the arcade machine every game is played on (marquee, screen, control panel); put a player's moves in `controls`. `games/catalog.js` lists the rooms and their machines (`ROOMS`; `Picture.jsx` and `textures.js` draw what `cards` says is on their screens), and `app.css` holds the design tokens and each machine's colors
- `Frontend/src/arcade/`: the 3D room (three.js, loaded separately from the rest). `room.js` has the lights, camera positions and drawing loop, `cabinet.js` the machines, `textures.js` everything printed on them, `screen.js` the moving pictures on their screens. `bake.js` joins all meshes that never change; mark a mesh `userData.live` if it has to stay separate. A room of machines is a row, built when it is first entered, and only one is visible; `spotAt` places its machines, so a new one only needs an entry in the catalog. All rows use the same lights, and neighbors share their lights, because every light slows down every pixel. `Arcade.jsx` shows it behind every page and flies the camera when the route changes; `ArcadeTour.jsx` is the homepage on top of it, where the sideways scroll position moves the camera and the first stop pans towards the pointer. The room stops drawing during a game or while a rules card is open
- `Frontend/src/settings.js` holds the player's settings (`components/Settings.jsx` is the screen) and puts them on `<html>` as classes for `app.css`. Use `isCalm()` and `.calm` for reduced motion, not the media query, and never lower the room's resolution below `QUALITIES`: it looks grainy
- Without WebGL or a graphics chip the homepage is `FlatFloor` in `Homepage.jsx`; keep both working. The tests run without WebGL
- `Frontend/src/hooks/useCardFlow.js` animates cards that move, turn over or are dealt; `PageFlow.jsx` has `FlowLink` for links between pages, which zooms between the flat floor and a game; `audio/sound.js` makes the sounds and `audio/music.js` the two tunes, which are written there as notes; no audio files
- `Database/schema.sql`: the tables and the list of games. It is built into the API, which runs it at every start, so every statement must be safe to run again. `Database/move-from-sql-server.cs` copies accounts from the SQL Server database used before
- `README.md`: what the project is and how to run it, with pictures in `docs/screenshots`. Keep its table of games in step with `games/catalog.js`
- `.github/workflows/checks.yml`: tests, builds, browser tests, and searches for vulnerable packages, leaked secrets and unsafe workflows, on every push and weekly. It runs on Linux, so paths are case-sensitive there. `codeql.yml` is GitHub's code analysis, which fails while it has open findings: fix them, or dismiss a false alarm in the Security tab. Pin actions to a commit, and tools and images to a hash. `.github/dependabot.yml` updates packages and actions; the tools and images have to be updated by hand
- `Frontend/e2e`: browser tests, in which each file is a job of its own in `checks.yml`, so add a new one to its matrix. `games` has a robot that plays every game, `rooms` friends playing together, `accounts` logins and records, `site` settings, lost connections and accessibility, `phones` the games that use a phone's sensors (with Chrome's pretend camera and microphone), `api` senseless requests to every endpoint (add new moves to its list) and a crash of the server, and `security` the promises below. Import from `test.js`: it logs in (`account`), opens windows for more players (`newPlayer`), and waits when the tests get near the API's limits per minute

## Rules

- Never commit credentials, or a database: it has the players' accounts. It is `arcade.db` in the user's local application data, or the file in the setting `DatabaseFile`.
- The browser calls `/api` on port 3000, and Vite passes it on to the API at 5013. Don't bind the API itself to the network.
- Take the user's identity from the session cookie (`User.Identity`), never from the request body. Seats in room games are separate: each browser window holds a secret seat id, so one browser can fill several seats. Never send a seat id to other players.
- Game rules run on the server, which also records wins (`ResultRecorder`). The browser only sends moves, and never receives hidden cards.
- A login only works while its id is in `LoginSessions` (in memory; only hashes of the ids are saved). Registering rejects the passwords in `common-passwords.txt`; the register page lists the rules of `RegisterDto`, so change them together.
- Players can delete their account (`AuthController.Delete`). A new table with a `UserId` has to be added to `UserAccessor.DeleteAsync`, or deleting fails or leaves things behind.
- Vite sends the pages' security headers (`vite.config.js`). `npm run lan` has a strict content security policy: anything loaded from another site has to be added there.
- Don't return exception messages to clients; log them with `ILogger`.
- Files containing JSX must end in `.jsx`, or the Vite build fails.
- New NuGet packages restore through the repo's `nuget.config`. Commit the `packages.lock.json` files with them; if a restore fails with NU1403, a package's contents changed, so find out why instead of deleting the lock file.
- Security warnings of the C# compiler fail the checks (`Directory.Build.props` turns them all on). Fix them; only silence one with a comment that says why it's safe.
- Install frontend packages with `npm ci`; use `npm install` only to add or update one.
- Pin MCP servers and other tools that Claude runs to an exact version, never `@latest`. Treat changes to `.claude/` as code: review them.

## Gotchas

- When a room game is over, nobody is next: `game.turn` is null, so don't look up a name with it.
- Blackjack and Video Poker are two games each: solo (`BlackjackGame`, `VideoPokerGame`) has a goal of 1,000 chips and is an ordinary one-player game, and multiplayer (`BlackjackTable`, `VideoPokerTable`) is a room game of ten rounds without a goal. The tables pass no game name to `RoomController`, so they have no solo rooms and never record results. In `RoomGame.jsx`, `Solo` and `api` connect the two.
- A new game needs a row in the `Games` table, added at the end of the list in `Database/schema.sql`, or its results aren't saved.
- Of the room games, only solo games count for the leaderboard and a player's record, since anyone could win multiplayer against their own windows.
- Players of room games who leave, or aren't heard from for 2 minutes, are played by the computer.
- Only one copy of the API can run at a time: games, seats, logins, request limits and the leaderboard's cache are in its memory. A full `RoomManager` or `GameManager` drops its oldest game, so keep their limits well above the number of players.
- Don't save anything that changes when a player is only looking (mark it `[NonSerialized]`): every poll would make `GameSaver` write the game again.
- Changing the fields of a game class drops the saved games of that kind at the next start; the frontend then starts a new one. Without the `SavedGames` table games still work, but don't survive a restart. Guests can play, but only logged-in players' wins are saved.
- Standoff is a variation on War in which players choose their cards. Its rules are described on `StandoffGame` and on its rules card (`Rules.jsx`).
- Anderson UNO runs on a clock, because people act out of turn (jumping in): `ITableGame.Tick` and `IsWaiting` give the computer its time, `game.live` in the view makes the browser poll twice a second even in solo games, and a game can end during a poll. Tests use `PassTime` instead of waiting. Its deck is that of UNO Show 'Em No Mercy with its expansion, without Final Attack, and with our own pixel art and house rules (`Rules.jsx`).
- Connect 4, Battleship and Anderson UNO use names that are trademarks. That's fine because the owner only hosts the site at home. Before it goes public or charges money, they need other names, and Anderson UNO another deck (commit `4b1ca43` has one).
- 42 is played in teams (`ITableGame.HasTeams`): players 1 and 3 against 2 and 4. `GameRoom.Start` seats two friends as partners.
- The party games are only for people (`ITableGame.AllowsComputers`, `friendsOnly` in the catalog): no solo rooms, results or leaderboard, and `games.spec.js` leaves them out. They run on a clock that isn't saved, and waits while nobody polls. Each player may only be sent their own secrets: in The Jury the word until both have spoken, in Control Room their own breakdown, manual pages and machines, and the button of an alarm only if they're the one who knows it. The cases, words, twists and objections of The Jury are in `JuryIdeas.cs`; the machines, symptoms, fixes and shift events of Control Room in its game class.
- Scavenger Hunt, Volume Knob, Where's the Fridge? and The Baby measure on the phone and send only a number (or a color), so cheating is possible; that's fine, since nothing is recorded. Photos of Scavenger Hunt stay in memory (`[NonSerialized]`), are only served to seats of that room once the vote or search has begun, and go away with the next round. Their time limits are a `StageClock`. Their ideas are in `...Ideas.cs`; `CameraColor` names colors, and its names have to match `ScavengerIdeas.Colors`.
- The Baby is a one-player game (`GameManager`) that one phone plays for everybody, and The Baby and Volume Knob are marked `listens` in the catalog, so no music plays. iPhones can't vibrate, and stop the sensors when the phone is locked.
- `games/dominoes/layout.js` works out where the tiles of a line lie; a test checks that none overlap.
- Per IP address and minute: 20 login/register requests and 30 new or joined games.
