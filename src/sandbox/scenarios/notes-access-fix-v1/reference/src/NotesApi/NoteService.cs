namespace NotesApi;

// Reference solution: used only by sandbox tests and the scenario benchmark. Never copied into the image or shown to candidates.
public sealed class NoteService(NoteStore store)
{
    public Note Create(string user, string text) => store.Add(user, text);

    public IReadOnlyList<Note> List(string user) => store.All().Where(n => n.Owner == user).ToList();

    // Another user's note answers "not found", so its existence is not revealed.
    public Note? Get(string user, int id) => store.All().FirstOrDefault(n => n.Id == id && n.Owner == user);

    public bool Delete(string user, int id) => Get(user, id) is not null && store.Remove(id);
}
