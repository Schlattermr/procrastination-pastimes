namespace Engines;

/// <summary>A turn-based game for several seats, which people or the computer can fill</summary>
public interface ITableGame<TSelf> where TSelf : ITableGame<TSelf>
{
    static virtual int MinSeats => 2;
    static virtual int MaxSeats => 6;

    /// <summary>Four players in two teams, with partners across from each other. A team wins together.</summary>
    static virtual bool HasTeams => false;

    /// <summary>Whether the computer can fill empty seats. If not, only people can play.</summary>
    static virtual bool AllowsComputers => true;

    static abstract TSelf Create(int players, int firstSeat);

    /// <summary>Whose turn it is, or null if the game isn't waiting for a particular player</summary>
    int? CurrentSeat { get; }
    bool IsOver { get; }

    /// <summary>The winning seats once the game is over; more than one means a draw</summary>
    IReadOnlyList<int> Winners { get; }

    /// <summary>Whether this seat hasn't been knocked out</summary>
    bool IsActive(int seat);

    void PlayComputerTurn();

    /// <summary>For games in which players act out of turn: does what is due by now for the seats that the computer plays</summary>
    void Tick(Func<int, bool> isAutomatic) { }

    /// <summary>Whether the computer is still thinking about its turn, so people get a chance to act first</summary>
    bool IsWaiting => false;
}
