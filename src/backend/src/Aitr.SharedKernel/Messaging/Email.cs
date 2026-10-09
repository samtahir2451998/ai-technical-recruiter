namespace Aitr.SharedKernel.Messaging;

/// <summary>Plain-text transactional email. Never log the body (it can contain one-time codes).</summary>
public sealed record EmailMessage(string To, string Subject, string Body);

/// <summary>Outgoing email. Development writes to a local pickup folder; production needs an approved provider (owner decision).</summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}
