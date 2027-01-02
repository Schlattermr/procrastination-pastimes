# Procrastination Pastimes

A 3D arcade in the browser, with 20 games in five rooms. Walk along the machines, pick one, and play alone, against the computer, or with friends on the same network.

![The Card Room: a row of glowing machines under a neon sign, and a poster for Anderson UNO](docs/screenshots/arcade.jpg)

## The games

### Card Room

| Game | Players | Goal |
|---|---|---|
| **Anderson UNO** | 1–6 | A family’s house rules: pile up draw cards, jump in, swap hands, and don’t reach 1,000 points first |
| **Solitaire** | 1 | Klondike, one card at a time, with undo and a daily deal that is the same for everyone |
| **Crazy Eights** | 1–6 | Match the suit or number, and be the first to run out of cards |
| **Standoff** | 1–6 | War, but you choose which card to play |
| **Memory Match** | 1–6 | Find the pairs |
| **Hearts** | 1–4 | Take as few points as you can |

**Anderson UNO** is the house specialty. Its deck has 190 cards, from plain numbers to a wild +10. You can play two identical cards at once, or jump in out of turn with the same card as the last one. With 25 cards you’re out, unless a zero brings you a smaller hand.

![Anderson UNO against four computer players](docs/screenshots/anderson.jpg)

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
| **Connect 4** | 1–2 | Drop your discs and line up four |
| **Checkers** | 1–2 | Take every piece, or leave the other player without a move |
| **Battleship** | 1–2 | Find and sink the other fleet first |
| **Minesweeper** | 1 | Open every cell without a mine, on three levels |
| **2048** | 1 | Slide and join tiles until you make 2048 |

| | |
|---|---|
| ![The Game Room](docs/screenshots/game-room.jpg) | ![A game of Connect 4](docs/screenshots/connect-4.jpg) |
| ![A game of Checkers](docs/screenshots/checkers.jpg) | ![A game of Battleship](docs/screenshots/battleship.jpg) |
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
| **The Jury** | 3–8 | Argue out loud about things that don’t matter, slip in a secret word, and win over the jury |
| **Control Room** | 2–8 | Keep a falling-apart arcade running together, by shouting at each other |
| **Scavenger Hunt** | 2–8 | Run through the house with your camera for colors, strange things and each other’s close-ups |
| **Volume Knob** | 2–8 | Say it exactly as loud as you’re told, and steal snacks without waking the phone |
| **Where’s the Fridge?** | 2–8 | Close your eyes, spin around, and point your phone at the fridge |
| **The Baby** | 2–10 | One phone is a baby that sleeps in the room all evening, and wakes up when it likes |

For when people come over: everyone is in the same house, each with their own phone. Only people can play these, not the computer. The last four use the phone’s camera, microphone and motion sensors. What those measure stays on the phone; only photos go to your own computer, which forgets them after the round.

| | |
|---|---|
| ![Arguing a case in The Jury](docs/screenshots/the-jury.jpg) | ![A broken machine in Control Room](docs/screenshots/control-room.jpg) |

<p>
  <img src="docs/screenshots/phone-scavenger.jpg" alt="Looking for a color in Scavenger Hunt" width="210">
  <img src="docs/screenshots/phone-volume.jpg" alt="Aiming for a volume in Volume Knob" width="210">
  <img src="docs/screenshots/phone-fridge.jpg" alt="Where everybody pointed in Where's the Fridge?" width="210">
  <img src="docs/screenshots/phone-baby.jpg" alt="The Baby is asleep" width="210">
</p>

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
  <img src="docs/screenshots/phone-anderson.jpg" alt="Anderson UNO on a phone" width="260">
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

### Play with other devices

Run `npm run lan` instead of `npm start`, host a game, and let your friends scan its QR code. If Windows asks, allow Node.js through the firewall for private networks.

The first time, each phone warns that the connection isn't private. That's because your computer made the certificate itself, as websites on a home network can't get an official one. Go on anyway: on an iPhone under **Show Details**, on Android under **Advanced**. Phones need this secure page (port 3443) for the camera, microphone and motion sensors. iPhones can't vibrate in a browser; everything else works on them too.

Only do this on a network you trust. Nobody can read along, but other people on it can open the arcade.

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
