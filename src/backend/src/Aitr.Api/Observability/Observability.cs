using System.Text.RegularExpressions;
using OpenTelemetry;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

namespace Aitr.Api.Observability;

/// <summary>
/// P01-07: structured JSON logs, correlation IDs and OpenTelemetry traces/metrics.
/// Rule (CLAUDE.md #4): never log candidate data, request bodies, tokens or secrets — log IDs only.
/// </summary>
internal static partial class Observability
{
    public const string CorrelationHeader = "X-Correlation-Id";

    public static WebApplicationBuilder AddAitrObservability(this WebApplicationBuilder builder)
    {
        builder.Logging.ClearProviders();
        builder.Logging.AddJsonConsole(o =>
        {
            o.IncludeScopes = true;
            o.UseUtcTimestamp = true;
            o.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ ";
        });

        var otel = builder.Services.AddOpenTelemetry()
            .ConfigureResource(r => r.AddService("aitr-api"))
            .WithTracing(t => t.AddAspNetCoreInstrumentation())
            .WithMetrics(m => m.AddAspNetCoreInstrumentation());

        // Export only when a collector is configured (OTEL_EXPORTER_OTLP_ENDPOINT); nothing leaves the machine otherwise.
        if (!string.IsNullOrWhiteSpace(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"]))
        {
            otel.UseOtlpExporter();
        }

        return builder;
    }

    /// <summary>Accepts a safe inbound correlation ID or creates one; echoes it and adds it to every log scope.</summary>
    public static IApplicationBuilder UseCorrelationId(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            var inbound = context.Request.Headers[CorrelationHeader].ToString();
            var id = IsSafe(inbound) ? inbound : Guid.NewGuid().ToString("N");
            context.TraceIdentifier = id;
            context.Response.Headers[CorrelationHeader] = id;

            var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Aitr.Request");
            using (logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = id }))
            {
                await next(context);
            }
        });

    internal static bool IsSafe(string value) => value.Length is > 0 and <= 64 && SafeId().IsMatch(value);

    [GeneratedRegex("^[A-Za-z0-9-]+$")]
    private static partial Regex SafeId();
}
