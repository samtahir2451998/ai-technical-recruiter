using System.Xml;
using System.Xml.Linq;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker;

/// <summary>
/// Turns what the run left behind into pass/fail (contract §7). The worker decides, never the run: the reported test names must be
/// exactly the scenario's expected tests, and the test command's exit code must agree with them. Anything that would help the
/// candidate without adding up is ResultTampered (NOT ASSESSED + human review).
/// </summary>
internal static class ResultJudge
{
    private static readonly XNamespace Trx = "http://microsoft.com/schemas/VisualStudio/TeamTest/2010";

    public static (string ExitReason, IReadOnlyList<SandboxTestOutcome> Tests) Judge(IReadOnlyList<string> expected,
        IReadOnlyList<SandboxTestOutcome>? reported, int testExitCode)
    {
        var notRun = expected.Select(n => new SandboxTestOutcome(n, SandboxTestOutcomes.NotRun)).ToList();
        if (reported is null)
        {
            // No readable results (e.g. the test host crashed): nothing passed, so this can only count against the candidate.
            return (SandboxExitReasons.TestsFailed, notRun);
        }

        var names = reported.Select(t => t.Name).ToList();
        if (names.Count != names.Distinct(StringComparer.Ordinal).Count() || !names.ToHashSet(StringComparer.Ordinal).SetEquals(expected))
        {
            return (SandboxExitReasons.ResultTampered, notRun);
        }

        var ordered = expected.Select(n => reported.Single(t => t.Name == n)).ToList();
        var allPassed = ordered.All(t => t.Outcome == SandboxTestOutcomes.Passed);
        if (allPassed != (testExitCode == 0))
        {
            return (SandboxExitReasons.ResultTampered, notRun);
        }
        return (allPassed ? SandboxExitReasons.Completed : SandboxExitReasons.TestsFailed, ordered);
    }

    /// <summary>Visual Studio test results (dotnet test --logger trx). DTDs and external entities are refused.</summary>
    public static IReadOnlyList<SandboxTestOutcome>? ParseTrx(string text)
    {
        try
        {
            var settings = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = 4_000_000 };
            using var reader = XmlReader.Create(new StringReader(text), settings);
            var doc = XDocument.Load(reader);
            return doc.Descendants(Trx + "UnitTestResult")
                .Select(r => new SandboxTestOutcome(
                    (string?)r.Attribute("testName") ?? string.Empty,
                    ((string?)r.Attribute("outcome")) switch
                    {
                        "Passed" => SandboxTestOutcomes.Passed,
                        "Failed" or "Error" or "Timeout" or "Aborted" => SandboxTestOutcomes.Failed,
                        _ => SandboxTestOutcomes.NotRun,
                    }))
                .ToList();
        }
        catch (XmlException)
        {
            return null;
        }
    }

    /// <summary>Scenario harness lines: "PASS name" / "FAIL name".</summary>
    public static IReadOnlyList<SandboxTestOutcome>? ParseLines(string text)
    {
        var tests = new List<SandboxTestOutcome>();
        foreach (var line in text.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var space = line.IndexOf(' ', StringComparison.Ordinal);
            if (space <= 0)
            {
                return null;
            }
            var outcome = line[..space] switch
            {
                "PASS" => SandboxTestOutcomes.Passed,
                "FAIL" => SandboxTestOutcomes.Failed,
                _ => null,
            };
            if (outcome is null)
            {
                return null;
            }
            tests.Add(new SandboxTestOutcome(line[(space + 1)..], outcome));
        }
        return tests;
    }
}
