-- The tables and games of the SQLite database. The API runs this at every start, so each statement has to be safe to
-- run again: it only adds what is missing. To change a table that exists, add a statement that does nothing the second time.

CREATE TABLE IF NOT EXISTS Users (
    UserId INTEGER PRIMARY KEY AUTOINCREMENT, -- so the id of a deleted account is never used again
    Username TEXT NOT NULL UNIQUE COLLATE NOCASE, -- "Sam" and "sam" are the same player
    PasswordHash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Games (
    GameId INTEGER PRIMARY KEY,
    GameName TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS Leaderboards (
    UserId INTEGER NOT NULL REFERENCES Users(UserId),
    GameId INTEGER NOT NULL REFERENCES Games(GameId),
    Wins INTEGER NOT NULL,
    PRIMARY KEY (UserId, GameId)
) WITHOUT ROWID;

-- every game a logged-in player finished
CREATE TABLE IF NOT EXISTS GameResults (
    ResultId INTEGER PRIMARY KEY,
    UserId INTEGER NOT NULL REFERENCES Users(UserId),
    GameId INTEGER NOT NULL REFERENCES Games(GameId),
    Won INTEGER NOT NULL,
    Moves INTEGER NULL, -- Solitaire only
    DailyDate TEXT NULL, -- the day of the daily deal, if it was one
    PlayedOn TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS IX_GameResults_User ON GameResults (UserId, ResultId);
CREATE INDEX IF NOT EXISTS IX_GameResults_Daily ON GameResults (DailyDate, Moves) WHERE DailyDate IS NOT NULL;

-- games in progress and logins, so they survive a restart of the API
CREATE TABLE IF NOT EXISTS SavedGames (
    Kind TEXT NOT NULL,
    Id TEXT NOT NULL,
    Data BLOB NOT NULL,
    SavedAt TEXT NOT NULL,
    PRIMARY KEY (Kind, Id)
);

-- games that were renamed keep their wins
UPDATE OR IGNORE Games SET GameName = 'Connect 4' WHERE GameName = 'Four in a Row';
UPDATE OR IGNORE Games SET GameName = 'Battleship' WHERE GameName = 'Hidden Fleet';
UPDATE OR IGNORE Games SET GameName = 'Anderson UNO' WHERE GameName = 'House of Anderson';

-- a player's record shows the games in this order; add new ones at the end
INSERT INTO Games (GameName)
SELECT column1 FROM (VALUES ('Solitaire'), ('Standoff'), ('Blackjack'), ('Poker'),
    ('Crazy Eights'), ('Memory Match'), ('Hearts'), ('Video Poker'),
    ('Connect 4'), ('Checkers'), ('Battleship'), ('Minesweeper'), ('2048'),
    ('Dominoes'), ('All Fives'), ('Mexican Train'), ('42'),
    ('Anderson UNO'))
WHERE column1 NOT IN (SELECT GameName FROM Games);
