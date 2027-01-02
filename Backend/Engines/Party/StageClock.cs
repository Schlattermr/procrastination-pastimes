namespace Engines;

/// <summary>
/// The time limit of one stage of a party game. Only its length is saved: after a restart the stage gets its whole time again.
/// It waits while nobody is watching the game.
/// </summary>
public class StageClock
{
    private static readonly TimeSpan LongestBreak = TimeSpan.FromSeconds(5);

    private double? seconds;
    [NonSerialized] private DateTime endsAt;
    [NonSerialized] private DateTime lastTick;

    public bool IsUp => seconds != null && lastTick != default && DateTime.UtcNow >= endsAt;
    public int? SecondsLeft => seconds == null ? null
        : lastTick == default ? (int)Math.Ceiling(seconds.Value)
        : Math.Max(0, (int)Math.Ceiling((endsAt - DateTime.UtcNow).TotalSeconds));

    /// <param name="limit">Null for a stage that waits for somebody</param>
    public void Start(double? limit)
    {
        seconds = limit;
        lastTick = DateTime.UtcNow;
        endsAt = lastTick.AddSeconds(limit ?? 0);
    }

    public void Tick()
    {
        if (lastTick == default) Start(seconds);
        var now = DateTime.UtcNow;
        if (now - lastTick > LongestBreak) endsAt += now - lastTick;
        lastTick = now;
    }

    /// <summary>Makes the time run out this much sooner</summary>
    public void PassTime(TimeSpan time) => endsAt -= time;
}
