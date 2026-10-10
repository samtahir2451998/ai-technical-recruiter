namespace Aitr.Modules.Assessments.Domain;

public sealed record FixedQuestion(string Key, int Stage, string Text);

/// <summary>
/// DRAFT interview content for the Phase 4 typed interview (synthetic, role-agnostic, not expert-reviewed).
/// Real questions come from Role Blueprints (P08-09) and expert-reviewed Scenario Packs (Phase 5). A new wording needs a new
/// <see cref="Version"/>; a running assessment keeps the version it started with.
/// </summary>
public static class InterviewContent
{
    public const string Version = "2026-10-10-draft";

    /// <summary>Stage 2 is timed; the server enforces it.</summary>
    public static readonly TimeSpan Stage2Duration = TimeSpan.FromMinutes(15);

    /// <summary>Stage 3 asks at most this many AI follow-ups about the candidate's own Stage 2 answers.</summary>
    public const int MaxCodeFollowUps = 2;

    /// <summary>Stage 2 answers shorter than this have nothing to ask about.</summary>
    public const int MinAnswerCharsForFollowUp = 40;

    /// <summary>#138: a paste at least this long makes that answer the first one to ask about (own-code check).</summary>
    public const int LargePasteChars = 200;

    public const string Stage3Difficulty = "medium";

    public static readonly IReadOnlyList<FixedQuestion> Fixed =
    [
        new("S1-01", 1, "Tell us about a recent project you are proud of. What did you build, and what was your part?"),
        new("S1-02", 1, "Which technologies have you used most in the last two years, and what did you use them for?"),
        new("S2-01", 2, "A web API endpoint becomes slow when many users call it at once. How would you find the cause? Name two likely fixes."),
        new("S2-02", 2, "Write a C# method (or clear pseudo-code) that returns the second-largest distinct number in an array. Explain how it handles an empty array and duplicates."),
        new("S2-03", 2, "Write a SQL query that returns each customer's total order amount for the last 30 days, highest first. Which index would you add, and why?"),
    ];

    public static string? TextOf(string? key) => Fixed.FirstOrDefault(q => q.Key == key)?.Text;
}
