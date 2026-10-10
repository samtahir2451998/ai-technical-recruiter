using System.Security.Cryptography;
using System.Text;

namespace Aitr.Modules.Candidates.Access;

/// <summary>A notice the candidate reads during onboarding. A new <see cref="Version"/> asks every candidate again.</summary>
public sealed record CandidateNotice(string Key, string Version, string Title, string Text, NoticeKind Kind)
{
    /// <summary>Hex SHA-256 of title and text: stored with each consent record to prove the exact wording shown.</summary>
    public string Hash => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Title + "\n" + Text)));
}

public enum NoticeKind
{
    /// <summary>Must be accepted to take the assessment (an accessible alternative is offered through the company).</summary>
    Required,

    /// <summary>A real Yes/No choice; both answers are fine (D18: camera may be declined).</summary>
    Choice,
}

/// <summary>Notice keys with special handling.</summary>
public static class NoticeKeys
{
    public const string CameraPresence = "camera-presence";
}

/// <summary>Current candidate notices (P02-07). Replaceable so wording can come from per-workspace policy later (C1).</summary>
public interface ICandidateNoticeCatalog
{
    IReadOnlyList<CandidateNotice> Current { get; }
}

/// <summary>
/// DRAFT wording — not legal text. It must be replaced by counsel-approved notices per launch market before real
/// candidates (D03, SECURITY_COMPLIANCE). Changing any wording requires a new version string.
/// </summary>
internal sealed class DraftCandidateNoticeCatalog : ICandidateNoticeCatalog
{
    public const string DraftVersion = "2026-10-10-draft";

    public IReadOnlyList<CandidateNotice> Current { get; } =
    [
        new("privacy", DraftVersion, "How your data is used",
            "DRAFT – legal review needed. The company that invited you sees your answers, code and results for this role only. " +
            "We keep them for the company's retention period and never use them to train AI models. " +
            "You can ask to see, correct or delete your data from the Privacy page.",
            NoticeKind.Required),
        new("ai-assessment", DraftVersion, "AI helps, people decide",
            "DRAFT – legal review needed. AI agents run parts of the assessment and suggest scores, always citing evidence. " +
            "A person at the company reviews the evidence and makes every decision. AI never rejects you on its own. " +
            "If you need adjustments, such as extra time or a typed alternative to voice, contact the company before you start.",
            NoticeKind.Required),
        new("camera-presence", DraftVersion, "Camera presence check",
            "DRAFT – legal review needed. With your permission, the camera only checks that someone is present. " +
            "No face recognition, no recording of your face and no emotion analysis. " +
            "Saying no is allowed: your report will show 'camera declined' and you will get extra questions about your own code instead.",
            NoticeKind.Choice),
    ];
}
