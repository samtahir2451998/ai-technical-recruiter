using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Aitr.IntegrationTests.Infrastructure;
using Aitr.Modules.IdentityTenant.Identity;
using Aitr.SharedKernel.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Aitr.IntegrationTests;

/// <summary>
/// P02-09: cross-tenant and permission negative suite. It discovers every workspace endpoint
/// (<c>/api/v1/tenants/{tenantId}/…</c>) from the running app, so new endpoints are covered automatically:
/// each must declare a permission, refuse anonymous callers, answer 404 to members of other workspaces,
/// and answer 403 to roles without the permission (matrix from <see cref="RolePermissions"/>).
/// </summary>
[Collection(PostgresTestGroup.Name)]
public sealed partial class TenantAuthorizationSuiteTests(PostgresFixture postgres)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private sealed record WorkspaceRef(Guid TenantId);
    private sealed record Me(List<Membership> Memberships);
    private sealed record Membership(Guid MembershipId);
    private sealed record TenantRoute(string Method, string Template, IReadOnlyList<string> Permissions)
    {
        public override string ToString() => Method + " " + Template;
    }

    private static string Unique() => "s" + Guid.NewGuid().ToString("N")[..8] + "@suite.test";

    private static List<TenantRoute> TenantRoutes(DatabaseApiFactory api) =>
        api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText?.StartsWith("/api/v1/tenants/{tenantId", StringComparison.Ordinal) == true)
            .SelectMany(e => (e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? ["GET"]).Select(m => new TenantRoute(
                m, e.RoutePattern.RawText!, e.Metadata.GetOrderedMetadata<PermissionRequirement>().Select(p => p.Permission).ToList())))
            .ToList();

    /// <summary>Fills {tenantId} with the target workspace and every other id with a random one.</summary>
    private static HttpRequestMessage Build(TenantRoute route, Guid tenantId)
    {
        var path = RouteParameter().Replace(route.Template, m => m.Groups[1].Value == "tenantId" ? tenantId.ToString() : Guid.NewGuid().ToString());
        var message = new HttpRequestMessage(new HttpMethod(route.Method), path);
        if (route.Method is "POST" or "PATCH" or "PUT")
        {
            message.Content = new StringContent("{}", Encoding.UTF8, "application/json");
        }
        return message;
    }

    [GeneratedRegex(@"\{(\w+)(:[^}]*)?\}")]
    private static partial Regex RouteParameter();

    private static async Task<Guid> CreateWorkspaceAsync(HttpClient owner, string name)
    {
        var response = await owner.PostAsJsonAsync("/api/v1/workspaces", new { name });
        return (await response.Content.ReadFromJsonAsync<WorkspaceRef>(Json))!.TenantId;
    }

    private static async Task<HttpClient> JoinAsync(DatabaseApiFactory api, HttpClient owner, Guid tenant, string role)
    {
        var email = Unique();
        (await owner.PostAsJsonAsync($"/api/v1/tenants/{tenant}/members", new { email, role, canReviewScores = false })).EnsureSuccessStatusCode();
        var browser = await api.SignInAsync(email);
        var invitation = (await browser.GetFromJsonAsync<Me>("/api/v1/me", Json))!.Memberships.Single();
        (await browser.PostAsync(new Uri($"/api/v1/me/memberships/{invitation.MembershipId}/accept", UriKind.Relative), null)).EnsureSuccessStatusCode();
        return browser;
    }

    [Fact]
    public async Task Every_workspace_endpoint_declares_a_permission_and_refuses_anonymous_callers()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        using var api = new DatabaseApiFactory(cs);
        using var anonymous = api.NewBrowser();
        var routes = TenantRoutes(api);

        Assert.True(routes.Count >= 10, "Expected the workspace endpoints to be discovered; found " + routes.Count);
        Assert.All(routes, r => Assert.True(r.Permissions.Count > 0, r + " declares no permission"));
        foreach (var route in routes)
        {
            var response = await anonymous.SendAsync(Build(route, Guid.NewGuid()));
            Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, route + " answered " + response.StatusCode);
        }
    }

    [Fact]
    public async Task Owner_of_one_workspace_gets_404_on_every_endpoint_of_another()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        using var api = new DatabaseApiFactory(cs) { AuthRequestsPerMinute = 1000 };
        using var ownerA = await api.SignUpAsync(Unique());
        using var ownerB = await api.SignUpAsync(Unique());
        await CreateWorkspaceAsync(ownerA, "Alpha");
        var tenantB = await CreateWorkspaceAsync(ownerB, "Beta");

        foreach (var route in TenantRoutes(api))
        {
            var response = await ownerA.SendAsync(Build(route, tenantB));
            Assert.True(response.StatusCode == HttpStatusCode.NotFound, route + " answered " + response.StatusCode + " across workspaces");
        }
    }

    [Fact]
    public async Task Each_role_gets_403_exactly_where_the_permission_matrix_says_no()
    {
        var cs = await postgres.CreateMigratedDatabaseAsync();
        using var api = new DatabaseApiFactory(cs) { AuthRequestsPerMinute = 1000 };
        using var owner = await api.SignUpAsync(Unique());
        var tenant = await CreateWorkspaceAsync(owner, "Acme");
        using var member = await JoinAsync(api, owner, tenant, "Member");
        using var evaluator = await JoinAsync(api, owner, tenant, "Evaluator");

        var people = new (string Role, HttpClient Browser, IReadOnlySet<string> Granted)[]
        {
            ("Member", member, RolePermissions.For("Member", canReviewScores: false)),
            ("Evaluator", evaluator, RolePermissions.For("Evaluator", canReviewScores: true)),
        };
        foreach (var route in TenantRoutes(api))
        {
            foreach (var (role, browser, granted) in people)
            {
                var allowed = route.Permissions.All(granted.Contains);
                var status = (await browser.SendAsync(Build(route, tenant))).StatusCode;
                Assert.True(allowed ? status != HttpStatusCode.Forbidden : status == HttpStatusCode.Forbidden,
                    role + " on " + route + ": expected " + (allowed ? "not 403" : "403") + ", got " + status);
            }
        }
    }
}
