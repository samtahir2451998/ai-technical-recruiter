namespace TicketsApi;

// Reference solution: used only by sandbox tests and the scenario benchmark. Never copied into the image or shown to candidates.
public sealed class ReservationService(EventStore events, PaymentDesk payments)
{
    // One reservation at a time: the check and the update must happen together, so a seat cannot be sold twice.
    private readonly SemaphoreSlim _gate = new(1, 1);

    public async Task<ReserveResult> ReserveAsync(int eventId)
    {
        var ev = events.Find(eventId);
        if (ev is null)
        {
            return ReserveResult.NotFound;
        }

        await _gate.WaitAsync();
        try
        {
            if (ev.Remaining <= 0)
            {
                return ReserveResult.SoldOut;
            }
            await payments.HoldAsync(eventId);
            ev.Remaining -= 1;
            return ReserveResult.Reserved;
        }
        finally
        {
            _gate.Release();
        }
    }
}
