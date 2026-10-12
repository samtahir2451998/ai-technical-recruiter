using NotesApi;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Services.AddSingleton<NoteStore>();
builder.Services.AddSingleton<NoteService>();

var app = builder.Build();

// Sign-in is simplified for this task: the X-User header names the signed-in user. Requests without it are refused.
app.Use(async (http, next) =>
{
    if (http.Request.Path != "/health" && string.IsNullOrWhiteSpace(http.Request.Headers["X-User"]))
    {
        http.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return;
    }
    await next(http);
});

static string UserOf(HttpContext http) => http.Request.Headers["X-User"].ToString();

app.MapGet("/health", () => Results.Ok());

app.MapPost("/notes", (NewNote note, HttpContext http, NoteService notes) =>
{
    var created = notes.Create(UserOf(http), note.Text);
    return Results.Created($"/notes/{created.Id}", created);
});

app.MapGet("/notes", (HttpContext http, NoteService notes) => Results.Ok(notes.List(UserOf(http))));

app.MapGet("/notes/{id:int}", (int id, HttpContext http, NoteService notes) =>
    notes.Get(UserOf(http), id) is { } note ? Results.Ok(note) : Results.NotFound());

app.MapDelete("/notes/{id:int}", (int id, HttpContext http, NoteService notes) =>
    notes.Delete(UserOf(http), id) ? Results.NoContent() : Results.NotFound());

app.Run();
