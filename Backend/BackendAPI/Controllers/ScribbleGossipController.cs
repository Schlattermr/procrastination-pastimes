using BackendAPI.DTOs;
using BackendAPI.Services;
using Engines;
using Managers;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

// Only for friends: there is nothing to play alone, and no results are recorded
public class ScribbleGossipController(RoomManager<ScribbleGossipGame> rooms, ResultRecorder results)
    : RoomController<ScribbleGossipGame>(rooms, results, null)
{
    private const int MaxBytes = 200_000;

    [HttpPost("{code}/{seatId:guid}/write")]
    public Task<IActionResult> Write(string code, Guid seatId, ScribbleWriteDto page) =>
        PlayAsync(code, seatId, (game, seat) => game.Write(seat, page.Text), "That came too late, or can't be used.");

    [HttpPost("{code}/{seatId:guid}/draw")]
    [RequestSizeLimit(MaxBytes)]
    public Task<IActionResult> Draw(string code, Guid seatId, ScribbleDrawDto page) =>
        PlayAsync(code, seatId, (game, seat) => game.Draw(seat, page.Drawing), "That came too late, or can't be used.");

    [HttpPost("{code}/{seatId:guid}/turn")]
    public Task<IActionResult> Turn(string code, Guid seatId, ScribbleTurnDto turn) =>
        PlayAsync(code, seatId, (game, seat) => game.Turn(seat, turn.After), "Somebody else turns the page.");

    [HttpPost("{code}/{seatId:guid}/like")]
    public Task<IActionResult> Like(string code, Guid seatId, ScribbleLikeDto like) =>
        PlayAsync(code, seatId, (game, seat) => game.Like(seat, like.Book, like.Page), "You can't give that page a heart.");

    /// <summary>A drawing never changes, so browsers only ask for it once</summary>
    [HttpGet("{code}/{seatId:guid}/drawing/{book:int}/{page:int}")]
    public IActionResult Drawing(string code, Guid seatId, int book, int page) =>
        Look(code, seatId, (game, seat) => game.Look(seat, book, page)?.Drawing);

    protected override object GameView(ScribbleGossipGame game, int you)
    {
        object Page(ScribblePage page) => new
        {
            seat = page.Author,
            text = page.Text,
            drawing = page.IsDrawing,
            missed = page.IsMissed,
            hearts = page.Hearts.Count,
            liked = page.Hearts.Contains(you)
        };
        var isReveal = game.Stage == ScribbleStage.Reveal;
        var book = game.BookOf(you);
        return new
        {
            id = game.Id,
            live = true,
            turn = game.CurrentSeat,
            stage = game.Stage.ToString(),
            round = game.Round + 1,
            rounds = game.Rounds,
            secondsLeft = (int)Math.Ceiling(game.TimeLeft.TotalSeconds),
            // What the others write or draw stays secret until the books are opened
            ready = isReveal ? null : Enumerable.Range(0, game.Players).Select(game.IsReady).ToList(),
            ideas = game.Stage == ScribbleStage.Write ? game.IdeasFor(you) : null,
            task = game.PageFor(you) is { } page ? new { book, page, content = Page(game.Look(you, book, page)!) } : null,
            open = isReveal ? game.OpenBook : (int?)null,
            turned = game.Turned,
            canTurn = game.CanTurn(you),
            lastPage = game.IsLastPage,
            books = isReveal ? Enumerable.Range(0, game.Players).Select(i => game.ShownPages(i).Select(Page).ToList()).ToList() : null,
            hearts = game.IsOver ? Enumerable.Range(0, game.Players).Select(game.HeartsOf).ToList() : null
        };
    }
}
