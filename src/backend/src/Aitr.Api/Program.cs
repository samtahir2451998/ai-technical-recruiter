using Aitr.Api.Persistence;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddAitrPersistence(builder.Configuration);

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

// Module endpoints, authentication, tenancy and health checks are added in P01-08 and Phase 2.
app.Run();

/// <summary>Entry point marker for integration tests.</summary>
public partial class Program;
