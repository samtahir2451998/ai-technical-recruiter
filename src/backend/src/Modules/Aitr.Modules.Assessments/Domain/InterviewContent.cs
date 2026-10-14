namespace Aitr.Modules.Assessments.Domain;

/// <summary>A sandbox coding task from the scenario catalog (P05-01), pinned by version.</summary>
public sealed record ScenarioRef(string Id, int Version)
{
    public string Key => $"{Id}@{Version}";
}

/// <param name="WrittenAnswer">Code or SQL: answered by typing even in a voice interview (nobody dictates code).</param>
/// <param name="Scenario">Set for coding tasks: the candidate edits files and the sandbox runs the scenario's tests (Phase 5).</param>
public sealed record FixedQuestion(string Key, int Stage, string Text, bool WrittenAnswer = false, ScenarioRef? Scenario = null);

/// <summary>
/// DRAFT interview content (synthetic, role-agnostic, not expert-reviewed). Real questions come from Role Blueprints (P08-09) and
/// expert-reviewed scenarios. A new wording needs a new <see cref="Version"/>; a running assessment keeps the version it started with.
/// </summary>
public static class InterviewContent
{
    /// <summary>
    /// draft-d (2026-10-15): the Orders task moves to orders-api-bugfix@2, which adds the Agent Arena — a planted
    /// defective proposal (P06-05) and a requirement that arrives partway through (P06-07). Same code and same tests
    /// as @1, so results stay comparable; only what the agent does and the brief change.
    /// </summary>
    public const string Version = "2026-10-15-draft-d";

    /// <summary>Stage 1: after the opening question the Interview Agent asks this many follow-up questions, each reacting to the last answer.</summary>
    public const int ConversationTurns = 3;

    /// <summary>Stage 2 is timed; the server enforces it.</summary>
    public static readonly TimeSpan Stage2Duration = TimeSpan.FromMinutes(30);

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
        new("S2-C1", 2, "Coding task: fix the Orders API. Customers reported three bugs — the details are in the task panel.",
            WrittenAnswer: true, Scenario: new ScenarioRef("orders-api-bugfix", 2)),
        new("S2-C2", 2, "SQL task: make the weekly sales report fast without changing its result — the details are in the task panel.",
            WrittenAnswer: true, Scenario: new ScenarioRef("sql-weekly-report", 1)),
    ];

    /// <summary>Questions of earlier content versions, kept so assessments started on them still display correctly.</summary>
    private static readonly IReadOnlyList<FixedQuestion> Retired =
    [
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

    private static FixedQuestion? Find(string? key) => key is null ? null : Fixed.FirstOrDefault(q => q.Key == key) ?? Retired.FirstOrDefault(q => q.Key == key);

    public static string? TextOf(string? key) => Find(key)?.Text;

    public static bool IsWrittenAnswer(string? key) => Find(key)?.WrittenAnswer ?? false;

    public static ScenarioRef? ScenarioOf(string? key) => Find(key)?.Scenario;
}
