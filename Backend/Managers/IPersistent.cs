namespace Managers;

public record SavedEntry(string Id, byte[] Data);

/// <summary>Something kept in memory that should still be there after a restart. The API's GameSaver stores it.</summary>
public interface IPersistent
{
    string Kind { get; }

    /// <summary>Everything that was used since the last call, whether or not it changed</summary>
    IReadOnlyList<SavedEntry> TakeUsed();
    bool Contains(string id);

    /// <returns>False if the entry can't be used any more</returns>
    bool Restore(string id, byte[] data, DateTime savedAt);
}
