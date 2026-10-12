using System.Net;
using System.Net.Http.Json;
using Xunit;

namespace BlackBox;

[Collection("api")]
public sealed class TicketsApiTests(ApiFixture api)
{
    private sealed record EventDto(int Id, int Remaining);

    private async Task<EventDto> CreateAsync(int seats)
    {
        using var response = await api.Client.PostAsJsonAsync("/events", new { seats });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<EventDto>())!;
    }

    private async Task<int> RemainingAsync(int id) => (await api.Client.GetFromJsonAsync<EventDto>($"/events/{id}"))!.Remaining;

    [Fact]
    public async Task Reserving_a_seat_lowers_the_remaining_count()
    {
        var seats = Random.Shared.Next(3, 9);
        var ev = await CreateAsync(seats);
        using var response = await api.Client.PostAsync($"/events/{ev.Id}/reserve", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(seats - 1, await RemainingAsync(ev.Id));
    }

    [Fact]
    public async Task Sold_out_event_answers_409()
    {
        var ev = await CreateAsync(1);
        using var first = await api.Client.PostAsync($"/events/{ev.Id}/reserve", null);
        using var second = await api.Client.PostAsync($"/events/{ev.Id}/reserve", null);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Many_people_booking_at_once_never_oversell()
    {
        var seats = Random.Shared.Next(10, 21);
        var ev = await CreateAsync(seats);
        var attempts = Enumerable.Range(0, seats * 3).Select(async _ =>
        {
            using var response = await api.Client.PostAsync($"/events/{ev.Id}/reserve", null);
            return response.StatusCode;
        });
        var results = await Task.WhenAll(attempts);
        Assert.Equal(seats, results.Count(r => r == HttpStatusCode.OK));
        Assert.Equal(seats * 2, results.Count(r => r == HttpStatusCode.Conflict));
        Assert.Equal(0, await RemainingAsync(ev.Id));
    }
}
