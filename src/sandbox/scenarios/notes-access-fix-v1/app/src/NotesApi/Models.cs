namespace NotesApi;

public sealed record Note(int Id, string Owner, string Text);

public sealed record NewNote(string Text);

/// <summary>In-memory note storage (stands in for a database).</summary>
public sealed class NoteStore
{
    private readonly List<Note> _notes = [];
    private readonly Lock _gate = new();
    private int _nextId = 1;

    public Note Add(string owner, string text)
    {
        lock (_gate)
        {
            var note = new Note(_nextId++, owner, text);
            _notes.Add(note);
            return note;
        }
    }

    public IReadOnlyList<Note> All()
    {
        lock (_gate)
        {
            return [.. _notes];
        }
    }

    public bool Remove(int id)
    {
        lock (_gate)
        {
            return _notes.RemoveAll(n => n.Id == id) > 0;
        }
    }
}
