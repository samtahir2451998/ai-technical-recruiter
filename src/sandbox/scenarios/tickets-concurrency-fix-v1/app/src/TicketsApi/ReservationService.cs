namespace TicketsApi;

public sealed class ReservationService(EventStore events, PaymentDesk payments)
{
    public async Task<ReserveResult> ReserveAsync(int eventId)
    {
        var ev = events.Find(eventId);
        if (ev is null)
        {
            return ReserveResult.NotFound;
        }
        if (ev.Remaining <= 0)
        {
            return ReserveResult.SoldOut;
        }

        await payments.HoldAsync(eventId);
        ev.Remaining -= 1;
        return ReserveResult.Reserved;
    }
}
