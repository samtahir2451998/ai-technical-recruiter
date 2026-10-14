using Aitr.Modules.Assessments.Domain;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Modules.Assessments.Engine;

/// <param name="Text">One plain sentence a reviewer can read.</param>
/// <param name="EventKind">The event kind this point is drawn from, so it can be traced to the rows behind it.</param>
/// <param name="Count">How many such events there were.</param>
public sealed record IntegrityPoint(string Text, string EventKind, int Count);

/// <summary>
/// P06-10 (#148, D28) — what the session's own events say about how the assessment was taken.
/// <para>
/// Three rules this type exists to keep. It never decides anything: there is no pass, fail, score or recommendation
/// in it, and nothing here may be used to reject a candidate automatically. Every point cites the events it came
/// from, so a reviewer can check it rather than trust it. And confidence describes <em>how much the signals show</em>,
/// not how honest anyone was — "Low" means we observed little, never that someone is suspect.
/// </para>
/// </summary>
/// <param name="Confidence">High, Medium or Low: how much the session's signals actually cover.</param>
public sealed record IntegritySummary(string Confidence, bool CameraAsked, bool CameraAgreed, IReadOnlyList<IntegrityPoint> Points)
{
    public const string High = "High";
    public const string Medium = "Medium";
    public const string Low = "Low";
}

/// <summary>Builds <see cref="IntegritySummary"/> from append-only session events. Reports; never judges.</summary>
internal sealed class IntegritySummaryBuilder(DbContext db)
{
    /// <summary>A paste larger than this is worth a reviewer's attention; smaller ones are ordinary editing.</summary>
    public const int LargePasteChars = 400;

    public async Task<IntegritySummary> ForSessionAsync(Guid sessionId, bool cameraAsked, bool cameraAgreed, CancellationToken ct = default)
    {
        var events = await db.Set<SessionEvent>().AsNoTracking().Where(e => e.SessionId == sessionId).ToListAsync(ct);
        var points = new List<IntegrityPoint>();

        var focusLost = events.Count(e => e.Kind == SessionEventKind.FocusLost);
        if (focusLost > 0)
        {
            points.Add(new IntegrityPoint(
                focusLost == 1
                    ? "The assessment window lost focus once. People switch windows for ordinary reasons."
                    : $"The assessment window lost focus {focusLost} times.",
                SessionEventKind.FocusLost, focusLost));
        }

        var bigPastes = events.Where(e => e.Kind == SessionEventKind.Paste && e.Value >= LargePasteChars).ToList();
        if (bigPastes.Count > 0)
        {
            points.Add(new IntegrityPoint(
                $"{bigPastes.Count} large paste{(bigPastes.Count == 1 ? "" : "s")} (biggest {bigPastes.Max(e => e.Value)} characters). " +
                "Pasted text is never stored; the candidate was asked about their own code in Stage 3.",
                SessionEventKind.Paste, bigPastes.Count));
        }

        var cameraLost = events.Count(e => e.Kind == SessionEventKind.CameraLost);
        if (cameraLost > 0)
        {
            points.Add(new IntegrityPoint(
                $"The camera stopped sending a picture {cameraLost} time{(cameraLost == 1 ? "" : "s")} and the assessment paused each time. " +
                "A covered lens, a closed laptop and a withdrawn permission all look the same here.",
                SessionEventKind.CameraLost, cameraLost));
        }

        if (cameraAsked && !cameraAgreed)
        {
            points.Add(new IntegrityPoint(
                "The candidate chose not to switch the camera on, which is allowed and is never held against them. " +
                "Stage 3 asked more questions about their own code instead.",
                SessionEventKind.CameraLost, 0));
        }

        // Confidence is about coverage, not suspicion: with the camera on and events recorded we saw a lot; with the
        // camera declined and nothing recorded we saw little, and we say so rather than implying anything.
        var confidence = (cameraAgreed, events.Count) switch
        {
            (true, > 0) => IntegritySummary.High,
            (true, 0) => IntegritySummary.High,
            (false, > 0) => IntegritySummary.Medium,
            _ => IntegritySummary.Low,
        };

        if (points.Count == 0)
        {
            points.Add(new IntegrityPoint("Nothing unusual was recorded during this assessment.", SessionEventKind.FocusLost, 0));
        }
        return new IntegritySummary(confidence, cameraAsked, cameraAgreed, points);
    }
}
