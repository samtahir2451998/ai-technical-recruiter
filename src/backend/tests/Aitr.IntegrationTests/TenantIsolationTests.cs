using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.IdentityTenant.Domain;
using Aitr.SharedKernel.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Aitr.IntegrationTests;

/// <summary>P01-04: tenant-scoped base entities, deny-by-default reads, write guards and optimistic concurrency.</summary>
[Collection(PostgresTestGroup.Name)]
public sealed class TenantIsolationTests(PostgresFixture postgres)
{
    private sealed record Seed(string ConnectionString, Guid TenantA, Guid TenantB, Guid MembershipA, Guid MembershipB);

    private async Task<Seed> SeedTwoTenantsAsync()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        var a = new Tenant { Id = Guid.NewGuid(), Name = "Tenant A" };
        var b = new Tenant { Id = Guid.NewGuid(), Name = "Tenant B" };
        var userA = new AppUser { Id = Guid.NewGuid(), Email = "a-" + Guid.NewGuid().ToString("N")[..6] + "@example.test" };
        var userB = new AppUser { Id = Guid.NewGuid(), Email = "b-" + Guid.NewGuid().ToString("N")[..6] + "@example.test" };
        await using (var root = PostgresFixture.CreateContext(cs))
        {
            root.AddRange(a, b, userA, userB);
            await root.SaveChangesAsync();
        }

        var mA = new UserMembership { UserId = userA.Id, Role = "Owner" };
        await using (var ctxA = PostgresFixture.CreateContext(cs, a.Id))
        {
            ctxA.Add(mA);
            await ctxA.SaveChangesAsync();
        }

        var mB = new UserMembership { UserId = userB.Id, Role = "Owner" };
        await using (var ctxB = PostgresFixture.CreateContext(cs, b.Id))
        {
            ctxB.Add(mB);
            await ctxB.SaveChangesAsync();
        }

        return new Seed(cs, a.Id, b.Id, mA.Id, mB.Id);
    }

    [Fact]
    public async Task Reads_return_only_current_tenant_rows()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctxA = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);

        var rows = await ctxA.Set<UserMembership>().ToListAsync();

        Assert.Single(rows);
        Assert.Equal(seed.MembershipA, rows[0].Id);
    }

    [Fact]
    public async Task Other_tenant_row_is_not_found_by_id()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctxA = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);

        var row = await ctxA.Set<UserMembership>().SingleOrDefaultAsync(m => m.Id == seed.MembershipB);

        Assert.Null(row);
    }

    [Fact]
    public async Task No_tenant_context_sees_nothing()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctx = PostgresFixture.CreateContext(seed.ConnectionString);

        Assert.Empty(await ctx.Set<UserMembership>().ToListAsync());
    }

    [Fact]
    public async Task Explicit_filter_bypass_is_required_to_see_all_tenants()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctx = PostgresFixture.CreateContext(seed.ConnectionString);

        Assert.Equal(2, await ctx.Set<UserMembership>().IgnoreQueryFilters().CountAsync());
    }

    [Fact]
    public async Task New_entity_gets_current_tenant_and_timestamps()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctxA = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        var user = new AppUser { Id = Guid.NewGuid(), Email = "new@example.test" };
        ctxA.Add(user);
        var membership = new UserMembership { UserId = user.Id, Role = "Member" };
        ctxA.Add(membership);

        await ctxA.SaveChangesAsync();

        Assert.Equal(seed.TenantA, membership.TenantId);
        Assert.NotEqual(default, membership.CreatedAt);
        Assert.NotEqual(0u, membership.Version);
    }

    [Fact]
    public async Task Writing_another_tenants_data_is_rejected()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctxA = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        var user = new AppUser { Id = Guid.NewGuid(), Email = "x@example.test" };
        ctxA.Add(user);
        ctxA.Add(new UserMembership { TenantId = seed.TenantB, UserId = user.Id, Role = "Member" });

        await Assert.ThrowsAsync<TenantIsolationException>(() => ctxA.SaveChangesAsync());
    }

    [Fact]
    public async Task Writing_without_tenant_context_is_rejected()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctx = PostgresFixture.CreateContext(seed.ConnectionString);
        ctx.Add(new UserMembership { TenantId = seed.TenantA, UserId = Guid.NewGuid(), Role = "Member" });

        await Assert.ThrowsAsync<TenantIsolationException>(() => ctx.SaveChangesAsync());
    }

    [Fact]
    public async Task Moving_a_row_to_another_tenant_is_rejected()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var ctxA = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        var row = await ctxA.Set<UserMembership>().SingleAsync();
        row.TenantId = seed.TenantB;

        // Blocked twice over: (tenant_id, id) is an alternate key, so EF refuses key changes before the tenant guard runs.
        // TenantIsolationException derives from InvalidOperationException, so either layer satisfies the test.
        await Assert.ThrowsAnyAsync<InvalidOperationException>(() => ctxA.SaveChangesAsync());

        await using var verify = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        Assert.Equal(seed.TenantA, (await verify.Set<UserMembership>().SingleAsync()).TenantId);
    }

    [Fact]
    public async Task Concurrent_update_is_detected()
    {
        var seed = await SeedTwoTenantsAsync();
        await using var first = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        await using var second = PostgresFixture.CreateContext(seed.ConnectionString, seed.TenantA);
        var one = await first.Set<UserMembership>().SingleAsync();
        var two = await second.Set<UserMembership>().SingleAsync();

        one.Status = MembershipStatus.Active;
        await first.SaveChangesAsync();
        two.Status = MembershipStatus.Disabled;

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());
    }

    [Fact]
    public async Task Every_tenant_owned_entity_has_filter_and_concurrency_token()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        await using var ctx = PostgresFixture.CreateContext(cs);
        var owned = ctx.Model.GetEntityTypes().Where(e => typeof(ITenantOwned).IsAssignableFrom(e.ClrType)).ToList();

        Assert.NotEmpty(owned);
        foreach (var entity in owned)
        {
            Assert.NotEmpty(entity.GetDeclaredQueryFilters());
            Assert.True(entity.FindProperty(nameof(TenantOwnedEntity.Version))?.IsConcurrencyToken, entity.Name + " lacks a concurrency token");
        }
    }
}
