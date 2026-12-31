namespace Engines;

/// <summary>A turn-based game for several seats, which people or the computer can fill</summary>
public interface ITableGame<TSelf> where TSelf : ITableGame<TSelf>
{
    static virtual int MinSeats => 2;
    static virtual int MaxSeats => 6;

    /// <summary>Four players in two teams, with partners across from each other. A team wins together.</summary>
    static virtual bool HasTeams => false;

    static abstract TSelf Create(int players, int firstSeat);

    /// <summary>Whose turn it is, or null if the game isn't waiting for a particular player</summary>
    int? CurrentSeat { get; }
    bool IsOver { get; }

    /// <summary>The winning seats once the game is over; more than one means a draw</summary>
    IReadOnlyList<int> Winners { get; }

    /// <summary>Whether this seat hasn't been knocked out</summary>
    bool IsActive(int seat);

    void PlayComputerTurn();
}
