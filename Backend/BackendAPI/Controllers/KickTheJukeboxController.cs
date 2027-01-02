using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for people: there is nothing to play alone, and no results are recorded
public class KickTheJukeboxController(RoomManager<KickTheJukeboxGame> rooms, ResultRecorder results)
    : RoomController<KickTheJukeboxGame>(rooms, results, null)
{
    // Someone else may just have ended the shift, which is no mistake
    [HttpPost("{code}/{seatId:guid}/repair")]
    public Task<IActionResult> Repair(string code, Guid seatId, RepairDto repair) =>
        PlayAsync(code, seatId, (game, seat) => game.IsBreak || game.IsOver || game.Repair(seat, repair.Machine, repair.Fix), "That machine isn't yours.");

    [HttpPost("{code}/{seatId:guid}/next")]
    public Task<IActionResult> Next(string code, Guid seatId, NextRoundDto next) =>
        PlayAsync(code, seatId, (game, _) => game.Shift != next.AfterRound || !game.IsBreak || game.StartShift(), "The shift can't start now.");

    // Players only get what they have to tell the others: their own breakdown, pages and machines
    protected override object GameView(KickTheJukeboxGame game, int you) => new
    {
        live = true,
        turn = game.CurrentSeat,
        shift = game.Shift,
        shifts = KickTheJukeboxGame.Shifts,
        isBreak = game.IsBreak,
        power = game.Power,
        done = game.Done,
        goal = game.Goal,
        fixes = KickTheJukeboxGame.Fixes,
        machines = game.MachinesOf(you).Select(i => new { id = i, name = game.Machines[i] }).ToList(),
        pages = game.SymptomsOf(you).Select(i => new { symptom = game.Symptoms[i], fix = KickTheJukeboxGame.Fixes[game.CureFor(i)] }).ToList(),
        breakdown = game.BreakdownOf(you) is { } breakdown ? new
        {
            machine = game.Machines[breakdown.Machine],
            symptom = game.Symptoms[breakdown.Symptom],
            secondsLeft = Math.Round(game.TimeLeft(breakdown).TotalSeconds, 1),
            seconds = game.TimeToFix
        } : null,
        // Not after a shift: the machines are others by then
        last = game.Last is { } last && !game.IsBreak ? new { number = last.Number, news = last.News.ToString(), seat = last.Seat, machine = game.Machines[last.Machine] } : null,
        repairs = game.Repairs
    };
}
