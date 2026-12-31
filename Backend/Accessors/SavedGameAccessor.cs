namespace Accessors;

public record SavedGameRow(string Kind, string Id, byte[] Data, DateTime SavedAt);

/// <summary>Stores games in progress and logins, so they survive a restart of the API</summary>
public class SavedGameAccessor
{
    public async Task<List<SavedGameRow>> LoadAllAsync(string connectionString)
    {
        var rows = await DatabaseUtilities.ExecuteQueryAsync("SELECT Kind, Id, Data, SavedAt FROM SavedGames", null, connectionString);
        return rows.Select(row => new SavedGameRow((string)row["Kind"], (string)row["Id"], (byte[])row["Data"], (DateTime)row["SavedAt"])).ToList();
    }

    public Task SaveAsync(string kind, string id, byte[] data, string connectionString) => DatabaseUtilities.ExecuteNonQueryAsync(@"
        UPDATE SavedGames SET Data = @Data, SavedAt = SYSUTCDATETIME() WHERE Kind = @Kind AND Id = @Id;
        IF @@ROWCOUNT = 0 INSERT INTO SavedGames (Kind, Id, Data) VALUES (@Kind, @Id, @Data);",
        new() { { "@Kind", kind }, { "@Id", id }, { "@Data", data } }, connectionString);

    public Task DeleteAsync(string kind, string id, string connectionString) => DatabaseUtilities.ExecuteNonQueryAsync(
        "DELETE FROM SavedGames WHERE Kind = @Kind AND Id = @Id", new() { { "@Kind", kind }, { "@Id", id } }, connectionString);
}
