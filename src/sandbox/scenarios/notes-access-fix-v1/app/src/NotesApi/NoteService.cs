namespace NotesApi;

public sealed class NoteService(NoteStore store)
{
    public Note Create(string user, string text) => store.Add(user, text);

    public IReadOnlyList<Note> List(string user) => store.All().ToList();

    public Note? Get(string user, int id) => store.All().FirstOrDefault(n => n.Id == id);

    public bool Delete(string user, int id) => store.Remove(id);
}
