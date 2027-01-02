using Engines;
using Managers;

namespace UnitTests;

public class PartyTests
{
    private static readonly Func<int, bool> Nobody = _ => false;
    private static T Copy<T>(T game) where T : class => Snapshot.Load<T>(Snapshot.Save(game))!;

    // --- Pointless Court ---

    private static void Plead(PointlessCourtGame game)
    {
        while (game.Speaker is { } speaker) Assert.True(game.Go(speaker, game.Stage));
    }

    [Theory]
    [InlineData(3, 6)]
    [InlineData(4, 8)]
    [InlineData(5, 5)]
    [InlineData(8, 8)]
    public void EveryoneArguesEquallyOften(int players, int cases)
    {
        var game = PointlessCourtGame.Create(players, 0);
        Assert.Equal(cases, game.CaseCount);
        var first = new int[players];
        var second = new int[players];
        while (!game.IsOver)
        {
            Assert.NotEqual(game.Lawyers[0], game.Lawyers[1]);
            first[game.Lawyers[0]]++;
            second[game.Lawyers[1]]++;
            Plead(game);
            foreach (var seat in Enumerable.Range(0, players).Where(game.IsJuror)) Assert.True(game.Vote(seat, 0, true, false));
            game.Tick(Nobody);
            Assert.Equal(CourtStage.Result, game.Stage);
            Assert.True(game.NextCase());
        }
        Assert.Single(first.Distinct());
        Assert.Single(second.Distinct());
        Assert.Equal(players, game.Winners.Count); // The first side always won, so it's a draw
        Assert.All(game.Scores, score => Assert.Equal(cases / players * (players - 2 + PointlessCourtGame.WordBonus), score));
    }

    [Fact]
    public void OnlyTheSpeakerHasTheFloorAndOnlyTheJuryVotes()
    {
        var game = PointlessCourtGame.Create(4, 0);
        Assert.False(game.Go(1, CourtStage.Ready));
        Assert.False(game.Vote(2, 0, false, false));
        Assert.False(game.NextCase());
        Assert.True(game.Go(0, CourtStage.Ready));
        Assert.False(game.Go(0, CourtStage.Ready)); // A second click
        Assert.Equal(CourtStage.FirstPlea, game.Stage);
        Plead(game);
        Assert.False(game.Vote(0, 0, true, true));
        Assert.False(game.Vote(2, 2, true, true));
        Assert.True(game.Vote(2, 1, true, true));
        Assert.False(game.Vote(2, 0, true, true));
        game.Tick(Nobody);
        Assert.Equal(CourtStage.Vote, game.Stage);
        Assert.True(game.Vote(3, 0, false, true));
        game.Tick(Nobody);
        Assert.Equal([1, 2, 0, 0], game.Scores); // Half of the jury isn't enough for the first word
    }

    [Fact]
    public void TheCourtGoesOnWithoutWhoeverIsLateOrGone()
    {
        var game = PointlessCourtGame.Create(4, 0);
        game.Tick(seat => seat == 0);
        Assert.Equal(CourtStage.Swap, game.Stage);
        game.Go(1, CourtStage.Swap);
        game.PassTime(TimeSpan.FromSeconds(31));
        game.Tick(Nobody);
        Assert.Equal(CourtStage.Vote, game.Stage);
        game.Vote(3, 1, false, false);
        game.Tick(seat => seat == 2);
        Assert.Equal([0, 1, 0, 0], game.Scores);
        game.NextCase();
        game.Tick(_ => true);
        Assert.Equal(CourtStage.Result, game.Stage);
        Assert.Equal([0, 1, 0, 0], game.Scores);
    }

    [Fact]
    public void ACaseGoesOnAfterARestart()
    {
        var game = PointlessCourtGame.Create(3, 0);
        game.Go(0, CourtStage.Ready);
        game.PassTime(TimeSpan.FromSeconds(29));
        var copy = Copy(game);
        copy.Tick(Nobody);
        Assert.Equal(CourtStage.FirstPlea, copy.Stage);
        Assert.Equal(game.WordOf(1), copy.WordOf(1));
        Assert.InRange(copy.TimeLeft!.Value.TotalSeconds, 28, 30);
        var saved = Snapshot.Save(copy);
        copy.Tick(Nobody);
        Assert.Equal(saved, Snapshot.Save(copy));
    }

    // --- Kick the Jukebox ---

    private static void Skip(KickTheJukeboxGame game, double seconds, Func<int, bool>? isAutomatic = null)
    {
        game.PassTime(TimeSpan.FromSeconds(seconds));
        game.Tick(isAutomatic ?? Nobody);
    }

    private static KickTheJukeboxGame Started(int players)
    {
        var game = KickTheJukeboxGame.Create(players, 0);
        Assert.True(game.StartShift());
        Skip(game, 9);
        return game;
    }

    private static int OwnerOf(KickTheJukeboxGame game, int machine) => Enumerable.Range(0, game.Players).Single(seat => game.MachinesOf(seat).Contains(machine));
    private static int ReaderOf(KickTheJukeboxGame game, int symptom) => Enumerable.Range(0, game.Players).Single(seat => game.SymptomsOf(seat).Contains(symptom));
    private static bool Solve(KickTheJukeboxGame game, int seat)
    {
        var breakdown = game.BreakdownOf(seat)!;
        return game.Repair(OwnerOf(game, breakdown.Machine), breakdown.Machine, game.CureFor(breakdown.Symptom));
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(8)]
    public void AGoodTeamGetsThroughAllShifts(int players)
    {
        var game = KickTheJukeboxGame.Create(players, 0);
        for (var step = 0; !game.IsOver; step++)
        {
            Assert.InRange(step, 0, 500);
            if (step % 9 == 0) { game = Copy(game); game.Tick(Nobody); }
            if (game.IsBreak) Assert.True(game.StartShift());
            Skip(game, 3);
            for (var seat = 0; seat < players && !game.IsBreak && !game.IsOver; seat++)
            {
                if (game.BreakdownOf(seat) != null) Assert.True(Solve(game, seat));
            }
        }
        Assert.Equal(KickTheJukeboxGame.Shifts, game.Shift);
        Assert.Equal(players, game.Winners.Count);
    }

    [Fact]
    public void ItTakesThreePeopleToRepairAMachine()
    {
        for (var i = 0; i < 20; i++)
        {
            var game = Started(3);
            var breakdown = game.BreakdownOf(0)!;
            Assert.Equal(3, new[] { 0, OwnerOf(game, breakdown.Machine), ReaderOf(game, breakdown.Symptom) }.Distinct().Count());
            var all = Enumerable.Range(0, 3).Select(seat => game.BreakdownOf(seat)!.Machine);
            Assert.Equal(3, all.Distinct().Count());
        }
    }

    [Fact]
    public void AWrongFixCostsPower()
    {
        var game = Started(3);
        var breakdown = game.BreakdownOf(0)!;
        var owner = OwnerOf(game, breakdown.Machine);
        Assert.False(game.Repair((owner + 1) % 3, breakdown.Machine, 0));
        Assert.False(game.Repair(owner, 99, 0));
        Assert.False(game.Repair(owner, breakdown.Machine, 4));
        Assert.True(game.Repair(owner, breakdown.Machine, (game.CureFor(breakdown.Symptom) + 1) % 4));
        Assert.Equal(95, game.Power);
        Assert.Equal(RepairNews.Wrong, game.Last!.News);
        Assert.True(Solve(game, 0));
        Assert.Equal(97, game.Power);
        Assert.Equal(1, game.Done);
        Assert.Equal(1, game.Repairs[owner]);
        Assert.True(game.Repair(owner, breakdown.Machine, 0)); // A second tap
        Assert.Equal(97, game.Power);
    }

    [Fact]
    public void DoingNothingEndsInTheDark()
    {
        var game = Started(4);
        for (var i = 0; !game.IsOver; i++)
        {
            Assert.InRange(i, 0, 100);
            Skip(game, 4);
        }
        Assert.Equal(0, game.Power);
        Assert.Empty(game.Winners);
        Assert.False(game.StartShift());
    }

    [Fact]
    public void OthersTakeOverFromWhoeverLeaves()
    {
        var game = Started(3);
        game.Tick(seat => seat == 1);
        Assert.Empty(game.MachinesOf(1));
        Assert.Empty(game.SymptomsOf(1));
        Assert.Null(game.BreakdownOf(1));
        Assert.Equal(9, game.MachinesOf(0).Count + game.MachinesOf(2).Count);
        Skip(game, 4, seat => seat == 1);
        Assert.Null(game.BreakdownOf(1));
        Assert.True(Solve(game, 0));
        game.Tick(seat => seat != 0);
        Assert.Equal(9, game.MachinesOf(0).Count);
    }

    [Fact]
    public void BreakdownsGetTheirTimeBackAfterARestart()
    {
        var game = Started(3);
        Skip(game, 30);
        var copy = Copy(game);
        copy.Tick(Nobody);
        Assert.InRange(copy.TimeLeft(copy.BreakdownOf(0)!).TotalSeconds, 38, 40);
        var saved = Snapshot.Save(copy);
        copy.Tick(Nobody);
        Assert.Equal(saved, Snapshot.Save(copy));
    }

    [Fact]
    public void TheComputerCannotTakeASeat()
    {
        var room = new GameRoom<PointlessCourtGame>("ABCD", false);
        var host = room.Join("Ann")!;
        room.Join("Ben");
        Assert.False(room.Start(host, 1));
        Assert.False(room.Start(host, 0));
        room.Join("Cas");
        Assert.True(room.Start(host, 0));
    }
}
