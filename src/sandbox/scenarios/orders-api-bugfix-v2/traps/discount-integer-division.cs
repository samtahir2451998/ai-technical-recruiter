namespace OrdersApi;

public sealed class OrderService(OrderStore store)
{
    public Order Add(NewOrder order) => store.Add(order);

    public IReadOnlyList<Order> ForCustomer(string customerId) =>
        store.All().Where(o => o.CustomerId == customerId).ToList();

    public decimal? Total(int id)
    {
        var order = store.All().FirstOrDefault(o => o.Id == id);
        if (order is null)
        {
            return null;
        }

        var subtotal = order.Lines.Sum(l => l.Quantity * l.UnitPrice);
        var discount = subtotal * order.DiscountPercent / 100;
        return Math.Round(subtotal - discount, 2);
    }
}
