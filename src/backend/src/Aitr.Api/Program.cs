using Aitr.Api.Health;
using Aitr.Api.Http;
using Aitr.Api.Observability;
using Aitr.Api.Persistence;
using Aitr.Api.Security;

var builder = WebApplication.CreateBuilder(args);
builder.AddAitrObservability();

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<TenantIsolationExceptionHandler>();
builder.Services.AddAitrPersistence(builder.Configuration);
builder.Services.AddAitrHealthAndConfig(builder.Configuration);
builder.Services.AddAitrSecurity(builder.Configuration, builder.Environment);
builder.Services.AddHostedService<Aitr.Api.Maintenance.CodeCleanupService>();

var app = builder.Build();

app.UseCorrelationId();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    // API document only outside production: /openapi/v1.json
    app.MapOpenApi().AllowAnonymous();
}

app.UseHttpsRedirection();
app.UseCors();
app.UseCsrfHeaderCheck();
app.UseRateLimiter();
app.UseAuthentication();
app.UseRequestUser();
app.UseAuthorization();

app.MapAitrHealth();
app.MapApiV1();
Aitr.Modules.Execution.ExecutionModule.MapExecutionEndpoints(app);

app.Run();

/// <summary>Entry point marker for integration tests.</summary>
public partial class Program;
