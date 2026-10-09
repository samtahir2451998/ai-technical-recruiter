using Aitr.Api.Health;
using Aitr.Api.Http;
using Aitr.Api.Observability;
using Aitr.Api.Persistence;

var builder = WebApplication.CreateBuilder(args);
builder.AddAitrObservability();

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<TenantIsolationExceptionHandler>();
builder.Services.AddAitrPersistence(builder.Configuration);
builder.Services.AddAitrHealthAndConfig(builder.Configuration);

var app = builder.Build();

app.UseCorrelationId();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    // API document only outside production: /openapi/v1.json
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.MapAitrHealth();
app.MapApiV1();

app.Run();

/// <summary>Entry point marker for integration tests.</summary>
public partial class Program;
