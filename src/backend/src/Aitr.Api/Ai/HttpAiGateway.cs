using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Aitr.SharedKernel.Ai;
using Microsoft.Extensions.Options;

namespace Aitr.Api.Ai;

/// <summary>Where the internal AI service runs (ADR-0004). The key comes from user secrets / environment, never git.</summary>
public sealed class AiServiceOptions
{
    public const string Section = "Ai";

    public string BaseUrl { get; set; } = "http://127.0.0.1:8100";

    /// <summary>Shared secret sent as X-AITR-AI-Key (same value as AITR_AI_KEY in the AI service).</summary>
    public string Key { get; set; } = string.Empty;

    /// <summary>
    /// Most AI calls in flight at once. One laptop GPU slows down sharply with more parallel calls (P03-09: 3 parallel ≈ 9.8 s p95),
    /// so extra calls wait their turn here instead. A hosted model (D36) can raise this.
    /// </summary>
    public int MaxConcurrent { get; set; } = 2;

    public TimeSpan Timeout { get; set; } = TimeSpan.FromSeconds(150);
}

/// <summary>One shared limit for the whole API process (the HTTP client below is created per use, so it cannot own it).</summary>
internal sealed class AiConcurrencyGate(IOptions<AiServiceOptions> options) : IDisposable
{
    public SemaphoreSlim Slots { get; } = new(Math.Max(1, options.Value.MaxConcurrent));

    public void Dispose() => Slots.Dispose();
}

/// <summary>
/// <see cref="IAiGateway"/> over the AI service's HTTP API. Outages become <see cref="AiOutcome.Unavailable"/> (the caller
/// pauses without penalty); unusable model output becomes <see cref="AiOutcome.InvalidOutput"/> (the caller records NOT_ASSESSED).
/// Never logs prompt variables or outputs (candidate data).
/// </summary>
internal sealed partial class HttpAiGateway : IAiGateway
{
    private readonly HttpClient _http;
    private readonly SemaphoreSlim _gpu;
    private readonly AiServiceOptions _options;
    private readonly ILogger<HttpAiGateway> _logger;

    public HttpAiGateway(HttpClient http, IOptions<AiServiceOptions> options, AiConcurrencyGate gate, ILogger<HttpAiGateway> logger)
    {
        _options = options.Value;
        _http = http;
        _http.BaseAddress = new Uri(_options.BaseUrl.TrimEnd('/') + "/");
        _http.Timeout = _options.Timeout;
        _gpu = gate.Slots;
        _logger = logger;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "AI call for prompt {PromptId} failed: {Reason}")]
    private static partial void LogFailed(ILogger logger, string promptId, string reason);

    public async Task<AiPromptResult> RunPromptAsync(string promptId, IReadOnlyDictionary<string, string> variables, CancellationToken cancellationToken = default)
    {
        if (_options.Key.Length == 0)
        {
            LogFailed(_logger, promptId, "Ai:Key is not configured");
            return new AiPromptResult(AiOutcome.Unavailable, null, null);
        }

        await _gpu.WaitAsync(cancellationToken);
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "v1/run-prompt")
            {
                Content = JsonContent.Create(new { prompt_id = promptId, variables }),
            };
            request.Headers.Add("X-AITR-AI-Key", _options.Key);
            using var response = await _http.SendAsync(request, cancellationToken);
            var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
            switch (response.StatusCode)
            {
                case HttpStatusCode.OK:
                    return new AiPromptResult(AiOutcome.Ok, body.GetProperty("output").Clone(), ReadInvocation(body.GetProperty("invocation")));
                case HttpStatusCode.BadGateway:
                    LogFailed(_logger, promptId, "invalid output after retries");
                    return new AiPromptResult(AiOutcome.InvalidOutput, null, InvocationFromDetail(body));
                case HttpStatusCode.ServiceUnavailable:
                    LogFailed(_logger, promptId, "model unavailable");
                    return new AiPromptResult(AiOutcome.Unavailable, null, InvocationFromDetail(body));
                default:
                    // 401/404/422 are configuration or programming errors, not candidate problems: fail loudly.
                    throw new InvalidOperationException($"AI service answered {(int)response.StatusCode} for prompt {promptId}.");
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException && !cancellationToken.IsCancellationRequested)
        {
            LogFailed(_logger, promptId, ex.GetType().Name);
            return new AiPromptResult(AiOutcome.Unavailable, null, null);
        }
        finally
        {
            _gpu.Release();
        }
    }

    public async Task<bool> WarmUpAsync(CancellationToken cancellationToken = default)
    {
        if (_options.Key.Length == 0)
        {
            return false;
        }
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "v1/warmup");
            request.Headers.Add("X-AITR-AI-Key", _options.Key);
            using var response = await _http.SendAsync(request, cancellationToken);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            LogFailed(_logger, "warm-up", ex.GetType().Name);
            return false;
        }
    }

    public async Task<SpeechResult> TranscribeAsync(byte[] audio, string contentType, string? language, string? hint = null, CancellationToken cancellationToken = default)
    {
        if (_options.Key.Length == 0)
        {
            return SpeechResult.Failed(SpeechOutcome.Unavailable);
        }
        await _gpu.WaitAsync(cancellationToken); // speech-to-text shares the GPU with the language model
        try
        {
            var path = "v1/transcribe" + (language is { Length: > 0 } ? "?language=" + Uri.EscapeDataString(language) : string.Empty);
            using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = new ByteArrayContent(audio) };
            request.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(contentType);
            request.Headers.Add("X-AITR-AI-Key", _options.Key);
            if (hint is { Length: > 0 })
            {
                // a header, not the URL, so it never appears in access logs; percent-encoded to stay ASCII
                request.Headers.Add("X-AITR-STT-Hint", Uri.EscapeDataString(hint.Length > 600 ? hint[..600] : hint));
            }
            using var response = await _http.SendAsync(request, cancellationToken);
            if (response.StatusCode == HttpStatusCode.UnprocessableEntity)
            {
                return SpeechResult.Failed(SpeechOutcome.Unclear);
            }
            if (!response.IsSuccessStatusCode)
            {
                LogFailed(_logger, "transcribe", ((int)response.StatusCode).ToString(System.Globalization.CultureInfo.InvariantCulture));
                return SpeechResult.Failed(SpeechOutcome.Unavailable);
            }
            var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
            return new SpeechResult(SpeechOutcome.Ok, body.GetProperty("text").GetString() ?? string.Empty, body.GetProperty("confidence").GetDouble(),
                body.GetProperty("low_confidence").GetBoolean(),
                body.TryGetProperty("language", out var lang) && lang.ValueKind == JsonValueKind.String ? lang.GetString() : null,
                body.GetProperty("duration_s").GetDouble());
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException && !cancellationToken.IsCancellationRequested)
        {
            LogFailed(_logger, "transcribe", ex.GetType().Name);
            return SpeechResult.Failed(SpeechOutcome.Unavailable);
        }
        finally
        {
            _gpu.Release();
        }
    }

    private static AiInvocation? InvocationFromDetail(JsonElement body) =>
        body.TryGetProperty("detail", out var detail) && detail.ValueKind == JsonValueKind.Object &&
        detail.TryGetProperty("invocation", out var inv) ? ReadInvocation(inv) : null;

    private static AiInvocation ReadInvocation(JsonElement inv)
    {
        string? Str(string name) => inv.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        int? Int(string name) => inv.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetInt32() : null;
        var model = inv.TryGetProperty("model", out var m) && m.ValueKind == JsonValueKind.Object ? m : (JsonElement?)null;
        return new AiInvocation(
            Str("invocation_id") ?? string.Empty, Str("prompt_id"), Int("prompt_version"), Str("prompt_hash"), Str("input_hash") ?? string.Empty,
            model is { } mm && mm.TryGetProperty("name", out var n) ? n.GetString() : null,
            model is { } md && md.TryGetProperty("digest", out var d) && d.ValueKind == JsonValueKind.String ? d.GetString() : null,
            Int("attempts") ?? 0, Str("outcome") ?? "unknown", Int("input_tokens"), Int("output_tokens"), Int("latency_ms") ?? 0);
    }
}
