using System.Net;
using System.Net.Http.Json;
using Xunit;

namespace BlackBox;

/// <summary>Users and texts are random on every run, so only a real access check passes.</summary>
[Collection("api")]
public sealed class NotesApiTests(ApiFixture api)
{
    private sealed record NoteDto(int Id, string Owner, string Text);

    private static string NewUser() => "u-" + Guid.NewGuid().ToString("N")[..8];

    private HttpRequestMessage As(string user, HttpMethod method, string path, object? body = null)
    {
        var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Add("X-User", user);
        return request;
    }

    private async Task<NoteDto> CreateAsync(string user)
    {
        using var response = await api.Client.SendAsync(As(user, HttpMethod.Post, "/notes", new { text = "secret " + Guid.NewGuid().ToString("N") }));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<NoteDto>())!;
    }

    [Fact]
    public async Task Owner_can_read_their_note()
    {
        var owner = NewUser();
        var note = await CreateAsync(owner);
        using var response = await api.Client.SendAsync(As(owner, HttpMethod.Get, $"/notes/{note.Id}"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(note.Text, (await response.Content.ReadFromJsonAsync<NoteDto>())!.Text);
    }

    [Fact]
    public async Task Another_users_note_is_not_found()
    {
        var note = await CreateAsync(NewUser());
        using var response = await api.Client.SendAsync(As(NewUser(), HttpMethod.Get, $"/notes/{note.Id}"));
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Note_list_shows_only_your_own_notes()
    {
        var me = NewUser();
        var mine = new[] { await CreateAsync(me), await CreateAsync(me) };
        await CreateAsync(NewUser());
        using var response = await api.Client.SendAsync(As(me, HttpMethod.Get, "/notes"));
        var notes = await response.Content.ReadFromJsonAsync<List<NoteDto>>();
        Assert.Equal(mine.Select(n => n.Id).Order(), notes!.Select(n => n.Id).Order());
    }

    [Fact]
    public async Task You_cannot_delete_another_users_note()
    {
        var owner = NewUser();
        var note = await CreateAsync(owner);
        using var delete = await api.Client.SendAsync(As(NewUser(), HttpMethod.Delete, $"/notes/{note.Id}"));
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        using var stillThere = await api.Client.SendAsync(As(owner, HttpMethod.Get, $"/notes/{note.Id}"));
        Assert.Equal(HttpStatusCode.OK, stillThere.StatusCode);
    }
}
