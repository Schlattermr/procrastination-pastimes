using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class ControlRoomController(RoomManager<ControlRoomGame> rooms, ResultRecorder results)
    : RoomController<ControlRoomGame>(rooms, results, null)
{
    // Someone else may just have ended the shift, which is no mistake
    [HttpPost("{code}/{seatId:guid}/repair")]
    public Task<IActionResult> Repair(string code, Guid seatId, RepairDto repair) =>
        PlayAsync(code, seatId, (game, seat) => game.IsBreak || game.IsOver || game.Repair(seat, repair.Machine, repair.Fix), "That machine isn't yours.");

    // The alarm may just have ended
    [HttpPost("{code}/{seatId:guid}/alarm")]
    public Task<IActionResult> Alarm(string code, Guid seatId, AlarmDto alarm) =>
        PlayAsync(code, seatId, (game, seat) => game.Alarm == null || game.PressAlarm(seat, alarm.Button), "There is no such button.");

    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.Shift != next.AfterRound || !game.IsBreak || game.StartShift(), "The shift can't start now.");

    // Players only get what they have to tell the others: their own breakdown, pages and machines, and the right button of an alarm if they are the one who knows
    protected override object GameView(ControlRoomGame game, int you) => new
    {
        live = true,
        turn = game.CurrentSeat,
        shift = game.Shift,
        shifts = ControlRoomGame.Shifts,
        isBreak = game.IsBreak,
        power = game.Power,
        done = game.Done,
        goal = game.Goal,
        @event = game.Event.ToString(),
        fixes = game.Fixes,
        machines = game.MachinesOf(you).Select(i => new { id = i, name = game.Machines[i] }).ToList(),
        pages = game.SymptomsOf(you).Select(i => new { symptom = game.Symptoms[i], fix = game.Fixes[game.CureFor(i)] }).ToList(),
        breakdown = game.BreakdownOf(you) is { } breakdown ? new
        {
            machine = game.Report(game.Machines[breakdown.Machine]),
            symptom = game.Report(game.Symptoms[breakdown.Symptom]),
            secondsLeft = Math.Round(game.TimeLeft(breakdown).TotalSeconds, 1),
            seconds = game.TimeToFix
        } : null,
        alarm = game.Alarm is { } alarm ? new
        {
            buttons = ControlRoomGame.AlarmButtons,
            button = alarm.Knower == you ? ControlRoomGame.AlarmButtons[alarm.Button] : null, // For the others to find out
            secondsLeft = (int)Math.Ceiling(game.TimeLeft(alarm).TotalSeconds),
            pressed = alarm.Pressed
        } : null,
        // Not after a shift: the machines are others by then
        last = game.Last is { } last && !game.IsBreak ? new { number = last.Number, news = last.News.ToString(), seat = last.Seat, machine = game.Machines[last.Machine] } : null,
        repairs = game.Repairs
    };
}
