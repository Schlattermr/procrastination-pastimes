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
        var (first, second) = (sessions.Create(), sessions.Create());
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
        var id = sessions.Create();

        clock.Now += TimeSpan.FromHours(7);
        Assert.True(sessions.Use(id));
        clock.Now += TimeSpan.FromHours(7);
        Assert.True(sessions.Use(id));
        clock.Now += TimeSpan.FromHours(9);
        Assert.False(sessions.Use(id));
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
