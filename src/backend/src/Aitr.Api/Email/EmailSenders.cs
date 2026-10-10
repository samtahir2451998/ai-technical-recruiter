using System.Text;
using Aitr.SharedKernel.Messaging;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace Aitr.Api.Email;

/// <summary>
/// Development only: writes each email as a text file to a local "fake inbox" folder (Email:PickupDirectory, default
/// %TEMP%/aitr-mail). Nothing leaves the machine. Bodies are never logged.
/// </summary>
internal sealed partial class PickupFolderEmailSender(IConfiguration configuration, ILogger<PickupFolderEmailSender> logger) : IEmailSender
{
    [LoggerMessage(Level = LogLevel.Information, Message = "Development email written to the pickup folder.")]
    private static partial void LogWritten(ILogger logger);

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(message);
        var folder = configuration["Email:PickupDirectory"] is { Length: > 0 } dir ? dir : Path.Combine(Path.GetTempPath(), "aitr-mail");
        Directory.CreateDirectory(folder);
        var file = Path.Combine(folder, DateTimeOffset.UtcNow.ToString("yyyyMMdd-HHmmss-fff", System.Globalization.CultureInfo.InvariantCulture) + "-" + Guid.NewGuid().ToString("N")[..6] + ".txt");
        await File.WriteAllTextAsync(file, "To: " + message.To + "\nSubject: " + message.Subject + "\n\n" + message.Body, Encoding.UTF8, cancellationToken);
        LogWritten(logger);
    }
}

/// <summary>Any environment without SMTP settings outside Development: sending fails loudly instead of silently dropping mail.</summary>
internal sealed class NotConfiguredEmailSender : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("No email provider is configured for this environment.");
}

/// <summary>SMTP settings (owner decision D30: SMTP2GO free plan for the pilot; any SMTP provider works). Password only in secrets.</summary>
internal sealed class SmtpOptions
{
    public const string Section = "Email:Smtp";

    public string Host { get; set; } = string.Empty;

    public int Port { get; set; } = 587;

    public string Username { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;

    /// <summary>Sender, e.g. "Technical Recruiter &lt;no-reply@example.com&gt;" (a domain verified with the provider).</summary>
    public string From { get; set; } = string.Empty;

    /// <summary>Provider's daily cap (SMTP2GO free: 200/day, 1,000/month). A warning is logged at 90%.</summary>
    public int DailyLimit { get; set; } = 200;

    public bool IsConfigured => Host.Length > 0;
}

/// <summary>
/// Sends through an SMTP provider with MailKit (MIT). TLS is required (STARTTLS on 587 or implicit TLS on 465); credentials
/// come from secrets. Bodies and addresses are never logged — only daily counts, so the free plan's cap never surprises us.
/// </summary>
internal sealed partial class SmtpEmailSender(Microsoft.Extensions.Options.IOptions<SmtpOptions> options, TimeProvider clock, ILogger<SmtpEmailSender> logger)
    : IEmailSender
{
    private readonly Lock _gate = new();
    private DateOnly _day;
    private int _sentToday;

    [LoggerMessage(Level = LogLevel.Warning, Message = "Email sending is near the provider's daily limit: {Sent} of {Limit} today.")]
    private static partial void LogNearLimit(ILogger logger, int sent, int limit);

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(message);
        var o = options.Value;
        var mime = new MimeMessage();
        mime.From.Add(MailboxAddress.Parse(o.From));
        mime.To.Add(MailboxAddress.Parse(message.To));
        mime.Subject = message.Subject;
        mime.Body = new TextPart("plain") { Text = message.Body };

        using var client = new SmtpClient();
        await client.ConnectAsync(o.Host, o.Port, o.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls, cancellationToken);
        if (o.Username.Length > 0)
        {
            await client.AuthenticateAsync(o.Username, o.Password, cancellationToken);
        }
        await client.SendAsync(mime, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
        Count(o.DailyLimit);
    }

    private void Count(int limit)
    {
        int sent;
        lock (_gate)
        {
            var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
            if (today != _day)
            {
                _day = today;
                _sentToday = 0;
            }
            sent = ++_sentToday;
        }
        if (limit > 0 && sent >= limit * 9 / 10)
        {
            LogNearLimit(logger, sent, limit);
        }
    }
}
