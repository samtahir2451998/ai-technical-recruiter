using TicketsApi;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Services.AddSingleton<EventStore>();
builder.Services.AddSingleton<PaymentDesk>();
builder.Services.AddSingleton<ReservationService>();

var app = builder.Build();

app.MapGet("/health", () => Results.Ok());

app.MapPost("/events", (NewEvent body, EventStore events) =>
{
    var created = events.Add(body.Seats);
    return Results.Created($"/events/{created.Id}", new EventView(created.Id, created.Remaining));
});

app.MapGet("/events/{id:int}", (int id, EventStore events) =>
    events.Find(id) is { } ev ? Results.Ok(new EventView(ev.Id, ev.Remaining)) : Results.NotFound());

app.MapPost("/events/{id:int}/reserve", async (int id, ReservationService reservations) =>
    await reservations.ReserveAsync(id) switch
    {
        ReserveResult.Reserved => Results.Ok(),
        ReserveResult.SoldOut => Results.Conflict(),
        _ => Results.NotFound(),
    });

app.Run();
