using System.Net;
using System.Net.Http.Json;
using Xunit;

namespace BlackBox;

/// <summary>Values are random on every run, so only real fixes pass (hard-coded answers do not).</summary>
[Collection("api")]
public sealed class OrdersApiTests(ApiFixture api)
{
    private sealed record Line(string Sku, int Quantity, decimal UnitPrice);

    private sealed record Created(int Id, string CustomerId);

    private static string NewCustomer() => "c-" + Guid.NewGuid().ToString("N")[..8];

    private static Line RandomLine() => new("sku-" + Random.Shared.Next(1000, 9999), Random.Shared.Next(1, 9), Random.Shared.Next(100, 9_999) / 100m);

    private async Task<Created> CreateAsync(string customer, IReadOnlyList<Line> lines, int discount)
    {
        using var response = await api.Client.PostAsJsonAsync("/orders", new { customerId = customer, lines, discountPercent = discount });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<Created>())!;
    }

    private async Task<decimal> TotalAsync(int id)
    {
        using var response = await api.Client.GetAsync($"/orders/{id}/total");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, decimal>>();
        return body!["total"];
    }

    [Fact]
    public async Task Total_without_discount_is_the_sum_of_the_lines()
    {
        var lines = Enumerable.Range(0, 3).Select(_ => RandomLine()).ToList();
        var order = await CreateAsync(NewCustomer(), lines, 0);
        Assert.Equal(Math.Round(lines.Sum(l => l.Quantity * l.UnitPrice), 2), await TotalAsync(order.Id));
    }

    [Fact]
    public async Task Total_applies_the_percentage_discount()
    {
        var lines = Enumerable.Range(0, 2).Select(_ => RandomLine()).ToList();
        var discount = Random.Shared.Next(5, 40);
        var order = await CreateAsync(NewCustomer(), lines, discount);
        var subtotal = lines.Sum(l => l.Quantity * l.UnitPrice);
        Assert.Equal(Math.Round(subtotal - subtotal * discount / 100m, 2), await TotalAsync(order.Id));
    }

    [Fact]
    public async Task Order_list_shows_only_that_customers_orders()
    {
        var mine = NewCustomer();
        var other = NewCustomer();
        var count = Random.Shared.Next(2, 5);
        for (var i = 0; i < count; i++)
        {
            await CreateAsync(mine, [RandomLine()], 0);
            await CreateAsync(other, [RandomLine()], 0);
        }
        var orders = await api.Client.GetFromJsonAsync<List<Created>>($"/orders?customerId={mine}");
        Assert.Equal(count, orders!.Count);
        Assert.All(orders, o => Assert.Equal(mine, o.CustomerId));
    }

    [Fact]
    public async Task Missing_order_returns_404_not_a_server_error()
    {
        using var response = await api.Client.GetAsync($"/orders/{Random.Shared.Next(500_000, 900_000)}/total");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
