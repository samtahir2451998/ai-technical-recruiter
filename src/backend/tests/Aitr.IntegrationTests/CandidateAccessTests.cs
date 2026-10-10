using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.Audit;
using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Candidates.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace Aitr.IntegrationTests;

/// <summary>
/// Phase 2 PR 2 — P02-06 invitation link + email code, P02-07 onboarding consent with versions.
/// Real PostgreSQL, real HTTP pipeline, real cookies.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class CandidateAccessTests(PostgresFixture postgres)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private sealed record WorkspaceRef(Guid TenantId, string Name);
    private sealed record Invitation(Guid InvitationId, string Email, string Status, DateTimeOffset ExpiresAt, bool OnboardingComplete);
    private sealed record Preview(string CompanyName, string RoleTitle, string MaskedEmail);
    private sealed record Notice(string Key, string Version, string Kind, string? CurrentChoice, bool AnsweredOlderVersion);
    private sealed record CandidateMe(string CompanyName, string RoleTitle, string Email, bool OnboardingComplete, List<Notice> Notices);
    private sealed record History(string NoticeKey, string NoticeVersion, string Choice);
    private sealed record Problem(string? Reason);

    private static string Unique(string domain = "acme.test") => "c" + Guid.NewGuid().ToString("N")[..8] + "@" + domain;

    private sealed record Setup(DatabaseApiFactory Api, string Cs, HttpClient Owner, Guid Tenant) : IDisposable
    {
        public void Dispose()
        {
            Owner.Dispose();
            Api.Dispose();
        }
    }

    private async Task<Setup> StartAsync(Action<IServiceCollection>? services = null)
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var api = new DatabaseApiFactory(cs) { AuthRequestsPerMinute = 1000, TestServices = services };
        var owner = await api.SignUpAsync("o" + Guid.NewGuid().ToString("N")[..8] + "@acme.test", "Owner");
        var created = await owner.PostAsJsonAsync("/api/v1/workspaces", new { name = "Acme Hiring" });
        var tenant = (await created.Content.ReadFromJsonAsync<WorkspaceRef>(Json))!.TenantId;
        return new Setup(api, cs, owner, tenant);
    }

    private static async Task<Invitation> InviteAsync(Setup s, string email, int? days = null)
    {
        var response = await s.Owner.PostAsJsonAsync($"/api/v1/tenants/{s.Tenant}/candidate-invitations",
            new { email, displayName = "Sam Rivera", roleTitle = "Senior .NET Engineer", expiresInDays = days });
        Assert.True(response.StatusCode == HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        Assert.DoesNotContain("token", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        return (await response.Content.ReadFromJsonAsync<Invitation>(Json))!;
    }

    /// <summary>Opens the emailed link, asks for a code and verifies it: returns the candidate's browser.</summary>
    private static async Task<HttpClient> CandidateSignInAsync(Setup s, string email)
    {
        var browser = s.Api.NewBrowser();
        var token = s.Api.Email.LatestInviteToken(email);
        (await browser.PostAsJsonAsync("/api/v1/candidate-access/code", new { token })).EnsureSuccessStatusCode();
        var verify = await browser.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code = s.Api.Email.LatestCode(email) });
        Assert.True(verify.StatusCode == HttpStatusCode.NoContent, await verify.Content.ReadAsStringAsync());
        return browser;
    }

    private static object AllAccepted(CandidateMe me, string camera = "Accepted") => new
    {
        answers = me.Notices.Select(n => new { key = n.Key, version = n.Version, choice = n.Kind == "Choice" ? camera : "Accepted" }),
    };

    [Fact]
    public async Task Invited_candidate_opens_link_proves_email_and_records_consent()
    {
        using var s = await StartAsync();
        // D34: the camera question appears only after an Owner switches the presence check on.
        (await s.Owner.PatchAsJsonAsync($"/api/v1/tenants/{s.Tenant}/policies", new { cameraPresenceEnabled = true })).EnsureSuccessStatusCode();
        var email = Unique();
        var invitation = await InviteAsync(s, email);
        var token = s.Api.Email.LatestInviteToken(email);
        using var browser = s.Api.NewBrowser();

        // Opening the link reveals only what the candidate needs and sends nothing.
        var preview = (await (await browser.PostAsJsonAsync("/api/v1/candidate-access/open", new { token })).Content.ReadFromJsonAsync<Preview>(Json))!;
        Assert.Equal(("Acme Hiring", "Senior .NET Engineer"), (preview.CompanyName, preview.RoleTitle));
        Assert.DoesNotContain(email.Split('@')[0], preview.MaskedEmail, StringComparison.Ordinal);
        Assert.Equal(1, s.Api.Email.CountTo(email));

        using var candidate = await CandidateSignInAsync(s, email);
        var me = (await candidate.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
        Assert.False(me.OnboardingComplete);
        Assert.Equal(3, me.Notices.Count);

        // Camera declined is a valid answer (D18); required notices accepted.
        (await candidate.PostAsJsonAsync("/api/v1/candidate/consents", AllAccepted(me, camera: "Declined"))).EnsureSuccessStatusCode();
        me = (await candidate.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
        Assert.True(me.OnboardingComplete);
        Assert.Equal("Declined", me.Notices.Single(n => n.Key == "camera-presence").CurrentChoice);

        var list = (await s.Owner.GetFromJsonAsync<List<Invitation>>($"/api/v1/tenants/{s.Tenant}/candidate-invitations", Json))!;
        var row = Assert.Single(list);
        Assert.Equal((invitation.InvitationId, "Opened", true), (row.InvitationId, row.Status, row.OnboardingComplete));

        // Audit has the steps, never the email address.
        await using var db = PostgresFixture.CreateContext(s.Cs, s.Tenant);
        var audit = await db.Set<AuditEvent>().ToListAsync();
        Assert.Contains(audit, e => e.Action == "candidate.signin" && e.Outcome == "Success");
        Assert.Contains(audit, e => e.Action == "candidate.consent_recorded" && e.Detail!.Contains("camera-presence", StringComparison.Ordinal));
        Assert.DoesNotContain(audit, e => (e.Detail ?? string.Empty).Contains(email, StringComparison.OrdinalIgnoreCase));
        Assert.True(await db.Set<CandidateInvitation>().AllAsync(i => i.TokenHash.Length == 32));
    }

    [Fact]
    public async Task Wrong_codes_fail_and_a_code_works_only_once_even_when_sent_twice_at_the_same_time()
    {
        using var s = await StartAsync();
        var email = Unique();
        await InviteAsync(s, email);
        var token = s.Api.Email.LatestInviteToken(email);
        using var first = s.Api.NewBrowser();
        using var second = s.Api.NewBrowser();

        Assert.Equal(HttpStatusCode.BadRequest,
            (await first.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code = "123456" })).StatusCode); // no code asked yet
        (await first.PostAsJsonAsync("/api/v1/candidate-access/code", new { token })).EnsureSuccessStatusCode();
        var code = s.Api.Email.LatestCode(email);

        var results = await Task.WhenAll(
            first.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code }),
            second.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code }));
        Assert.Single(results, r => r.StatusCode == HttpStatusCode.NoContent);
        Assert.Single(results, r => r.StatusCode == HttpStatusCode.BadRequest);

        using var third = s.Api.NewBrowser();
        Assert.Equal(HttpStatusCode.BadRequest,
            (await third.PostAsJsonAsync("/api/v1/candidate-access/verify", new { token, code })).StatusCode);
    }

    [Fact]
    public async Task Revoking_ends_the_open_session_and_resend_or_expiry_kills_old_links()
    {
        using var s = await StartAsync();
        var email = Unique();
        var invitation = await InviteAsync(s, email);
        var oldToken = s.Api.Email.LatestInviteToken(email);
        using var candidate = await CandidateSignInAsync(s, email);

        // Resend: new link works, old link is gone.
        (await s.Owner.PostAsJsonAsync($"/api/v1/tenants/{s.Tenant}/candidate-invitations/{invitation.InvitationId}/resend", new { })).EnsureSuccessStatusCode();
        using var anyone = s.Api.NewBrowser();
        var old = await anyone.PostAsJsonAsync("/api/v1/candidate-access/open", new { token = oldToken });
        Assert.Equal(HttpStatusCode.NotFound, old.StatusCode);
        Assert.Equal(HttpStatusCode.OK,
            (await anyone.PostAsJsonAsync("/api/v1/candidate-access/open", new { token = s.Api.Email.LatestInviteToken(email) })).StatusCode);

        // Revoke: the already signed-in candidate is out at once.
        Assert.Equal(HttpStatusCode.OK, (await candidate.GetAsync(new Uri("/api/v1/candidate/me", UriKind.Relative))).StatusCode);
        (await s.Owner.PostAsync(new Uri($"/api/v1/tenants/{s.Tenant}/candidate-invitations/{invitation.InvitationId}/revoke", UriKind.Relative), null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await candidate.GetAsync(new Uri("/api/v1/candidate/me", UriKind.Relative))).StatusCode);
        var revoked = await anyone.PostAsJsonAsync("/api/v1/candidate-access/open", new { token = s.Api.Email.LatestInviteToken(email) });
        Assert.Equal("revoked", (await revoked.Content.ReadFromJsonAsync<Problem>(Json))!.Reason);

        // Expiry: a link past its date is refused with a reason the candidate can act on.
        var other = Unique();
        await InviteAsync(s, other, days: 1);
        await using (var db = PostgresFixture.CreateContext(s.Cs, s.Tenant))
        {
            await db.Set<CandidateInvitation>().Where(i => i.Status == InvitationStatus.Sent)
                .ExecuteUpdateAsync(u => u.SetProperty(i => i.ExpiresAt, DateTimeOffset.UtcNow.AddMinutes(-1)));
        }
        var expired = await anyone.PostAsJsonAsync("/api/v1/candidate-access/code", new { token = s.Api.Email.LatestInviteToken(other) });
        Assert.Equal(HttpStatusCode.NotFound, expired.StatusCode);
        Assert.Equal("expired", (await expired.Content.ReadFromJsonAsync<Problem>(Json))!.Reason);
    }

    [Fact]
    public async Task Candidate_and_staff_sessions_never_open_each_others_api()
    {
        using var s = await StartAsync();
        var email = Unique();
        await InviteAsync(s, email);
        using var candidate = await CandidateSignInAsync(s, email);

        foreach (var path in new[] { "/api/v1/me", $"/api/v1/tenants/{s.Tenant}", $"/api/v1/tenants/{s.Tenant}/candidate-invitations" })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await candidate.GetAsync(new Uri(path, UriKind.Relative))).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await s.Owner.GetAsync(new Uri("/api/v1/candidate/me", UriKind.Relative))).StatusCode);
    }

    [Fact]
    public async Task Required_notices_cannot_be_declined_and_a_new_notice_version_asks_again_while_keeping_history()
    {
        var catalog = new SwitchableNotices();
        using var s = await StartAsync(services => services.Replace(ServiceDescriptor.Singleton<ICandidateNoticeCatalog>(catalog)));
        var email = Unique();
        await InviteAsync(s, email);
        using var candidate = await CandidateSignInAsync(s, email);
        var me = (await candidate.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
        Assert.DoesNotContain(me.Notices, n => n.Key == "camera-presence"); // camera is off by default (D34)

        var declinePrivacy = new { answers = me.Notices.Select(n => new { key = n.Key, version = n.Version, choice = n.Key == "privacy" ? "Declined" : "Accepted" }) };
        Assert.Equal(HttpStatusCode.BadRequest, (await candidate.PostAsJsonAsync("/api/v1/candidate/consents", declinePrivacy)).StatusCode);
        (await candidate.PostAsJsonAsync("/api/v1/candidate/consents", AllAccepted(me))).EnsureSuccessStatusCode();

        // The company's lawyer changes the privacy wording → new version → onboarding opens again.
        catalog.BumpPrivacy();
        var stale = await candidate.PostAsJsonAsync("/api/v1/candidate/consents", AllAccepted(me));
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        me = (await candidate.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!;
        Assert.False(me.OnboardingComplete);
        Assert.True(me.Notices.Single(n => n.Key == "privacy").AnsweredOlderVersion);

        (await candidate.PostAsJsonAsync("/api/v1/candidate/consents", new { answers = new[] { new { key = "privacy", version = catalog.PrivacyVersion, choice = "Accepted" } } }))
            .EnsureSuccessStatusCode();
        Assert.True((await candidate.GetFromJsonAsync<CandidateMe>("/api/v1/candidate/me", Json))!.OnboardingComplete);
        var history = (await candidate.GetFromJsonAsync<List<History>>("/api/v1/candidate/consents", Json))!;
        Assert.Equal(2, history.Count(h => h.NoticeKey == "privacy"));

        // The consent record is append-only in the database itself.
        await using var conn = new NpgsqlConnection(s.Cs);
        await conn.OpenAsync();
        await using var cmd = new NpgsqlCommand("UPDATE app.consent_records SET choice = 'Declined'", conn);
        var ex = await Assert.ThrowsAsync<PostgresException>(() => cmd.ExecuteNonQueryAsync());
        Assert.Contains("append-only", ex.MessageText, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Codes_are_deleted_30_days_after_expiry_and_fresh_codes_are_kept()
    {
        using var s = await StartAsync();
        var email = Unique();
        await InviteAsync(s, email);
        using (await CandidateSignInAsync(s, email)) { }
        await using (var conn = new NpgsqlConnection(s.Cs))
        {
            await conn.OpenAsync();
            await using var age = new NpgsqlCommand(
                "UPDATE app.candidate_access_codes SET expires_at = now() - interval '31 days'; " +
                "UPDATE app.email_codes SET expires_at = now() - interval '31 days' WHERE id = (SELECT id FROM app.email_codes LIMIT 1);", conn);
            await age.ExecuteNonQueryAsync();
        }

        using (var browser = s.Api.NewBrowser())
        {
            (await browser.PostAsJsonAsync("/api/v1/candidate-access/code", new { token = s.Api.Email.LatestInviteToken(email) })).EnsureSuccessStatusCode();
        }

        await using var db = PostgresFixture.CreateContext(s.Cs);
        var deleted = await Aitr.Api.Maintenance.CodeCleanupService.PurgeAsync(db, DateTimeOffset.UtcNow);

        Assert.Equal(2, deleted); // the aged staff code and the aged candidate code
        Assert.Equal(1, await db.Set<CandidateAccessCode>().IgnoreQueryFilters().CountAsync()); // the fresh one stays
    }

    /// <summary>Draft catalog whose privacy notice can get a new version mid-test.</summary>
    private sealed class SwitchableNotices : ICandidateNoticeCatalog
    {
        private readonly IReadOnlyList<CandidateNotice> _draft = new DraftCandidateNoticeCatalog().Current;
        private bool _bumped;

        public string PrivacyVersion => _bumped ? "2027-01-01" : DraftCandidateNoticeCatalog.DraftVersion;

        public void BumpPrivacy() => _bumped = true;

        public IReadOnlyList<CandidateNotice> Current =>
            _bumped ? _draft.Select(n => n.Key == "privacy" ? n with { Version = PrivacyVersion, Text = n.Text + " Updated." } : n).ToList() : _draft;
    }
}
