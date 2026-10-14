namespace OrdersApi;

public sealed record OrderLine(string Sku, int Quantity, decimal UnitPrice);

public sealed record NewOrder(string CustomerId, IReadOnlyList<OrderLine> Lines, int DiscountPercent);

public sealed record Order(int Id, string CustomerId, IReadOnlyList<OrderLine> Lines, int DiscountPercent);

public sealed record OrderTotal(int Id, decimal Total);

/// <summary>In-memory order storage (stands in for a database).</summary>
public sealed class OrderStore
{
    private readonly List<Order> _orders = [];
    private readonly Lock _gate = new();
    private int _nextId = 1;

    public Order Add(NewOrder order)
    {
        lock (_gate)
        {
            var saved = new Order(_nextId++, order.CustomerId, order.Lines, order.DiscountPercent);
            _orders.Add(saved);
            return saved;
        }
    }

    public IReadOnlyList<Order> All()
    {
        lock (_gate)
        {
            return [.. _orders];
        }
    }
}
