using System.Text;
using Aitr.SharedKernel.Messaging;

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

/// <summary>Outside Development no provider is chosen yet (owner decision): sending fails loudly instead of silently dropping mail.</summary>
internal sealed class NotConfiguredEmailSender : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("No email provider is configured for this environment.");
}
