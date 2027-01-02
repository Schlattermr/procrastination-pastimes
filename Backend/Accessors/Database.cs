using Microsoft.Data.Sqlite;

namespace Accessors;

#pragma warning disable CA2100 // The queries are written in the accessors; values from players are always parameters

/// <summary>The SQLite file with everything that is kept. Values from players go in as parameters, never in the text of a query.</summary>
public sealed class Database(string file) : IDisposable
{
    private readonly string connectionString = new SqliteConnectionStringBuilder { DataSource = file, ForeignKeys = true }.ToString();

    // SQLite writes one thing at a time. Waiting here is quicker than letting it find out that the file is busy.
    private readonly SemaphoreSlim writing = new(1);

    public string File => file;

    /// <summary>Outside the project, so nobody can commit players' accounts by accident</summary>
    public static string DefaultFile
    {
        get
        {
            var folder = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.DoNotVerify);
            return folder == "" ? throw new InvalidOperationException("This user has no home folder. Set DatabaseFile to where the database should be.")
                : Path.Combine(folder, "ProcrastinationPastimes", "arcade.db");
        }
    }

    /// <summary>Makes the file if there is none, and adds the tables and games that are missing</summary>
    public async Task CreateAsync()
    {
        var folder = Path.GetDirectoryName(Path.GetFullPath(file))!;
        if (OperatingSystem.IsWindows()) Directory.CreateDirectory(folder);
        else Directory.CreateDirectory(folder, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute); // Nobody else on this computer

        using var schema = new StreamReader(typeof(Database).Assembly.GetManifestResourceStream("schema.sql")!);
        // The log lets players read while something is written. This setting stays in the file, and can't be in a transaction.
        await using (var connection = await OpenAsync())
        {
            await using var command = new SqliteCommand("PRAGMA journal_mode = WAL", connection);
            await command.ExecuteNonQueryAsync();
        }
        await ExecuteAsync(await schema.ReadToEndAsync());
    }

    /// <summary>Runs a SELECT. Numbers come back as long, and dates as text.</summary>
    public async Task<List<Dictionary<string, object>>> QueryAsync(string query, Dictionary<string, object>? parameters = null)
    {
        await using var connection = await OpenAsync();
        await using var command = Command(query, parameters, connection, null);
        await using var reader = await command.ExecuteReaderAsync();

        var rows = new List<Dictionary<string, object>>();
        while (await reader.ReadAsync())
        {
            rows.Add(Enumerable.Range(0, reader.FieldCount).ToDictionary(reader.GetName, reader.GetValue));
        }
        return rows;
    }

    /// <summary>Runs an INSERT, UPDATE or DELETE, and returns how many rows it changed</summary>
    public Task<int> ExecuteAsync(string query, Dictionary<string, object>? parameters = null) => ExecuteManyAsync(query, [parameters]);

    /// <summary>Runs the same query with each set of parameters. Either all of it happens or nothing.</summary>
    public async Task<int> ExecuteManyAsync(string query, IEnumerable<Dictionary<string, object>?> parameterSets)
    {
        await writing.WaitAsync();
        try
        {
            await using var connection = await OpenAsync();
            await using var transaction = connection.BeginTransaction(); // Rolls back if it isn't committed
            var changed = 0;
            foreach (var parameters in parameterSets)
            {
                await using var command = Command(query, parameters, connection, transaction);
                changed += Math.Max(await command.ExecuteNonQueryAsync(), 0);
            }
            await transaction.CommitAsync();
            return changed;
        }
        finally
        {
            writing.Release();
        }
    }

    public void Dispose()
    {
        writing.Dispose();
        using var connection = new SqliteConnection(connectionString);
        SqliteConnection.ClearPool(connection); // Lets go of the file
    }

    private async Task<SqliteConnection> OpenAsync()
    {
        var connection = new SqliteConnection(connectionString);
        try
        {
            await connection.OpenAsync();
            // Doesn't wait for the disk after every change, which wears out memory cards. A power cut can undo the last moments, but not damage the file.
            await using var command = new SqliteCommand("PRAGMA synchronous = NORMAL", connection);
            await command.ExecuteNonQueryAsync();
            return connection;
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    private static SqliteCommand Command(string query, Dictionary<string, object>? parameters, SqliteConnection connection, SqliteTransaction? transaction)
    {
        var command = new SqliteCommand(query, connection, transaction);
        foreach (var (name, value) in parameters ?? []) command.Parameters.AddWithValue(name, value);
        return command;
    }
}
