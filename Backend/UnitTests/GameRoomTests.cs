using Engines;
using Managers;

namespace UnitTests;

public class GameRoomTests
{
    private static (GameRoom<StandoffGame> Room, RoomSeat Host, RoomSeat Guest) RoomForTwo()
    {
        var room = new RoomManager<StandoffGame>().Create(isSolo: false);
        return (room, room.Join("Ann")!, room.Join("Ben")!);
    }

    [Fact]
    public void RoomsAreFoundByCodeInAnyCase()
    {
        var manager = new RoomManager<StandoffGame>();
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
        var room = new RoomManager<StandoffGame>().Create(isSolo: false);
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
            Assert.True(room.Play(host, (game, seat) => game.Play(seat, 0))); // Always the host's turn again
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

    [Fact]
    public void PokerEndsForASoloPlayerWhoIsKnockedOut()
    {
        for (var i = 0; i < 20; i++)
        {
            var room = new RoomManager<PokerGame>().Create(isSolo: true);
            var you = room.Join("You")!;
            Assert.True(room.Start(you, 3));

            for (var actions = 0; !room.IsFinished; actions++)
            {
                Assert.True(actions < 1000);
                Assert.True(room.Play(you, (game, seat) => game.IsHandOver ? game.NextHand()
                    : game.CanRaise(seat) ? game.Act(seat, PokerAction.Raise, game.MaxRaise(seat))
                    : game.Act(seat, PokerAction.Call)));
            }

            Assert.False(room.Play(you, (game, _) => game.NextHand()));
            Assert.True(room.Start(you, 3)); // Play again
        }
    }

    [Fact]
    public void PeopleWhoDisappearFromTheLobbyFreeTheirSeat()
    {
        var room = new RoomManager<StandoffGame>().Create(isSolo: false);
        var host = room.Join("Ann")!;
        for (var i = 0; i < 5; i++) room.Join("Ghost")!.LastSeen = DateTime.UtcNow.AddMinutes(-5);

        Assert.NotNull(room.Join("Ben"));
        room.Touch(host);
        Assert.Equal(["Ann", "Ben"], room.Seats.Select(seat => seat.Name));
    }
}
