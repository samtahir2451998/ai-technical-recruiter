using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.Audit;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Aitr.IntegrationTests;

/// <summary>
/// PR 1 of Phase 2 (P02-01..05, P02-08): passwordless sign-in, workspaces, team administration, permissions,
/// tenant isolation through the API and the database, and the audit trail. Real PostgreSQL, real HTTP pipeline.
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed class StaffAccessTests(PostgresFixture postgres)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private sealed record Me(Guid Id, string Email, List<Membership> Memberships, List<JoinReq> JoinRequests, WorkspaceRef? DomainWorkspace);
    private sealed record Membership(Guid MembershipId, Guid TenantId, string TenantName, string Role, bool CanReviewScores, string Status);
    private sealed record JoinReq(Guid JoinRequestId, Guid TenantId);
    private sealed record WorkspaceRef(Guid TenantId, string Name);
    private sealed record Member(Guid MembershipId, string Email, string Role, string Status);
    private sealed record PendingJoin(Guid JoinRequestId, string Email);

    private static string Unique(string domain = "acme.test") => "u" + Guid.NewGuid().ToString("N")[..8] + "@" + domain;

    private async Task<(DatabaseApiFactory Api, string Cs)> StartAsync()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        return (new DatabaseApiFactory(cs), cs);
    }

    private static async Task<Guid> CreateWorkspaceAsync(HttpClient browser, string name)
    {
        var response = await browser.PostAsJsonAsync("/api/v1/workspaces", new { name });
        Assert.True(response.StatusCode == HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<WorkspaceRef>(Json))!.TenantId;
    }

    private static async Task<Me> MeAsync(HttpClient browser) => (await browser.GetFromJsonAsync<Me>("/api/v1/me", Json))!;

    [Fact]
    public async Task Sign_up_with_email_code_then_create_workspace_makes_you_its_owner()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        var email = Unique();

        using var owner = await api.SignUpAsync(email, "Maya Okafor");
        var tenantId = await CreateWorkspaceAsync(owner, "Northwind Talent");

        var me = await MeAsync(owner);
        var m = Assert.Single(me.Memberships);
        Assert.Equal((tenantId, "Owner", "Active"), (m.TenantId, m.Role, m.Status));
    }

    [Fact]
    public async Task Unknown_email_gets_the_same_answer_and_no_code()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var browser = api.NewBrowser();
        var email = Unique();

        var response = await browser.PostAsJsonAsync("/api/v1/auth/code/request", new { email, purpose = "sign-in" });
        var verify = await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = "123456", rememberDevice = false });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(0, api.Email.CountTo(email));
        Assert.Equal(HttpStatusCode.BadRequest, verify.StatusCode);
    }

    [Fact]
    public async Task Codes_are_single_use_and_repeated_wrong_codes_lock_the_account()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        var email = Unique();
        using (await api.SignUpAsync(email)) { }
        var used = api.Email.LatestCode(email);

        using var browser = api.NewBrowser();
        var reuse = await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = used, rememberDevice = false });
        Assert.Equal(HttpStatusCode.BadRequest, reuse.StatusCode);

        await browser.PostAsJsonAsync("/api/v1/auth/code/request", new { email, purpose = "sign-in" });
        var fresh = api.Email.LatestCode(email);
        for (var i = 0; i < 5; i++)
        {
            await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = fresh == "000000" ? "111111" : "000000", rememberDevice = false });
        }
        var afterLockout = await browser.PostAsJsonAsync("/api/v1/auth/code/verify", new { email, code = fresh, rememberDevice = false });
        Assert.Equal(HttpStatusCode.BadRequest, afterLockout.StatusCode);
    }

    [Fact]
    public async Task Requests_without_session_or_anti_forgery_header_are_rejected()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var anonymous = api.NewBrowser();
        using var noHeader = api.CreateClient(new() { BaseAddress = new Uri("https://localhost") });

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(new Uri("/api/v1/me", UriKind.Relative))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(new Uri($"/api/v1/tenants/{Guid.NewGuid()}/members", UriKind.Relative))).StatusCode);
        var post = await noHeader.PostAsJsonAsync("/api/v1/auth/code/request", new { email = Unique(), purpose = "sign-in" });
        Assert.Equal(HttpStatusCode.BadRequest, post.StatusCode);
    }

    [Fact]
    public async Task Owner_of_one_workspace_cannot_see_another_workspace()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var ownerA = await api.SignUpAsync(Unique("a.test"));
        using var ownerB = await api.SignUpAsync(Unique("b.test"));
        await CreateWorkspaceAsync(ownerA, "Alpha");
        var tenantB = await CreateWorkspaceAsync(ownerB, "Beta");

        foreach (var path in new[] { "", "/members", "/join-requests", "/audit" })
        {
            var response = await ownerA.GetAsync(new Uri($"/api/v1/tenants/{tenantB}{path}", UriKind.Relative));
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }
    }

    [Fact]
    public async Task Invited_member_joins_but_cannot_manage_the_team_and_the_denial_is_audited()
    {
        var (api, cs) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique());
        var tenant = await CreateWorkspaceAsync(owner, "Acme");
        var memberEmail = Unique();

        Assert.Equal(HttpStatusCode.Created,
            (await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = memberEmail, role = "Member", canReviewScores = false })).StatusCode);
        using var member = await api.SignInAsync(memberEmail);
        var invitation = Assert.Single((await MeAsync(member)).Memberships);
        Assert.Equal(HttpStatusCode.NoContent,
            (await member.PostAsync(new Uri($"/api/v1/me/memberships/{invitation.MembershipId}/accept", UriKind.Relative), null)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await member.GetAsync(new Uri($"/api/v1/tenants/{tenant}", UriKind.Relative))).StatusCode);
        var denied = await member.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = Unique(), role = "Member", canReviewScores = false });
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);

        await using var db = PostgresFixture.CreateContext(cs, tenant);
        Assert.Contains(await db.Set<AuditEvent>().Select(e => e.Action).ToListAsync(), a => a == "access.denied");
        Assert.Contains(await db.Set<AuditEvent>().Select(e => e.Action).ToListAsync(), a => a == "member.invited");
    }

    [Fact]
    public async Task Seat_limit_applies_to_members_but_evaluators_are_free()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique());
        var tenant = await CreateWorkspaceAsync(owner, "Acme");
        for (var i = 0; i < 4; i++)
        {
            (await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = Unique(), role = "Member", canReviewScores = false })).EnsureSuccessStatusCode();
        }

        var sixthSeat = await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = Unique(), role = "Member", canReviewScores = false });
        var evaluator = await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = Unique(), role = "Evaluator", canReviewScores = true });

        Assert.Equal(HttpStatusCode.Conflict, sixthSeat.StatusCode);
        Assert.Equal(HttpStatusCode.Created, evaluator.StatusCode);
    }

    [Fact]
    public async Task The_last_owner_cannot_be_removed_or_demoted()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique());
        var tenant = await CreateWorkspaceAsync(owner, "Acme");
        var self = Assert.Single((await owner.GetFromJsonAsync<List<Member>>($"/api/v1/tenants/{tenant}/members", Json))!);

        var demote = await owner.PatchAsJsonAsync($"/api/v1/tenants/{tenant}/members/{self.MembershipId}", new { role = "Member" });
        var remove = await owner.DeleteAsync(new Uri($"/api/v1/tenants/{tenant}/members/{self.MembershipId}", UriKind.Relative));

        Assert.Equal(HttpStatusCode.Conflict, demote.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, remove.StatusCode);
    }

    [Fact]
    public async Task Disabled_member_loses_access_at_once_and_sign_out_everywhere_ends_other_sessions()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique());
        var tenant = await CreateWorkspaceAsync(owner, "Acme");
        var memberEmail = Unique();
        await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email = memberEmail, role = "Member", canReviewScores = false });
        using var member = await api.SignInAsync(memberEmail);
        using var memberLaptop = await api.SignInAsync(memberEmail);
        var invitation = Assert.Single((await MeAsync(member)).Memberships);
        await member.PostAsync(new Uri($"/api/v1/me/memberships/{invitation.MembershipId}/accept", UriKind.Relative), null);

        (await owner.PatchAsJsonAsync($"/api/v1/tenants/{tenant}/members/{invitation.MembershipId}", new { status = "Disabled" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await member.GetAsync(new Uri($"/api/v1/tenants/{tenant}", UriKind.Relative))).StatusCode);

        (await member.PostAsync(new Uri("/api/v1/auth/sign-out-everywhere", UriKind.Relative), null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await memberLaptop.GetAsync(new Uri("/api/v1/me", UriKind.Relative))).StatusCode);
    }

    [Fact]
    public async Task Same_domain_user_asks_to_join_and_only_an_owner_approval_lets_them_in()
    {
        var (api, _) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique("northwind.test"));
        var tenant = await CreateWorkspaceAsync(owner, "Northwind");
        using var newcomer = await api.SignUpAsync(Unique("northwind.test"));

        var me = await MeAsync(newcomer);
        Assert.Equal(tenant, me.DomainWorkspace?.TenantId);
        Assert.Empty(me.Memberships);
        Assert.Equal(HttpStatusCode.Created, (await newcomer.PostAsync(new Uri("/api/v1/me/join-request", UriKind.Relative), null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await newcomer.GetAsync(new Uri($"/api/v1/tenants/{tenant}", UriKind.Relative))).StatusCode);

        var pending = Assert.Single((await owner.GetFromJsonAsync<List<PendingJoin>>($"/api/v1/tenants/{tenant}/join-requests", Json))!);
        (await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/join-requests/{pending.JoinRequestId}/approve", new { role = "Evaluator", canReviewScores = true }))
            .EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.OK, (await newcomer.GetAsync(new Uri($"/api/v1/tenants/{tenant}", UriKind.Relative))).StatusCode);
    }

    [Fact]
    public async Task Audit_records_cannot_be_changed_or_deleted()
    {
        var (api, cs) = await StartAsync();
        using var _api = api;
        using var owner = await api.SignUpAsync(Unique());
        await CreateWorkspaceAsync(owner, "Acme");

        await using var conn = new NpgsqlConnection(cs);
        await conn.OpenAsync();
        foreach (var sql in new[] { "UPDATE app.audit_events SET action = 'x'", "DELETE FROM app.auth_events" })
        {
            await using var cmd = new NpgsqlCommand(sql, conn);
            var ex = await Assert.ThrowsAsync<PostgresException>(() => cmd.ExecuteNonQueryAsync());
            Assert.Contains("append-only", ex.MessageText, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task Database_row_level_security_hides_other_workspaces_even_without_the_app_filter()
    {
        var (api, cs) = await StartAsync();
        using var _api = api;
        using var ownerA = await api.SignUpAsync(Unique("a.test"));
        using var ownerB = await api.SignUpAsync(Unique("b.test"));
        var tenantA = await CreateWorkspaceAsync(ownerA, "Alpha");
        await CreateWorkspaceAsync(ownerB, "Beta");

        // RLS does not apply to superusers, so probe as a throwaway least-privilege role like aitr_app.
        var role = "rls_probe_" + Guid.NewGuid().ToString("N")[..8];
        var password = Guid.NewGuid().ToString("N");
        await using (var admin = new NpgsqlConnection(cs))
        {
            await admin.OpenAsync();
            await using var setup = new NpgsqlCommand(
                $"CREATE ROLE {role} LOGIN PASSWORD '{password}' NOSUPERUSER; GRANT USAGE ON SCHEMA app TO {role}; GRANT SELECT ON ALL TABLES IN SCHEMA app TO {role};", admin);
            await setup.ExecuteNonQueryAsync();
        }

        try
        {
            var probeCs = new NpgsqlConnectionStringBuilder(cs) { Username = role, Password = password, Pooling = false }.ConnectionString;
            await using var probe = new NpgsqlConnection(probeCs);
            await probe.OpenAsync();
            async Task<long> CountAsync(string tenant)
            {
                await using var cmd = new NpgsqlCommand(
                    "SELECT set_config('app.tenant_id', @t, false), set_config('app.user_id', '', false); SELECT count(*) FROM app.user_memberships;", probe);
                cmd.Parameters.AddWithValue("t", tenant);
                await using var reader = await cmd.ExecuteReaderAsync();
                await reader.NextResultAsync();
                await reader.ReadAsync();
                return reader.GetInt64(0);
            }

            Assert.Equal(1, await CountAsync(tenantA.ToString()));
            Assert.Equal(0, await CountAsync(string.Empty));
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await using var admin = new NpgsqlConnection(cs);
            await admin.OpenAsync();
            await using var drop = new NpgsqlCommand($"REVOKE ALL ON ALL TABLES IN SCHEMA app FROM {role}; REVOKE USAGE ON SCHEMA app FROM {role}; DROP ROLE {role};", admin);
            await drop.ExecuteNonQueryAsync();
        }
    }
}
