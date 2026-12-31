namespace Managers;

/// <summary>
/// The 10,000 most used passwords of at least 8 characters, which are the first that attackers try.
/// From SecLists (MIT license), Passwords/Common-Credentials/xato-net-10-million-passwords-100000.txt
/// at commit f79c915b715cd42f08358999605e04fa0874dfe3.
/// </summary>
public static class CommonPasswords
{
    private static readonly Lazy<HashSet<string>> Passwords = new(() =>
    {
        using var stream = typeof(CommonPasswords).Assembly.GetManifestResourceStream("common-passwords.txt")!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd().Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
    });

    public static bool Contains(string password) => Passwords.Value.Contains(password);
}
