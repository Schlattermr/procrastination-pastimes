-- Changes to the database since schema.sql. Run this after it, and again whenever it changes: it only adds what is missing.

-- games in progress and logins, so they survive a restart of the API
IF OBJECT_ID('SavedGames') IS NULL
CREATE TABLE SavedGames (
    Kind NVARCHAR(50) NOT NULL,
    Id NVARCHAR(64) NOT NULL,
    Data VARBINARY(MAX) NOT NULL,
    SavedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    PRIMARY KEY (Kind, Id)
);
GO

-- every game a logged-in player finished
IF OBJECT_ID('GameResults') IS NULL
CREATE TABLE GameResults (
    ResultId INT PRIMARY KEY IDENTITY(1,1),
    UserId INT NOT NULL FOREIGN KEY REFERENCES Users(UserId),
    GameId INT NOT NULL FOREIGN KEY REFERENCES Games(GameId),
    Won BIT NOT NULL,
    Moves INT NULL, -- Solitaire only
    DailyDate DATE NULL, -- the day of the daily deal, if it was one
    PlayedOn DATE NOT NULL,
    INDEX IX_GameResults_User (UserId, ResultId),
    INDEX IX_GameResults_Daily (DailyDate, Moves)
);
GO

-- finds a player's wins without reading everyone's
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Leaderboards_User')
CREATE INDEX IX_Leaderboards_User ON Leaderboards (UserId, GameId) INCLUDE (Wins);
GO

-- two games have new names, and keep everyone's wins. This has to come before the games are added below.
UPDATE Games SET GameName = 'Four in a Row' WHERE GameName = 'Connect Four' AND NOT EXISTS (SELECT 1 FROM Games WHERE GameName = 'Four in a Row');
UPDATE Games SET GameName = 'Hidden Fleet' WHERE GameName = 'Battleship' AND NOT EXISTS (SELECT 1 FROM Games WHERE GameName = 'Hidden Fleet');
GO

-- more games
INSERT INTO Games (GameName)
SELECT GameName FROM (VALUES ('Crazy Eights'), ('Memory Match'), ('Hearts'), ('Video Poker'),
    ('Four in a Row'), ('Checkers'), ('Hidden Fleet'), ('Minesweeper'), ('2048'),
    ('Dominoes'), ('All Fives'), ('Mexican Train'), ('42'),
    ('House of Anderson')) AS added(GameName)
WHERE GameName NOT IN (SELECT GameName FROM Games);
GO
