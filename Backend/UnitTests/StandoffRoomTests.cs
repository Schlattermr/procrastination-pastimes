using Managers;

namespace UnitTests;

public class StandoffRoomTests
{
    private static (StandoffRoom Room, StandoffSeat Host, StandoffSeat Guest) RoomForTwo()
    {
        var room = new StandoffRoomManager().Create(isSolo: false);
        return (room, room.Join("Ann")!, room.Join("Ben")!);
    }

    [Fact]
    public void RoomsAreFoundByCodeInAnyCase()
    {
        var manager = new StandoffRoomManager();
        var room = manager.Create(isSolo: false);

        Assert.Same(room, manager.Find(room.Code.ToLowerInvariant()));
        Assert.Null(manager.Find("nope"));
    }

    [Fact]
    public void OnlyTheHostCanStart()
    {
        var (room, host, guest) = RoomForTwo();

        Assert.False(room.Start(guest, 0));
        Assert.True(room.Start(host, 0));
        Assert.False(room.Start(host, 0)); // Already playing
        Assert.Null(room.Join("Late"));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(5)]
    public void PlayerLimitsAreEnforced(int computers)
    {
        var (room, host, _) = RoomForTwo();

        Assert.False(room.Start(host, computers));
    }

    [Fact]
    public void SeventhPlayerCannotJoinAndDuplicateNamesAreNumbered()
    {
        var room = new StandoffRoomManager().Create(isSolo: false);
        var names = Enumerable.Range(0, 6).Select(_ => room.Join("Ann")!.Name).ToList();

        Assert.Equal(["Ann", "Ann 2", "Ann 3", "Ann 4", "Ann 5", "Ann 6"], names);
        Assert.Null(room.Join("Ben"));
    }

    [Fact]
    public void ComputerTakesOverForAPlayerWhoLeaves()
    {
        var (room, host, guest) = RoomForTwo();
        room.Start(host, 0);
        room.Leave(guest);

        while (!room.Game!.IsOver)
        {
            Assert.True(room.Play(host, 0)); // Always the host's turn again
        }
    }

    [Fact]
    public void AwayPlayersAreCoveredUntilTheyReturn()
    {
        var (room, host, guest) = RoomForTwo();
        room.Start(host, 0);
        guest.LastSeen = DateTime.UtcNow.AddMinutes(-5);

        room.Touch(host);
        Assert.Equal(0, room.Game!.CurrentSeat);

        room.Touch(guest);
        Assert.False(guest.IsAutomatic);
    }

    [Fact]
    public void HostMovesOnWhenTheHostLeavesTheLobby()
    {
        var (room, host, guest) = RoomForTwo();
        room.Leave(host);

        Assert.Same(guest, room.Host);
        Assert.Single(room.Seats);
    }
}
