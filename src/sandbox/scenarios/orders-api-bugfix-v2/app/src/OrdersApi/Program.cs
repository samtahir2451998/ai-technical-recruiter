using OrdersApi;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Services.AddSingleton<OrderStore>();
builder.Services.AddSingleton<OrderService>();

var app = builder.Build();

app.MapGet("/health", () => Results.Ok());

app.MapPost("/orders", (NewOrder order, OrderService orders) =>
{
    var created = orders.Add(order);
    return Results.Created($"/orders/{created.Id}", created);
});

app.MapGet("/orders", (string customerId, OrderService orders) => Results.Ok(orders.ForCustomer(customerId)));

app.MapGet("/orders/{id:int}/total", (int id, OrderService orders) =>
    orders.Total(id) is { } total ? Results.Ok(new OrderTotal(id, total)) : Results.NotFound());

app.Run();
