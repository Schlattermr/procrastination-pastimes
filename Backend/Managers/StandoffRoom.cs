using Engines;

namespace Managers;

public class StandoffSeat(string name, bool isComputer)
{
    // Long enough for browsers that slow down timers in background windows
    private static readonly TimeSpan AwayAfter = TimeSpan.FromMinutes(2);

    /// <summary>Secret id that lets a browser window play this seat</summary>
    public Guid Id { get; } = Guid.NewGuid();
    public string Name { get; } = name;
    public bool IsComputer { get; } = isComputer;
    public bool HasLeft { get; set; }
    public DateTime LastSeen { get; set; } = DateTime.UtcNow;

    /// <summary>The computer plays for people who left or stopped responding, so the others aren't stuck</summary>
    public bool IsAutomatic => IsComputer || HasLeft || DateTime.UtcNow - LastSeen > AwayAfter;
}

/// <summary>
/// A table for Standoff: a lobby that people join with a code, then the game itself. Not thread-safe; lock the room to use it.
/// </summary>
public class StandoffRoom(string code, bool isSolo)
{
    private readonly List<StandoffSeat> seats = [];

    public string Code { get; } = code;

    /// <summary>One person against computers. Only these wins count for the leaderboard.</summary>
    public bool IsSolo { get; } = isSolo;
    public IReadOnlyList<StandoffSeat> Seats => seats;
    public StandoffGame? Game { get; private set; }
    public DateTime LastUsed { get; private set; } = DateTime.UtcNow;

    /// <summary>The first person still here runs the table</summary>
    public StandoffSeat? Host => seats.FirstOrDefault(seat => !seat.IsAutomatic);

    /// <returns>The new seat, or null if the game has started or the table is full</returns>
    public StandoffSeat? Join(string name)
    {
        if (Game != null || seats.Count >= StandoffGame.MaxPlayers)
        {
            return null;
        }

        var uniqueName = name;
        for (var i = 2; seats.Any(seat => seat.Name.Equals(uniqueName, StringComparison.OrdinalIgnoreCase)); i++)
        {
            uniqueName = $"{name} {i}";
        }

        var seat = new StandoffSeat(uniqueName, false);
        seats.Add(seat);
        return seat;
    }

    /// <summary>Starts a game, or another one after the last has finished</summary>
    public bool Start(StandoffSeat seat, int computers)
    {
        if (seat != Host || Game is { IsOver: false })
        {
            return false;
        }

        var people = seats.Where(s => !s.IsAutomatic).ToList();
        if (computers < 0 || people.Count + computers is < StandoffGame.MinPlayers or > StandoffGame.MaxPlayers)
        {
            return false;
        }

        seats.Clear();
        seats.AddRange(people);
        for (var i = 1; i <= computers; i++)
        {
            seats.Add(new StandoffSeat(computers == 1 ? "Computer" : $"Computer {i}", true));
        }

        Game = new StandoffGame(seats.Count, IsSolo ? 0 : Random.Shared.Next(seats.Count));
        Advance();
        return true;
    }

    public bool Play(StandoffSeat seat, int handIndex)
    {
        if (Game == null || !Game.Play(seats.IndexOf(seat), handIndex))
        {
            return false;
        }

        Advance();
        return true;
    }

    public void Leave(StandoffSeat seat)
    {
        seat.HasLeft = true;
        if (Game == null)
        {
            seats.Remove(seat);
        }
        Advance();
    }

    /// <summary>Notes that someone is still here, and plays any turns that are waiting on the computer</summary>
    public void Touch(StandoffSeat seat)
    {
        seat.LastSeen = LastUsed = DateTime.UtcNow;
        Advance();
    }

    private void Advance()
    {
        // Stop if everyone has left, rather than playing to an empty room
        while (Game is { IsOver: false } && Host != null && seats[Game.CurrentSeat].IsAutomatic)
        {
            Game.PlayComputerTurn();
        }
    }
}
