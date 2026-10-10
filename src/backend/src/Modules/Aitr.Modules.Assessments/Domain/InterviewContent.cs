namespace Aitr.Modules.Assessments.Domain;

/// <param name="WrittenAnswer">Code or SQL: answered by typing even in a voice interview (nobody dictates code).</param>
public sealed record FixedQuestion(string Key, int Stage, string Text, bool WrittenAnswer = false);

/// <summary>
/// DRAFT interview content for the Phase 4 typed interview (synthetic, role-agnostic, not expert-reviewed).
/// Real questions come from Role Blueprints (P08-09) and expert-reviewed Scenario Packs (Phase 5). A new wording needs a new
/// <see cref="Version"/>; a running assessment keeps the version it started with.
/// </summary>
public static class InterviewContent
{
    public const string Version = "2026-10-10-draft-b";

    /// <summary>Stage 1: after the opening question the Interview Agent asks this many follow-up questions, each reacting to the last answer.</summary>
    public const int ConversationTurns = 3;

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
        new("S1-01", 1, "To start, tell me about a recent project you are proud of. What did you build, and what was your part?"),
        new("S2-01", 2, "A web API endpoint becomes slow when many users call it at once. How would you find the cause? Name two likely fixes."),
        new("S2-02", 2, "Write a C# method (or clear pseudo-code) that returns the second-largest distinct number in an array. Explain how it handles an empty array and duplicates.", WrittenAnswer: true),
        new("S2-03", 2, "Write a SQL query that returns each customer's total order amount for the last 30 days, highest first. Which index would you add, and why?", WrittenAnswer: true),
    ];

    /// <summary>
    /// Stage 1 safety net: when the Interview Agent's own question fails its checks, the conversation continues with one of
    /// these general questions instead of ending early. Nothing is guessed about the candidate; the failed attempt stays logged.
    /// </summary>
    public static readonly IReadOnlyList<string> ConversationFallbacks =
    [
        "Thanks. What was the hardest technical problem in that work, and how did you solve it?",
        "Looking back, what is one decision you made there that you would make differently today, and why?",
        "How did you check that your work was correct and ready for real users?",
    ];

    public static string ConversationFallback(int turn) => ConversationFallbacks[Math.Clamp(turn, 1, ConversationFallbacks.Count) - 1];

    public static string? TextOf(string? key) => Fixed.FirstOrDefault(q => q.Key == key)?.Text;

    public static bool IsWrittenAnswer(string? key) => Fixed.FirstOrDefault(q => q.Key == key)?.WrittenAnswer ?? false;
}
