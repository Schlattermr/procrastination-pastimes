using Engines;
using Managers;

namespace UnitTests;

public class PhoneGamesTests
{
    private static readonly Func<int, bool> Nobody = _ => false;
    private static readonly byte[] Photo = [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3];
    private static readonly CameraColor Red = new(200, 20, 20);
    private static readonly Dictionary<string, CameraColor> Examples = new()
    {
        ["Red"] = Red, ["Orange"] = new(240, 130, 20), ["Yellow"] = new(240, 210, 40), ["Green"] = new(40, 140, 60),
        ["Blue"] = new(30, 80, 200), ["Purple"] = new(120, 50, 180), ["Pink"] = new(240, 110, 170), ["Brown"] = new(110, 65, 30)
    };
    private static T Copy<T>(T game) where T : class => Snapshot.Load<T>(Snapshot.Save(game))!;

    // --- Colors ---

    [Fact]
    public void ColorsHaveTheirUsualNames()
    {
        Assert.Equal(ScavengerIdeas.Colors.Order(), Examples.Keys.Order());
        foreach (var (name, color) in Examples) Assert.Equal(name, color.Name);
        Assert.Equal("Black", new CameraColor(20, 20, 25).Name);
        Assert.Equal("Black", new CameraColor(0, 0, 0).Name);
        Assert.Equal("White", new CameraColor(250, 250, 245).Name);
        Assert.Equal("Gray", new CameraColor(128, 128, 128).Name);
        Assert.Equal("Beige", new CameraColor(225, 180, 150).Name); // A hand isn't orange
        Assert.Equal("#c81414", Red.Hex);
    }

    [Fact]
    public void DistancesMatchWhatPeopleSee()
    {
        Assert.Equal(0, Red.DistanceTo(Red));
        Assert.Equal(100, new CameraColor(0, 0, 0).DistanceTo(new(255, 255, 255)), 0);
        Assert.True(Red.DistanceTo(new(190, 25, 25)) < 10);
        Assert.True(Red.DistanceTo(new(30, 80, 200)) > 50);
    }

    // --- Scavenger Hunt ---

    private static ScavengerGame HuntFor(HuntKind kind, int players = 3)
    {
        var game = ScavengerGame.Create(players, 0);
        while (game.Kind != kind) Skip(game);
        Assert.True(game.Begin(game.Round));
        return game;
    }

    private static void Skip(ScavengerGame game)
    {
        Assert.True(game.Begin(game.Round));
        game.PassTime(TimeSpan.FromMinutes(2));
        game.Tick(Nobody);
        Assert.Equal(HuntStage.Result, game.Stage);
        Assert.True(game.Next(game.Round));
    }

    [Fact]
    public void TheFirstToFindTheColorGetsTheMostPoints()
    {
        var game = HuntFor(HuntKind.Color, 4);
        var wrong = Examples.First(pair => pair.Key != game.Task).Value;
        Assert.True(game.ScanColor(0, wrong));
        Assert.False(game.LastScan(0)!.Counts);
        Assert.Empty(game.Finished);
        foreach (var seat in new[] { 2, 0, 1, 3 }) Assert.True(game.ScanColor(seat, Examples[game.Task]));
        Assert.False(game.ScanColor(2, Examples[game.Task]));
        game.Tick(Nobody);
        Assert.Equal(HuntStage.Result, game.Stage);
        Assert.Equal([2, 1, 3, 1], game.Gained);
    }

    [Fact]
    public void TheBankTakesEveryShadeOnce()
    {
        var game = HuntFor(HuntKind.Bank);
        Assert.True(game.ScanColor(0, Red));
        Assert.True(game.ScanColor(1, new(195, 24, 22)));
        Assert.False(game.LastScan(1)!.Counts);
        game.ScanColor(1, Examples["Blue"]);
        game.ScanColor(1, Examples["Green"]);
        game.Tick(Nobody);
        Assert.Equal(HuntStage.Hunt, game.Stage); // Until the time is up
        game.PassTime(TimeSpan.FromMinutes(2));
        game.Tick(Nobody);
        Assert.Equal([2, 3, 0], game.Gained);
    }

    [Fact]
    public void PhotosStaySecretUntilTheVoteAndGoAwayAfterwards()
    {
        var game = HuntFor(HuntKind.Thing);
        Assert.False(game.HandIn(0, [1, 2, 3, 4]));
        Assert.False(game.HandIn(0, null));
        Assert.False(game.HandIn(0, [.. Photo, .. new byte[ScavengerGame.MaxPhotoBytes]]));
        Assert.True(game.HandIn(0, Photo));
        Assert.True(game.HandIn(1, Photo));
        Assert.Null(game.PhotoOf(0));
        Assert.True(game.HandIn(2, Photo));
        game.Tick(Nobody);
        Assert.Equal(HuntStage.Judge, game.Stage);
        Assert.Equal(Photo, game.PhotoOf(0));
        Assert.Null(game.PhotoOf(-1));
        Assert.Null(game.PhotoOf(3));

        // Nobody likes the first photo. Voting for your own doesn't help.
        Assert.True(game.Judge(0, [0, 1, 2]));
        Assert.True(game.Judge(1, [2]));
        Assert.True(game.Judge(2, [1]));
        Assert.False(game.Judge(2, [1]));
        game.Tick(Nobody);
        Assert.Equal([0, 3, 2], game.Gained);
        var copy = Copy(game);
        Assert.Null(copy.PhotoOf(0)); // Photos are never saved
        Assert.Equal(game.Scores, copy.Scores);
        Assert.True(copy.Next(copy.Round));
        Assert.True(game.Next(game.Round));
        Assert.Null(game.PhotoOf(0));
    }

    [Fact]
    public void CloseUpsAreShownOneAtATime()
    {
        var game = HuntFor(HuntKind.Tiny);
        game.HandIn(2, Photo);
        game.HandIn(0, Photo);
        game.PassTime(TimeSpan.FromMinutes(2));
        game.Tick(Nobody);
        Assert.Equal(2, game.Photographer);
        Assert.Null(game.PhotoOf(0));
        Assert.False(game.Found(0, 1));
        Assert.False(game.Found(2, 2));
        Assert.False(game.Found(2, 9));
        Assert.True(game.Found(2, 1));
        Assert.Equal(0, game.Photographer);
        Assert.True(game.Found(0, null));
        Assert.Equal(HuntStage.Result, game.Stage);
        Assert.Equal([0, 2, 1], game.Gained);
    }

    [Fact]
    public void AHuntEndsAfterAllRounds()
    {
        var game = ScavengerGame.Create(2, 0);
        while (!game.IsOver)
        {
            Assert.False(game.Begin(game.Round + 1));
            Skip(game);
        }
        Assert.Equal([0, 1], game.Winners);
        Assert.False(game.Next(game.Round));
    }

    // --- Volume Knob ---

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(8)]
    public void EverybodySpeaksAndSneaks(int players)
    {
        var game = VolumeGame.Create(players, 0);
        while (!game.IsOver)
        {
            var round = game.Round;
            Assert.Null(game.CurrentSeat);
            Assert.True(game.Begin(round));
            var turns = new int[players];
            while (game.Round == round && game.CurrentSeat is { } seat)
            {
                turns[seat]++;
                if (game.IsSnackRound)
                {
                    Assert.NotEqual(game.Guard, seat);
                    Assert.False(game.Escape(seat));
                    Assert.True(game.Sneak(seat));
                    Assert.True(game.Escape(seat));
                }
                else
                {
                    Assert.False(game.Speak((seat + 1) % players, 50));
                    Assert.True(game.Speak(seat, game.Target));
                    Assert.Equal(5, game.LastShot!.Points);
                }
                if (game.IsOver) break;
            }
            if (round % 2 == 1) Assert.All(turns, count => Assert.Equal(1, count));
            else Assert.Equal(1, turns.Count(count => count == 0)); // The guard
        }
        Assert.NotEmpty(game.Winners);
    }

    [Fact]
    public void WhoeverWakesThePhoneIsOutOfTheRound()
    {
        var game = VolumeGame.Create(3, 0);
        game.Begin(1);
        while (game.Round == 1) game.PlayComputerTurn();
        game.Begin(2);
        var guard = game.Guard!.Value;
        var thief = game.CurrentSeat!.Value;
        Assert.False(game.Wake(guard, game.Turn)); // Not sneaking yet
        game.Sneak(thief);
        Assert.False(game.Wake(thief, game.Turn));
        Assert.False(game.Wake(guard, game.Turn - 1));
        Assert.True(game.Wake(guard, game.Turn));
        Assert.True(game.IsCaught(thief));
        Assert.Equal(1, game.Scores[guard]);

        // The other one is too slow, so nobody is left
        game.Sneak(game.CurrentSeat!.Value);
        game.PassTime(TimeSpan.FromMinutes(1));
        game = Copy(game); // After a restart the time starts again
        game.Tick(Nobody);
        Assert.Equal(2, game.Round);
        game.PassTime(TimeSpan.FromMinutes(1));
        game.Tick(Nobody);
        Assert.Equal(3, game.Round);
        Assert.Equal(2, game.Scores[guard]);
        Assert.False(game.IsCaught(thief));
    }

    [Fact]
    public void TheRoundEndsIfTheSleepingPhoneLeaves()
    {
        var game = VolumeGame.Create(3, 0);
        game.Begin(1);
        while (game.Round == 1) game.PlayComputerTurn();
        game.Begin(2);
        var guard = game.Guard;
        game.Tick(seat => seat == guard);
        Assert.Equal(3, game.Round);
    }

    // --- Where's the Fridge? ---

    [Theory]
    [InlineData(2, 4)]
    [InlineData(5, 4)]
    [InlineData(6, 3)]
    public void EverybodyPointsOncePerRound(int players, int rounds)
    {
        var game = FridgeGame.Create(players, 0);
        var turns = new int[players];
        while (game.CurrentSeat is { } seat)
        {
            turns[seat]++;
            Assert.Equal(game.Round == 1, game.Twist == null);
            Assert.False(game.Point(seat, game.Turn, 181));
            Assert.False(game.Point(seat, game.Turn - 1, 0));
            Assert.True(game.Point(seat, game.Turn, seat == 0 ? -10 : 46));
        }
        Assert.All(turns, count => Assert.Equal(rounds, count));
        Assert.Equal([0], game.Winners);
        Assert.Equal(rounds * 5, game.Scores[0]);
        Assert.Equal(players, game.Aims.Count);
        Assert.Equal(rounds, game.Round);
    }

    [Fact]
    public void AThingThatIsNotThereCanBeChangedAndTimeRunsOut()
    {
        var game = FridgeGame.Create(2, 0);
        var target = game.Target;
        Assert.False(game.ChangeTarget(1));
        Assert.True(game.ChangeTarget(0));
        Assert.NotEqual(target, game.Target);
        game.PassTime(TimeSpan.FromMinutes(2));
        game.Tick(Nobody);
        Assert.Equal(1, game.CurrentSeat);
    }

    // --- The Baby ---

    private static BabyGame Baby(params BabyNeed[] needs)
    {
        var game = new BabyGame();
        Assert.True(game.Start(["Ana", "Ben", "Cas"], needs, BabyPace.Wild));
        return game;
    }

    private static void WakeUp(BabyGame game)
    {
        Assert.Equal(BabyStage.Asleep, game.Stage);
        Assert.Null(game.SecondsLeft);
        game.PassTime(TimeSpan.FromMinutes(2));
        game.Tick();
        Assert.Equal(BabyStage.Crying, game.Stage);
    }

    [Fact]
    public void TheBabyCallsEverybodyEquallyOften()
    {
        var game = Baby();
        for (var i = 0; i < 9; i++)
        {
            WakeUp(game);
            var called = game.Called;
            while (game.Stage == BabyStage.Crying)
            {
                Assert.Contains(game.Need, new[] { BabyNeed.Pat, BabyNeed.Tickle }); // This phone can't feel anything else
                var number = game.NeedNumber;
                Assert.True(game.Soothe(number));
                Assert.False(game.Soothe(number));
            }
            Assert.Equal(new BabyEvent(called, true), game.LastEvent);
        }
        Assert.Equal([3, 3, 3], game.Soothed);
        Assert.Equal([0, 0, 0], game.Meltdowns);
    }

    [Fact]
    public void ABabyThatWaitsTooLongHasAMeltdown()
    {
        var game = Baby(BabyNeed.Rock, BabyNeed.Sing);
        WakeUp(game);
        game.PassTime(TimeSpan.FromMinutes(1));
        game.Tick();
        Assert.Equal(1, game.Meltdowns[game.Called]);
        game = Copy(game);
        Assert.Equal(["Ana", "Ben", "Cas"], game.Names);
        Assert.True(game.Finish());
        Assert.False(game.Finish());
        Assert.False(game.Start(["Ana"], [], BabyPace.Calm));
        Assert.True(game.Start(["Ana", "Ben"], [], BabyPace.Calm));
        Assert.Equal([0, 0], game.Meltdowns);
    }

    [Fact]
    public void LookingAtAGameDoesNotChangeWhatIsSaved()
    {
        var hunt = HuntFor(HuntKind.Color);
        var baby = Baby();
        var (huntBefore, babyBefore) = (Snapshot.Save(hunt), Snapshot.Save(baby));
        hunt.Tick(Nobody);
        baby.Tick();
        Assert.Equal(huntBefore, Snapshot.Save(hunt));
        Assert.Equal(babyBefore, Snapshot.Save(baby));
    }

    [Fact]
    public void IdeasAreAllDifferent()
    {
        foreach (var ideas in new[] { ScavengerIdeas.Things, VolumeIdeas.Lines, VolumeIdeas.Dares, FridgeIdeas.Targets, FridgeIdeas.Twists }) Assert.Distinct(ideas);
    }
}
