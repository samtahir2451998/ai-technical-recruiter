namespace OrdersApi;

public sealed class OrderService(OrderStore store)
{
    public Order Add(NewOrder order) => store.Add(order);

    public IReadOnlyList<Order> ForCustomer(string customerId) => store.All().ToList();

    public decimal? Total(int id)
    {
        var order = store.All().First(o => o.Id == id);
        var subtotal = order.Lines.Sum(l => l.Quantity * l.UnitPrice);
        var discount = subtotal * (order.DiscountPercent / 100);
        return Math.Round(subtotal - discount, 2);
    }
}
