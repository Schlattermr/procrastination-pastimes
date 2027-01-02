# Procrastination Pastimes

A 3D arcade in the browser, with 20 games in five rooms. Walk along the machines, pick one, and play alone, against the computer, or with friends on the same network.

![The Card Room: a row of glowing machines under a neon sign, and a poster for House of Anderson](docs/screenshots/arcade.jpg)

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

**House of Anderson** is the house specialty. Its deck has 190 cards, from plain numbers to a wild +11. You can play two identical cards at once, or jump in out of turn with the same card as the last one. With 26 cards you’re out, unless a zero brings you a smaller hand.

![House of Anderson against four computer players](docs/screenshots/anderson.jpg)

| | |
|---|---|
| ![The Solitaire deal of the day](docs/screenshots/solitaire.jpg) | ![A hand of Hearts](docs/screenshots/hearts.jpg) |

### Casino

For play chips only.

| Game | Players | Goal |
|---|---|---|
| **Blackjack** | 1–6 | Turn 500 chips into 1,000 alone, or have the most after ten rounds |
| **Poker** | 1–6 | Texas Hold'em until one player has all the chips |
| **Video Poker** | 1–6 | Jacks or better, with the same goals as Blackjack |

| | |
|---|---|
| ![The Casino, with doorways to the rooms next to it](docs/screenshots/casino.jpg) | ![A poker table with four computer players](docs/screenshots/poker.jpg) |

### Game Room

| Game | Players | Goal |
|---|---|---|
| **Four in a Row** | 1–2 | Drop your discs and line up four |
| **Checkers** | 1–2 | Take every piece, or leave the other player without a move |
| **Hidden Fleet** | 1–2 | Find and sink the other fleet first |
| **Minesweeper** | 1 | Open every cell without a mine, on three levels |
| **2048** | 1 | Slide and join tiles until you make 2048 |

| | |
|---|---|
| ![The Game Room](docs/screenshots/game-room.jpg) | ![A game of Four in a Row](docs/screenshots/four-in-a-row.jpg) |
| ![A game of Checkers](docs/screenshots/checkers.jpg) | ![A game of Hidden Fleet](docs/screenshots/hidden-fleet.jpg) |
| ![A game of Minesweeper](docs/screenshots/minesweeper.jpg) | ![A game of 2048](docs/screenshots/2048.jpg) |

### Domino Room

| Game | Players | Goal |
|---|---|---|
| **Dominoes** | 1–4 | Match the ends and get rid of your tiles; first to 100 |
| **All Fives** | 1–4 | Score whenever the ends add up to a multiple of five; first to 150 |
| **Mexican Train** | 1–6 | Build your train, and have the fewest points after five rounds |
| **42** | 1–4 | The Texas game of bids, trumps and tricks, in two teams; first to 7 marks |

| | |
|---|---|
| ![The Domino Room](docs/screenshots/domino-room.jpg) | ![A game of Mexican Train](docs/screenshots/mexican-train.jpg) |
| ![A game of All Fives](docs/screenshots/all-fives.jpg) | ![A hand of 42](docs/screenshots/fortytwo.jpg) |

### Party Room

| Game | Players | Goal |
|---|---|---|
| **Pointless Court** | 3–8 | Argue out loud about things that don’t matter, slip in a secret word, and win over the jury |
| **Kick the Jukebox** | 2–8 | Keep a falling-apart arcade running together, by shouting at each other |

For when people come over: everyone sits in the same room, each with their own phone or computer. Only people can play these, not the computer.

| | |
|---|---|
| ![Arguing a case in Pointless Court](docs/screenshots/pointless-court.jpg) | ![A broken machine in Kick the Jukebox](docs/screenshots/kick-the-jukebox.jpg) |

In the other rooms the computer fills empty seats, and every machine has a rules card.

## What else it does

- **Multiplayer:** host a game and share its code, link or QR code. Players who leave are replaced by the computer.
- **Accounts (optional):** log in to keep your wins, streaks and achievements, and to get on the leaderboard. Guests can play everything.
- **Fair play:** the rules run on the server, and the browser never receives hidden cards.
- **Saved games:** games in progress survive a restart of the server.
- **Any screen:** works on phones, tablets and large monitors. Without 3D support you get a flat version.
- **Settings:** music and sound, picture quality, text size, less movement, and four-color cards.

<p>
  <img src="docs/screenshots/phone-arcade.jpg" alt="The arcade on a phone" width="260">
  <img src="docs/screenshots/phone-anderson.jpg" alt="House of Anderson on a phone" width="260">
  <img src="docs/screenshots/phone-blackjack.jpg" alt="Blackjack on a phone" width="260">
</p>

## Run it yourself

You need the [.NET 11 SDK](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org) 22.22+ or 24.15+. It runs on Windows, macOS and Linux, including a 64-bit Raspberry Pi.

### First time only

Install the frontend packages:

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

### Where the data is

The server makes its database the first time it starts, and logs where: `%LOCALAPPDATA%\ProcrastinationPastimes\arcade.db` on Windows, `~/.local/share/ProcrastinationPastimes/arcade.db` on Linux. Set the environment variable `DatabaseFile` to keep it somewhere else. To back it up, stop the server and copy that folder.

Did you use this project when it still needed SQL Server? Stop the server and run `dotnet run Database/move-from-sql-server.cs` once in the main folder to bring your accounts and wins along. It only reads the old database.

### Before you put it online

Fill in your name, contact address and law in `Frontend/src/legal.js`. Until then, the privacy policy, terms and refund policy are marked as drafts.

### Play with other devices

Run `npm run lan` instead of `npm start`, host a game, and let your friends scan its QR code. If Windows asks, allow Node.js through the firewall for private networks.

Only do this on a network you trust: the connection isn't encrypted, so don't use a password you use elsewhere.

## How it's built

| Part | Built with | Folder |
|---|---|---|
| Game rules | C#, no other dependencies | `Backend/Engines` |
| Server | ASP.NET Core on .NET 11 | `Backend/BackendAPI`, `Backend/Managers` |
| Database | SQLite, plain parameterized SQL | `Backend/Accessors`, `Database` |
| Pages | React 19 and Vite | `Frontend/src` |
| 3D room | three.js | `Frontend/src/arcade` |

The sounds and music are made by code, so there are no audio files.

### Tests

| What | Command | Run it in |
|---|---|---|
| Game rules | `dotnet test Backend/UnitTests/UnitTests.csproj` | the main folder |
| Pages | `npm test -- --run` | `Frontend` |
| The whole app in Chrome | `npm run e2e` | `Frontend` |

The browser tests use a database of their own, and need ports 3000 and 5013 to be free. A robot plays the 18 games with computer players, friends play the others together in separate windows, and every move of every game gets nonsense thrown at it. They also crash the server to see if the games survive, and look for accessibility problems on every page.

GitHub runs all of this on every push and every week. It also looks for:

- security holes in the code, with CodeQL
- packages with known vulnerabilities
- leaked passwords and keys, in every commit
- mistakes in the checks themselves
