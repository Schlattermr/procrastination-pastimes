# Procrastination Pastimes

A 3D arcade in the browser, with 18 games in four rooms. Walk along the machines, pick one, and play alone, against the computer, or with friends on the same network.

![The arcade: a row of glowing machines under a neon sign](docs/screenshots/arcade.jpg)

## The games

### Card Room

| Game | Players | Goal |
|---|---|---|
| **House of Anderson** | 1–6 | A family’s house rules: pile up draw cards, jump in, swap hands, and don’t reach 1,000 points first |
| **Solitaire** | 1 | Klondike, one card at a time, with undo and a daily deal that is the same for everyone |
| **Crazy Eights** | 1–6 | Match the suit or number, and be the first to run out of cards |
| **Standoff** | 1–6 | War, but you choose which card to play |
| **Memory Match** | 1–6 | Find the pairs |
| **Hearts** | 1–4 | Take as few points as you can |

### Casino

For play chips only.

| Game | Players | Goal |
|---|---|---|
| **Blackjack** | 1–6 | Turn 500 chips into 1,000 alone, or have the most after ten rounds |
| **Poker** | 1–6 | Texas Hold'em until one player has all the chips |
| **Video Poker** | 1–6 | Jacks or better, with the same goals as Blackjack |

### Game Room

| Game | Players | Goal |
|---|---|---|
| **Connect Four** | 1–2 | Get four discs in a row |
| **Checkers** | 1–2 | Take every piece, or leave the other player without a move |
| **Battleship** | 1–2 | Find and sink the other fleet first |
| **Minesweeper** | 1 | Open every cell without a mine, on three levels |
| **2048** | 1 | Slide and join tiles until you make 2048 |

### Domino Room

| Game | Players | Goal |
|---|---|---|
| **Dominoes** | 1–4 | Match the ends and get rid of your tiles; first to 100 |
| **All Fives** | 1–4 | Score whenever the ends add up to a multiple of five; first to 150 |
| **Mexican Train** | 1–6 | Build your train, and have the fewest points after five rounds |
| **42** | 1–4 | The Texas game of bids, trumps and tricks, in two teams; first to 7 marks |

The computer fills empty seats, and every machine has a rules card.

| | |
|---|---|
| ![A Blackjack machine up close](docs/screenshots/machine.jpg) | ![A hand of Hearts](docs/screenshots/hearts.jpg) |
| ![A poker table with four computer players](docs/screenshots/poker.jpg) | ![A game of Solitaire](docs/screenshots/solitaire.jpg) |
| ![The Domino Room, with a doorway to the next room](docs/screenshots/domino-room.jpg) | ![A game of Mexican Train](docs/screenshots/mexican-train.jpg) |
| ![A game of Checkers](docs/screenshots/checkers.jpg) | ![A game of All Fives](docs/screenshots/all-fives.jpg) |

## What else it does

- **Multiplayer:** host a game and share its code, link or QR code. Players who leave are replaced by the computer.
- **Accounts (optional):** log in to keep your wins, streaks and achievements, and to get on the leaderboard. Guests can play everything.
- **Fair play:** the rules run on the server, and the browser never receives hidden cards.
- **Saved games:** games in progress survive a restart of the server.
- **Any screen:** works on phones, tablets and large monitors. Without 3D support you get a flat version.
- **Settings:** music and sound, picture quality, text size, less movement, and four-color cards.

<p>
  <img src="docs/screenshots/phone-arcade.jpg" alt="The arcade on a phone" width="260">
  <img src="docs/screenshots/phone-blackjack.jpg" alt="Blackjack with three computer players on a phone" width="260">
</p>

## Run it yourself

You need the [.NET 11 SDK](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org) 22.22+ or 24.15+, `sqlcmd`, and SQL Server LocalDB, which only runs on Windows. On macOS or Linux, use another SQL Server and change the address below.

### First time only

Run these from the main folder of the project.

1. Create the database:

   ```
   sqlcmd -S "(localdb)\MSSQLLocalDB" -E -Q "CREATE DATABASE Arcade"
   sqlcmd -S "(localdb)\MSSQLLocalDB" -E -d Arcade -i Database/schema.sql
   sqlcmd -S "(localdb)\MSSQLLocalDB" -E -d Arcade -i Database/updates.sql
   ```

   Run the last line again whenever `Database/updates.sql` changes. If your database has another name, use that instead of `Arcade`.

2. Tell the server where the database is. This is stored outside the project, so it can't be committed by accident:

   ```
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=(localdb)\MSSQLLocalDB;Database=Arcade;Integrated Security=True" --project Backend/BackendAPI/BackendAPI.csproj
   ```

3. Install the frontend packages:

   ```
   cd Frontend
   npm ci
   ```

### Every time

Use two terminals, both in the main folder:

```
dotnet run --project Backend/BackendAPI/BackendAPI.csproj
```

```
cd Frontend
npm start
```

Then open http://localhost:3000.

### Play with other devices

Run `npm run lan` instead of `npm start`, host a game, and let your friends scan its QR code. If Windows asks, allow Node.js through the firewall for private networks.

Only do this on a network you trust: the connection isn't encrypted, so don't use a password you use elsewhere.

## How it's built

| Part | Built with | Folder |
|---|---|---|
| Game rules | C#, no other dependencies | `Backend/Engines` |
| Server | ASP.NET Core on .NET 11 | `Backend/BackendAPI`, `Backend/Managers` |
| Database | SQL Server, plain parameterized SQL | `Backend/Accessors`, `Database` |
| Pages | React 19 and Vite | `Frontend/src` |
| 3D room | three.js | `Frontend/src/arcade` |

The sounds and music are made by code, so there are no audio files.

### Tests

```
dotnet test Backend/UnitTests/UnitTests.csproj
cd Frontend
npm test -- --run
```

GitHub runs both on every push, builds everything, and checks the packages for known vulnerabilities.
