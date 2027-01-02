using System.Globalization;

namespace Accessors;

public record SavedGameRow(string Kind, string Id, byte[] Data, DateTime SavedAt);

/// <summary>Stores games in progress and logins, so they survive a restart of the API</summary>
public class SavedGameAccessor(Database database)
{
    public async Task<List<SavedGameRow>> LoadAllAsync()
    {
        var rows = await database.QueryAsync("SELECT Kind, Id, Data, SavedAt FROM SavedGames");
        return rows.Select(row => new SavedGameRow((string)row["Kind"], (string)row["Id"], (byte[])row["Data"],
            DateTime.Parse((string)row["SavedAt"], CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind))).ToList();
    }

    public Task SaveAsync(IEnumerable<SavedGameRow> games) => database.ExecuteManyAsync(@"
        INSERT INTO SavedGames (Kind, Id, Data, SavedAt) VALUES (@Kind, @Id, @Data, @SavedAt)
        ON CONFLICT (Kind, Id) DO UPDATE SET Data = excluded.Data, SavedAt = excluded.SavedAt",
        games.Select(game => new Dictionary<string, object>
        {
            { "@Kind", game.Kind }, { "@Id", game.Id }, { "@Data", game.Data }, { "@SavedAt", game.SavedAt.ToString("O", CultureInfo.InvariantCulture) }
        }));

    public Task DeleteAsync(IEnumerable<(string Kind, string Id)> games) => database.ExecuteManyAsync(
        "DELETE FROM SavedGames WHERE Kind = @Kind AND Id = @Id",
        games.Select(game => new Dictionary<string, object> { { "@Kind", game.Kind }, { "@Id", game.Id } }));
}
