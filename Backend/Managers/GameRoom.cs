using Engines;

namespace Managers;

public class RoomSeat(string name, bool isComputer)
{
    // Long enough for browsers that slow down timers in background windows
    private static readonly TimeSpan AwayAfter = TimeSpan.FromMinutes(2);

    /// <summary>Secret id that lets a browser window play this seat</summary>
    public Guid Id { get; } = Guid.NewGuid();
    public string Name { get; } = name;
    public bool IsComputer { get; } = isComputer;
    public bool HasLeft { get; set; }
    [field: NonSerialized]
    public DateTime LastSeen { get; set; } = DateTime.UtcNow;

    /// <summary>The computer plays for people who left or stopped responding, so the others aren't stuck</summary>
    public bool IsAutomatic => IsComputer || HasLeft || DateTime.UtcNow - LastSeen > AwayAfter;
}

/// <summary>
/// A table for a game with several players: a lobby that people join with a code, then the game itself.
/// Not thread-safe; lock the room to use it.
/// </summary>
public class GameRoom<TGame>(string code, bool isSolo) where TGame : class, ITableGame<TGame>
{
    private readonly List<RoomSeat> seats = [];

    public string Code { get; } = code;

    /// <summary>One person against computers. Only these wins count for the leaderboard.</summary>
    public bool IsSolo { get; } = isSolo;
    public IReadOnlyList<RoomSeat> Seats => seats;
    public TGame? Game { get; private set; }

    /// <summary>The game has a winner, or everyone who was playing has been knocked out by the computer</summary>
    public bool IsFinished => Game != null
        && (Game.IsOver || !seats.Where((seat, i) => !seat.IsComputer && !seat.HasLeft && Game.IsActive(i)).Any());
    [field: NonSerialized]
    public DateTime LastUsed { get; private set; } = DateTime.UtcNow;

    /// <summary>The first person still here runs the table</summary>
    public RoomSeat? Host => seats.FirstOrDefault(seat => !seat.IsAutomatic);

    /// <returns>The new seat, or null if the game has started or the table is full</returns>
    public RoomSeat? Join(string name)
    {
        ClearLobby();
        if (Game != null || seats.Count >= TGame.MaxSeats)
        {
            return null;
        }

        var uniqueName = name;
        for (var i = 2; seats.Any(seat => seat.Name.Equals(uniqueName, StringComparison.OrdinalIgnoreCase)); i++)
        {
            uniqueName = $"{name} {i}";
        }

        var seat = new RoomSeat(uniqueName, false);
        seats.Add(seat);
        return seat;
    }

    /// <summary>Starts a game, or another one after the last has finished</summary>
    public bool Start(RoomSeat seat, int computers)
    {
        if (seat != Host || (Game != null && !IsFinished))
        {
            return false;
        }

        var people = seats.Where(s => !s.IsAutomatic).ToList();
        if (computers < 0 || (computers > 0 && !TGame.AllowsComputers) || people.Count + computers < TGame.MinSeats || people.Count + computers > TGame.MaxSeats)
        {
            return false;
        }

        seats.Clear();
        seats.AddRange(people);
        for (var i = 1; i <= computers; i++)
        {
            seats.Add(new RoomSeat(computers == 1 ? "Computer" : $"Computer {i}", true));
        }
        if (TGame.HasTeams && people.Count == 2)
        {
            (seats[1], seats[2]) = (seats[2], seats[1]); // Two friends play together, not against each other
        }

        Game = TGame.Create(seats.Count, IsSolo ? 0 : Random.Shared.Next(seats.Count));
        Advance();
        return true;
    }

    /// <summary>Lets a player do something in the game, given their seat number</summary>
    public bool Play(RoomSeat seat, Func<TGame, int, bool> action)
    {
        if (Game == null || IsFinished || !action(Game, seats.IndexOf(seat)))
        {
            return false;
        }

        Advance();
        return true;
    }

    public void Leave(RoomSeat seat)
    {
        seat.HasLeft = true;
        if (Game == null)
        {
            seats.Remove(seat);
        }
        Advance();
    }

    /// <summary>Notes that someone is still here, and plays any turns that are waiting on the computer</summary>
    public void Touch(RoomSeat seat)
    {
        seat.LastSeen = LastUsed = DateTime.UtcNow;
        ClearLobby();
        Advance();
    }

    /// <summary>After a restart, everyone gets time to come back before the computer plays for them</summary>
    public void Resume(DateTime lastUsed)
    {
        LastUsed = lastUsed;
        seats.ForEach(seat => seat.LastSeen = DateTime.UtcNow);
    }

    // People who closed their window before the game started would otherwise keep their seats
    private void ClearLobby()
    {
        if (Game == null)
        {
            seats.RemoveAll(seat => seat.IsAutomatic);
        }
    }

    private void Advance()
    {
        // Stop if everyone has left, rather than playing to an empty room
        if (Host == null) return;
        if (!IsFinished) Game?.Tick(seat => seats[seat].IsAutomatic);
        while (Game?.CurrentSeat is { } turn && !IsFinished && !Game.IsWaiting && seats[turn].IsAutomatic)
        {
            Game.PlayComputerTurn();
        }
    }
}
