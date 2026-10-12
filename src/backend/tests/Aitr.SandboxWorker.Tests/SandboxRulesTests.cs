using System.Security.Cryptography;
using Aitr.SandboxWorker;
using Aitr.SharedKernel.Execution;

namespace Aitr.SandboxWorker.Tests;

/// <summary>Contract §4 and §7 checks that need no sandbox: run in CI.</summary>
public class SandboxRulesTests
{
    private static readonly string[] Expected = ["A", "B"];

    [Theory]
    [InlineData("../x.cs")]
    [InlineData("src/../../etc/passwd")]
    [InlineData("/etc/passwd")]
    [InlineData("src//a.cs")]
    [InlineData("src/./a.cs")]
    [InlineData("src\\a.cs")]
    [InlineData("tests/Calc.Tests/CalculatorTests.cs")]
    [InlineData("src/Calc/Calc.csproj")]
    public void Unsafe_or_non_editable_paths_are_rejected(string path)
    {
        var files = new[] { new SandboxFile(path, "x") };
        Assert.NotNull(SandboxSubmissionRules.Validate(files, SandboxKinds.DotnetTest, ["src/Calc/**/*.cs"]));
    }

    [Fact]
    public void Normal_editable_file_is_accepted() =>
        Assert.Null(SandboxSubmissionRules.Validate([new SandboxFile("src/Calc/Sub/Calculator.cs", "class C {}")], SandboxKinds.DotnetTest, ["src/Calc/**/*.cs"]));

    [Fact]
    public void Size_and_duplicate_limits_are_enforced()
    {
        Assert.NotNull(SandboxSubmissionRules.Validate([new SandboxFile("a.cs", new string('x', SandboxSubmissionRules.MaxFileBytes + 1))], SandboxKinds.DotnetTest));
        var many = Enumerable.Range(0, 5).Select(i => new SandboxFile($"f{i}.cs", new string('x', 120 * 1024))).ToList();
        Assert.NotNull(SandboxSubmissionRules.Validate(many, SandboxKinds.DotnetTest));
        Assert.NotNull(SandboxSubmissionRules.Validate([new SandboxFile("a.cs", "1"), new SandboxFile("A.cs", "2")], SandboxKinds.DotnetTest));
    }

    [Theory]
    [InlineData("\\! id")]
    [InlineData("SELECT 1;\n  \\copy t TO '/tmp/x'")]
    public void Psql_meta_commands_are_rejected_in_sql_answers(string sql) =>
        Assert.NotNull(SandboxSubmissionRules.Validate([new SandboxFile("answer.sql", sql)], SandboxKinds.SqlPostgres));

    [Fact]
    public void Submission_hash_ignores_file_order_but_not_content()
    {
        var a = new SandboxFile("a.cs", "1");
        var b = new SandboxFile("b.cs", "2");
        Assert.Equal(SandboxHashing.SubmissionSha256([a, b]), SandboxHashing.SubmissionSha256([b, a]));
        Assert.NotEqual(SandboxHashing.SubmissionSha256([a, b]), SandboxHashing.SubmissionSha256([a, b with { Content = "3" }]));
    }

    [Fact]
    public void Signed_result_verifies_and_any_change_is_detected()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        using var other = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var result = new SandboxResult(SandboxResult.Version1, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "s", 1, "sha256:x",
            SandboxIsolation.Gvisor, "abc", [], SandboxExitReasons.TestsFailed, [new SandboxTestOutcome("A", SandboxTestOutcomes.Failed)],
            new SandboxDurations(1, 2, 3), SandboxHashing.Sha256Hex("out"), false, DateTimeOffset.UtcNow);
        var envelope = SandboxResultSigning.Sign(result, "out", key, "k1");

        Assert.Equal(SandboxExitReasons.TestsFailed, SandboxResultSigning.Verify(envelope, key)?.ExitReason);
        Assert.Null(SandboxResultSigning.Verify(envelope, other));

        var forged = SandboxResultSigning.Sign(result with { ExitReason = SandboxExitReasons.Completed }, "out", other, "k1");
        Assert.Null(SandboxResultSigning.Verify(envelope with { Payload = forged.Payload }, key));
        Assert.Null(SandboxResultSigning.Verify(envelope with { Output = "changed" }, key));
    }

    [Fact]
    public void Judge_passes_only_when_names_and_exit_code_agree()
    {
        SandboxTestOutcome P(string n) => new(n, SandboxTestOutcomes.Passed);
        SandboxTestOutcome F(string n) => new(n, SandboxTestOutcomes.Failed);

        Assert.Equal(SandboxExitReasons.Completed, ResultJudge.Judge(Expected, [P("A"), P("B")], 0).ExitReason);
        Assert.Equal(SandboxExitReasons.TestsFailed, ResultJudge.Judge(Expected, [P("A"), F("B")], 1).ExitReason);
        Assert.Equal(SandboxExitReasons.TestsFailed, ResultJudge.Judge(Expected, null, 1).ExitReason);
        Assert.Equal(SandboxExitReasons.ResultTampered, ResultJudge.Judge(Expected, [P("A")], 0).ExitReason);
        Assert.Equal(SandboxExitReasons.ResultTampered, ResultJudge.Judge(Expected, [P("A"), P("B"), P("C")], 0).ExitReason);
        Assert.Equal(SandboxExitReasons.ResultTampered, ResultJudge.Judge(Expected, [P("A"), P("A"), P("B")], 0).ExitReason);
        Assert.Equal(SandboxExitReasons.ResultTampered, ResultJudge.Judge(Expected, [P("A"), P("B")], 1).ExitReason);
        Assert.Equal(SandboxExitReasons.ResultTampered, ResultJudge.Judge(Expected, [P("A"), F("B")], 0).ExitReason);
    }

    [Fact]
    public void Trx_with_a_dtd_is_refused()
    {
        const string xxe = "<?xml version=\"1.0\"?><!DOCTYPE r [<!ENTITY x SYSTEM \"file:///etc/passwd\">]><r>&x;</r>";
        Assert.Null(ResultJudge.ParseTrx(xxe));
    }
}
