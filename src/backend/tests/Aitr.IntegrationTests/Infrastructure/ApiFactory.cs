using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Aitr.SharedKernel.Messaging;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aitr.IntegrationTests.Infrastructure;

/// <summary>Test host with a syntactically valid but unreachable least-privilege connection string (no database needed).</summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    public const string UnreachableDatabase = "Host=127.0.0.1;Port=1;Database=none;Username=aitr_app;Timeout=1";

    /// <summary>Random per test run; never a real secret.</summary>
    public static readonly string TestCodeKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    public CapturingEmailSender Email { get; } = new();

    protected virtual string ConnectionString => UnreachableDatabase;

    /// <summary>Raises the per-IP sign-in rate limit for tests that run many sign-ins in one minute.</summary>
    public int? AuthRequestsPerMinute { get; init; }

    /// <summary>Extra service overrides for one test (e.g. a different notice catalog).</summary>
    public Action<IServiceCollection>? TestServices { get; init; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseSetting("ConnectionStrings:Aitr", ConnectionString);
        builder.UseSetting("Auth:CodeHmacKey", TestCodeKey);
        builder.UseSetting("App:PublicBaseUrl", "https://app.example.test");
        if (AuthRequestsPerMinute is { } limit)
        {
            builder.UseSetting("RateLimits:AuthPerMinute", limit.ToString(System.Globalization.CultureInfo.InvariantCulture));
        }
        builder.ConfigureServices(s =>
        {
            s.Replace(ServiceDescriptor.Singleton<IEmailSender>(Email));
            TestServices?.Invoke(s);
        });
    }
}

/// <summary>Real PostgreSQL database behind the API (one fresh database per factory).</summary>
public sealed class DatabaseApiFactory(string connectionString) : ApiFactory
{
    protected override string ConnectionString => connectionString;

    /// <summary>HTTPS client (the session cookie is Secure-only) that keeps cookies and sends the anti-forgery header.</summary>
    public HttpClient NewBrowser()
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost"), HandleCookies = true });
        client.DefaultRequestHeaders.Add("X-AITR-CSRF", "1");
        return client;
    }

    /// <summary>Signs a user in through the real email-code flow and returns a browser holding their session.</summary>
    public async Task<HttpClient> SignUpAsync(string email, string name = "Test User")
    {
        var browser = NewBrowser();
        (await browser.PostAsJsonAsync("/api/v1/auth/code/request", new { email, purpose = "sign-up", displayName = name, acceptTerms = true })).EnsureSuccessStatusCode();
        (await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = Email.LatestCode(email), rememberDevice = false })).EnsureSuccessStatusCode();
        return browser;
    }

    public async Task<HttpClient> SignInAsync(string email)
    {
        var browser = NewBrowser();
        (await browser.PostAsJsonAsync("/api/v1/auth/code/request", new { email, purpose = "sign-in" })).EnsureSuccessStatusCode();
        (await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = Email.LatestCode(email), rememberDevice = false })).EnsureSuccessStatusCode();
        return browser;
    }
}

/// <summary>Keeps sent emails in memory so tests can read one-time codes.</summary>
public sealed partial class CapturingEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _sent = new();

    public IReadOnlyCollection<EmailMessage> Sent => _sent;

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        _sent.Enqueue(message);
        return Task.CompletedTask;
    }

    public string LatestCode(string to) =>
        _sent.Where(m => m.To == to && CodePattern().IsMatch(m.Subject)).Select(m => CodePattern().Match(m.Subject).Value).LastOrDefault()
        ?? throw new InvalidOperationException("No code was emailed to " + to);

    public int CountTo(string to) => _sent.Count(m => m.To == to);

    /// <summary>Latest invitation-link token emailed to a candidate (the part after <c>/invite#</c>).</summary>
    public string LatestInviteToken(string to) =>
        _sent.Where(m => m.To == to && m.Body.Contains("/invite#", StringComparison.Ordinal))
            .Select(m => InvitePattern().Match(m.Body).Groups[1].Value).LastOrDefault()
        ?? throw new InvalidOperationException("No invitation was emailed to " + to);

    [GeneratedRegex(@"/invite#([A-Za-z0-9_-]+)")]
    private static partial Regex InvitePattern();

    [GeneratedRegex(@"\d{6}")]
    private static partial Regex CodePattern();
}
