namespace TicketsApi;

public sealed record NewEvent(int Seats);

public sealed record EventView(int Id, int Remaining);

public enum ReserveResult
{
    Reserved,
    SoldOut,
    NotFound,
}

public sealed class TicketEvent(int id, int seats)
{
    public int Id { get; } = id;

    public int Remaining { get; set; } = seats;
}

/// <summary>In-memory events (stands in for a database).</summary>
public sealed class EventStore
{
    private readonly Dictionary<int, TicketEvent> _events = [];
    private readonly Lock _gate = new();
    private int _nextId = 1;

    public TicketEvent Add(int seats)
    {
        lock (_gate)
        {
            var ev = new TicketEvent(_nextId++, seats);
            _events[ev.Id] = ev;
            return ev;
        }
    }

    public TicketEvent? Find(int id)
    {
        lock (_gate)
        {
            return _events.GetValueOrDefault(id);
        }
    }
}

/// <summary>Holds the payment for a seat. Talks to a payment provider, so it takes a few milliseconds.</summary>
public sealed class PaymentDesk
{
    public Task HoldAsync(int eventId) => Task.Delay(Random.Shared.Next(2, 7));
}
