using Managers;

namespace UnitTests;

public class LoginTests
{
    private class Clock : TimeProvider
    {
        public DateTimeOffset Now = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [Fact]
    public void SessionStopsWorkingAfterLogout()
    {
        var sessions = new LoginSessions(new Clock());
        var (first, second) = (sessions.Create(1), sessions.Create(1));
        Assert.True(sessions.Use(first));

        sessions.End(first);

        Assert.False(sessions.Use(first));
        Assert.True(sessions.Use(second));
    }

    [Fact]
    public void SessionExpiresOnlyWhenIdle()
    {
        var clock = new Clock();
        var sessions = new LoginSessions(clock);
        var id = sessions.Create(1);

        clock.Now += TimeSpan.FromHours(7);
        Assert.True(sessions.Use(id));
        clock.Now += TimeSpan.FromHours(7);
        Assert.True(sessions.Use(id));
        clock.Now += TimeSpan.FromHours(9);
        Assert.False(sessions.Use(id));
    }

    [Fact]
    public void AUserCanBeLoggedOutEverywhereEvenAfterARestart()
    {
        var before = new LoginSessions(TimeProvider.System);
        var (phone, laptop, other) = (before.Create(1), before.Create(1), before.Create(2));
        var after = new LoginSessions(TimeProvider.System);
        foreach (var (id, data) in before.TakeUsed()) Assert.True(after.Restore(id, data, DateTime.UtcNow));
        Assert.True(after.Use(phone));

        after.EndAll(1);

        Assert.False(after.Use(phone));
        Assert.False(after.Use(laptop));
        Assert.True(after.Use(other));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("made-up")]
    public void UnknownSessionsAreRejected(string? id) => Assert.False(new LoginSessions(new Clock()).Use(id));

    [Theory]
    [InlineData("password123", true)]
    [InlineData("PassWord123", true)]
    [InlineData("12345678", true)]
    [InlineData("four quiet otters juggling", false)]
    public void FindsCommonPasswords(string candidate, bool isCommon) => Assert.Equal(isCommon, CommonPasswords.Contains(candidate));
}
