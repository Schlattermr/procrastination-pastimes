-- The tables and first rows of a new, empty database. Not safe to run twice; run updates.sql after it. The README has the commands.

-- users table creation
CREATE TABLE Users (
    UserId INT PRIMARY KEY IDENTITY(1,1),
    Username NVARCHAR(50) UNIQUE NOT NULL,
    PasswordHash NVARCHAR(255) NOT NULL -- Store hashed passwords for security
);
GO

-- games table creation
CREATE TABLE Games (
    GameId INT PRIMARY KEY IDENTITY(1,1),
    GameName NVARCHAR(50) NOT NULL UNIQUE
);
GO

-- the games on the leaderboard
INSERT INTO Games (GameName) VALUES ('Solitaire'), ('Standoff'), ('Blackjack'), ('Poker');
GO

-- leaderboards table creation
CREATE TABLE Leaderboards (
    LeaderboardId INT PRIMARY KEY IDENTITY(1,1),
    UserId INT FOREIGN KEY REFERENCES Users(UserId),
    GameId INT FOREIGN KEY REFERENCES Games(GameId),
    Wins INT DEFAULT 0
);
GO
