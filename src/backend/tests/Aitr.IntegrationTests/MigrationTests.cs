using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.IdentityTenant.Domain;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Aitr.IntegrationTests;

[Collection(PostgresTestGroup.Name)]
public sealed class MigrationTests(PostgresFixture postgres)
{
    [Fact]
    public async Task Migrations_create_expected_tables_in_app_schema()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        await using var conn = new NpgsqlConnection(cs);
        await conn.OpenAsync();
        await using var cmd = new NpgsqlCommand(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'app' ORDER BY table_name", conn);
        var tables = new List<string>();
        await using (var reader = await cmd.ExecuteReaderAsync())
        {
            while (await reader.ReadAsync())
            {
                tables.Add(reader.GetString(0));
            }
        }

        Assert.Equal(
            ["__ef_migrations_history", "agent_actions", "agent_steps", "agent_turns", "app_users", "assessment_sessions", "audit_events", "auth_events", "candidate_access_codes", "candidate_appeals", "candidate_claims", "candidate_invitations", "candidates", "coding_runs", "coding_workspaces", "competency_scores",
             "consent_records", "decision_briefs", "deterministic_results", "email_codes", "evidence_items", "interview_items", "join_requests", "model_invocations", "reviewer_judgements", "rubric_competencies", "rubric_versions", "sandbox_runs", "score_citations", "session_events", "tenants",
             "user_memberships"],
            tables);
    }

    [Fact]
    public async Task Migrations_are_idempotent_when_applied_twice()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        await using var context = PostgresFixture.CreateContext(cs);
        await context.Database.MigrateAsync();
        Assert.Empty(await context.Database.GetPendingMigrationsAsync());
    }

    [Fact]
    public async Task Duplicate_user_email_is_rejected()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        await using var context = PostgresFixture.CreateContext(cs);
        context.Add(new AppUser { Id = Guid.NewGuid(), Email = "a@example.test" });
        context.Add(new AppUser { Id = Guid.NewGuid(), Email = "a@example.test" });

        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => context.SaveChangesAsync());
        Assert.Equal(PostgresErrorCodes.UniqueViolation, (ex.InnerException as PostgresException)?.SqlState);
    }

    [Fact]
    public async Task Membership_for_unknown_tenant_is_rejected_by_foreign_key()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var unknownTenant = Guid.NewGuid();
        await using var context = PostgresFixture.CreateContext(cs, unknownTenant);
        var user = new AppUser { Id = Guid.NewGuid(), Email = "b@example.test" };
        context.Add(user);
        context.Add(new UserMembership { UserId = user.Id, Role = "Recruiter" });

        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => context.SaveChangesAsync());
        Assert.Equal(PostgresErrorCodes.ForeignKeyViolation, (ex.InnerException as PostgresException)?.SqlState);
    }

    [Fact]
    public async Task Same_user_cannot_join_same_tenant_twice()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var tenant = new Tenant { Id = Guid.NewGuid(), Name = "Acme" };
        await using var context = PostgresFixture.CreateContext(cs, tenant.Id);
        var user = new AppUser { Id = Guid.NewGuid(), Email = "c@example.test" };
        context.AddRange(tenant, user);
        context.Add(new UserMembership { UserId = user.Id, Role = "Owner" });
        context.Add(new UserMembership { UserId = user.Id, Role = "Member" });

        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => context.SaveChangesAsync());
        Assert.Equal(PostgresErrorCodes.UniqueViolation, (ex.InnerException as PostgresException)?.SqlState);
    }
}
