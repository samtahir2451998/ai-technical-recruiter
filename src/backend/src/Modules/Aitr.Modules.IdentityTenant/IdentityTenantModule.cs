using Aitr.Modules.IdentityTenant.Domain;
using Aitr.Modules.IdentityTenant.Endpoints;
using Aitr.Modules.IdentityTenant.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Aitr.Modules.IdentityTenant;

/// <summary>Registration and endpoint mapping for identity, workspaces and team (P02-01, P02-02, P02-04, P02-05).</summary>
public static class IdentityTenantModule
{
    /// <summary>Registers ASP.NET Core Identity (passwordless, custom store) and email-code sign-in.</summary>
    public static IdentityBuilder AddIdentityTenantModule(this IServiceCollection services)
    {
        services.AddOptions<EmailCodeOptions>().BindConfiguration(EmailCodeOptions.Section).ValidateOnStart();
        services.AddSingleton<IValidateOptions<EmailCodeOptions>, EmailCodeOptionsValidator>();
        services.AddSingleton<EmailFingerprint>();
        services.AddSingleton<ILookupNormalizer, LowerInvariantLookupNormalizer>();
        services.AddScoped<Aitr.SharedKernel.Tenancy.IWorkspaceDirectory, WorkspaceDirectory>();

        return services
            .AddIdentityCore<AppUser>(o =>
            {
                o.User.RequireUniqueEmail = true;
                o.Lockout.AllowedForNewUsers = true;
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                o.SignIn.RequireConfirmedEmail = false; // the email code itself confirms ownership
            })
            .AddUserStore<AppUserStore>()
            .AddSignInManager()
            .AddTokenProvider<EmailCodeTokenProvider>(EmailCodeTokenProvider.Name);
    }

    /// <summary>Maps anonymous/auth and "me" endpoints on the v1 group, and team endpoints on the tenant group.</summary>
    public static void MapIdentityTenantEndpoints(RouteGroupBuilder v1, RouteGroupBuilder tenant)
    {
        AuthEndpoints.Map(v1);
        MeEndpoints.Map(v1);
        TeamEndpoints.Map(tenant);
    }

    public const string AuthRateLimitPolicy = AuthEndpoints.RateLimitPolicy;

    /// <summary>Permissions for an active membership (used by the host's tenant access check).</summary>
    public static IReadOnlySet<string> PermissionsFor(UserMembership membership)
    {
        ArgumentNullException.ThrowIfNull(membership);
        return RolePermissions.For(membership.Role, membership.CanReviewScores);
    }
}
