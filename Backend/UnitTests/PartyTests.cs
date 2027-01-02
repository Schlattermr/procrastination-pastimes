using Engines;
using Managers;

namespace UnitTests;

public class PartyTests
{
    private static readonly Func<int, bool> Nobody = _ => false;
    private static T Copy<T>(T game) where T : class => Snapshot.Load<T>(Snapshot.Save(game))!;

    // --- The Jury ---

    private static void Plead(JuryGame game)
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
        var game = JuryGame.Create(players, 0);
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
        Assert.All(game.Scores, score => Assert.Equal(cases / players * (players - 2 + JuryGame.WordBonus), score));
    }

    [Fact]
    public void OnlyTheSpeakerHasTheFloorAndOnlyTheJuryVotes()
    {
        var game = JuryGame.Create(4, 0);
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
        var game = JuryGame.Create(4, 0);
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
        var game = JuryGame.Create(3, 0);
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

    [Fact]
    public void EveryKindOfCaseComesUpAndNeverTwiceInARow()
    {
        Assert.Distinct(JuryIdeas.Cases.Select(item => (item.First, item.Second)));
        Assert.Distinct(JuryIdeas.Words);
        Assert.Distinct(JuryIdeas.Twists);
        Assert.Distinct(JuryIdeas.Objections);
        Assert.All(Enumerable.Range(3, 6), players =>
        {
            var game = JuryGame.Create(players, 0);
            var kinds = new List<CaseKind>();
            var words = new List<string>();
            var twists = 0;
            while (!game.IsOver)
            {
                kinds.Add(game.Case.Kind);
                words.AddRange([game.WordOf(0), game.WordOf(1)]);
                Assert.False(game.Case.Mentions(game.WordOf(0)) || game.Case.Mentions(game.WordOf(1)));
                if (game.Twist != null) twists++;
                Plead(game);
                game.PassTime(TimeSpan.FromMinutes(1));
                game.Tick(Nobody);
                game.NextCase();
            }
            Assert.Equal(5, kinds.Distinct().Count());
            Assert.All(kinds.Zip(kinds.Skip(1)), pair => Assert.NotEqual(pair.First, pair.Second));
            Assert.Distinct(words);
            Assert.Equal(game.CaseCount / 2, twists);
        });
    }

    [Fact]
    public void OneJurorCanObjectToEachPlea()
    {
        var game = JuryGame.Create(4, 0);
        Assert.False(game.Object(2)); // Nobody is speaking yet
        game.Go(0, CourtStage.Ready);
        Assert.False(game.Object(1)); // The other speaker
        Assert.Null(game.Objection);
        Assert.True(game.Object(2));
        Assert.False(game.Object(3));
        Assert.Equal(2, game.Objector);
        Assert.InRange(game.TimeLeft!.Value.TotalSeconds, 38, 40);
        var first = Copy(game).Objection;
        Assert.Equal(game.Objection, first);
        game.Go(0, CourtStage.FirstPlea);
        Assert.Null(game.Objection);
        game.Go(1, CourtStage.Swap);
        Assert.True(game.Object(2));
        Assert.NotEqual(first, game.Objection);
    }

    // --- Control Room ---

    private static void Skip(ControlRoomGame game, double seconds, Func<int, bool>? isAutomatic = null)
    {
        game.PassTime(TimeSpan.FromSeconds(seconds));
        game.Tick(isAutomatic ?? Nobody);
    }

    private static ControlRoomGame Started(int players)
    {
        var game = ControlRoomGame.Create(players, 0);
        Assert.True(game.StartShift());
        Skip(game, 9);
        return game;
    }

    private static int OwnerOf(ControlRoomGame game, int machine) => Enumerable.Range(0, game.Players).Single(seat => game.MachinesOf(seat).Contains(machine));
    private static int ReaderOf(ControlRoomGame game, int symptom) => Enumerable.Range(0, game.Players).Single(seat => game.SymptomsOf(seat).Contains(symptom));
    private static bool Solve(ControlRoomGame game, int seat)
    {
        var breakdown = game.BreakdownOf(seat)!;
        return game.Repair(OwnerOf(game, breakdown.Machine), breakdown.Machine, game.CureFor(breakdown.Symptom));
    }

    private static void TurnOffAlarm(ControlRoomGame game)
    {
        for (var seat = 0; seat < game.Players && game.Alarm is { } alarm; seat++) Assert.True(game.PressAlarm(seat, alarm.Button));
    }

    /// <summary>Repairs until something happens, which is different in every game</summary>
    private static ControlRoomGame PlayUntil(int players, Func<ControlRoomGame, bool> happens, bool withAlarms = true)
    {
        for (var attempt = 0; attempt < 200; attempt++)
        {
            var game = ControlRoomGame.Create(players, 0);
            while (!game.IsOver && !happens(game))
            {
                if (game.IsBreak) game.StartShift();
                if (withAlarms) TurnOffAlarm(game);
                Skip(game, 3);
                for (var seat = 0; seat < players && !game.IsBreak && !game.IsOver && !happens(game); seat++)
                {
                    if (game.BreakdownOf(seat) != null) Solve(game, seat);
                }
            }
            if (!game.IsOver) return game;
        }
        throw new InvalidOperationException("It never happened.");
    }

    [Fact]
    public void EveryoneHasToTurnOffTheAlarm()
    {
        var game = PlayUntil(3, game => game.Alarm != null);
        Assert.Equal(2, game.Shift);
        game = Copy(game);
        game.Tick(Nobody);
        var alarm = game.Alarm!;
        Assert.InRange(game.TimeLeft(alarm).TotalSeconds, 13, 15);
        Assert.False(game.PressAlarm(0, 4));

        var before = game.Power;
        Assert.True(game.PressAlarm(0, (alarm.Button + 1) % 4));
        Assert.InRange(before - game.Power, 5, 10);
        Assert.Equal(RepairNews.AlarmWrong, game.Last!.News);
        Assert.True(game.PressAlarm(0, alarm.Button));
        Assert.True(game.PressAlarm(1, alarm.Button));
        Assert.NotNull(game.Alarm);
        game.Tick(seat => seat == 2); // Whoever leaves isn't missed
        Assert.Null(game.Alarm);
        Assert.Equal(RepairNews.AlarmOff, game.Last.News);
        Assert.False(game.PressAlarm(0, alarm.Button));
    }

    [Fact]
    public void RepairsWaitForTheAlarmWhichCostsPowerIfItIsMissed()
    {
        var game = PlayUntil(3, game => game.Alarm != null);
        var waiting = Enumerable.Range(0, 3).Select(game.BreakdownOf).FirstOrDefault(breakdown => breakdown != null);
        var left = waiting == null ? default : game.TimeLeft(waiting);
        var power = game.Power;
        Skip(game, 16);
        Assert.Null(game.Alarm);
        Assert.Equal(power - 12, game.Power);
        Assert.Equal(RepairNews.AlarmMissed, game.Last!.News);
        if (waiting != null) Assert.InRange(game.TimeLeft(waiting).TotalSeconds, left.TotalSeconds - 1, left.TotalSeconds + 1);
    }

    [Theory]
    [InlineData(ShiftEvent.MovingDay)]
    [InlineData(ShiftEvent.GustOfWind)]
    public void HalfwayThroughSomeShiftsEverythingMoves(ShiftEvent shiftEvent)
    {
        var game = PlayUntil(3, game => game.Event == shiftEvent && !game.IsBreak);
        IReadOnlyList<int>[] Owned() => [.. Enumerable.Range(0, 3).Select(seat => shiftEvent == ShiftEvent.MovingDay ? game.MachinesOf(seat) : game.SymptomsOf(seat))];
        var before = Owned();
        while (game.Last?.News != RepairNews.Moved)
        {
            TurnOffAlarm(game);
            Skip(game, 3);
            for (var seat = 0; seat < 3 && game.Last?.News != RepairNews.Moved; seat++) if (game.BreakdownOf(seat) != null) Solve(game, seat);
        }
        Assert.Equal(game.Goal / 2, game.Done);
        var after = Owned();
        for (var seat = 0; seat < 3; seat++) Assert.Equal(before[seat], after[(seat + 1) % 3]);
        if (shiftEvent != ShiftEvent.MovingDay) return;
        var power = game.Power;
        Assert.True(game.Repair(0, before[0][0], 0)); // Their finger was already on the way
        Assert.Equal(power, game.Power);
    }

    [Fact]
    public void EveryShiftIsDifferent()
    {
        var seen = new HashSet<ShiftEvent>();
        for (var i = 0; i < 60; i++)
        {
            var events = new List<ShiftEvent>();
            PlayUntil(2, game =>
            {
                if (events.Count < game.Shift) events.Add(game.Event);
                return events.Count == ControlRoomGame.Shifts;
            });
            Assert.Equal(ShiftEvent.None, events[0]);
            Assert.Distinct(events);
            Assert.Single(events, item => item >= ShiftEvent.Whispers);
            seen.UnionWith(events);
        }
        Assert.Equal(Enum.GetValues<ShiftEvent>().Length, seen.Count);
    }

    [Fact]
    public void BadReceptionLeavesEnoughToGuess()
    {
        Assert.Equal("J_k_b_x", ControlRoomGame.Garble("Jukebox"));
        Assert.Distinct(ControlRoomGame.AllMachines.Select(ControlRoomGame.Garble));
        Assert.Distinct(ControlRoomGame.AllSymptoms.Select(ControlRoomGame.Garble));
        Assert.Distinct(ControlRoomGame.AllFixes);
        Assert.All(ControlRoomGame.AllFixes, fix => Assert.InRange(fix.Length, 1, 6));
        Assert.True(ControlRoomGame.AllMachines.Count >= ControlRoomGame.MaxSeats * ControlRoomGame.MachinesEach);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(8)]
    public void AGoodTeamGetsThroughAllShifts(int players)
    {
        var game = ControlRoomGame.Create(players, 0);
        for (var step = 0; !game.IsOver; step++)
        {
            Assert.InRange(step, 0, 500);
            if (step % 9 == 0) { game = Copy(game); game.Tick(Nobody); }
            if (game.IsBreak) Assert.True(game.StartShift());
            Skip(game, 3);
            TurnOffAlarm(game);
            for (var seat = 0; seat < players && !game.IsBreak && !game.IsOver; seat++)
            {
                if (game.BreakdownOf(seat) != null) Assert.True(Solve(game, seat));
            }
        }
        Assert.Equal(ControlRoomGame.Shifts, game.Shift);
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
        var room = new GameRoom<JuryGame>("ABCD", false);
        var host = room.Join("Ann")!;
        room.Join("Ben");
        Assert.False(room.Start(host, 1));
        Assert.False(room.Start(host, 0));
        room.Join("Cas");
        Assert.True(room.Start(host, 0));
    }
}
