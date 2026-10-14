using System.Security.Claims;
using System.Threading.RateLimiting;
using Aitr.Api.Ai;
using Aitr.Api.Email;
using Aitr.Modules.Assessments;
using Aitr.Modules.Audit;
using Aitr.Modules.Candidates;
using Aitr.Modules.Candidates.Access;
using Aitr.Modules.Execution;
using Aitr.Modules.EvidenceScoring;
using Aitr.Modules.IdentityTenant;
using Aitr.Modules.Scenarios;
using Aitr.SharedKernel.Messaging;
using Aitr.SharedKernel.Security;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;

namespace Aitr.Api.Security;

/// <summary>
/// P02-01/P02-05 host security (ADR-0012): ASP.NET Core Identity cookie sessions, deny-by-default authorization,
/// anti-forgery header, CORS allow-list and rate limits. Business permissions are checked per tenant in <see cref="TenantAccessFilter"/>.
/// </summary>
internal static class SecuritySetup
{
    public const string CookieName = "__Host-aitr";
    public const string CsrfHeader = "X-AITR-CSRF";
    public const string CorsPolicy = "frontend";
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromHours(12);
    private static readonly TimeSpan RememberedLifetime = TimeSpan.FromDays(30);

    public static IServiceCollection AddAitrSecurity(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddIdentityTenantModule();
        services.AddAuditModule();
        services.AddCandidatesModule();
        services.AddAssessmentsModule();
        services.AddEvidenceScoringModule();
        services.AddExecutionModule();
        services.AddScenariosModule();

        // Internal AI service (ADR-0004); Ai:Key from user secrets / environment. One shared GPU limit for the process.
        services.AddOptions<AiServiceOptions>().BindConfiguration(AiServiceOptions.Section);
        services.AddSingleton<AiConcurrencyGate>();
        services.AddHttpClient<Aitr.SharedKernel.Ai.IAiGateway, HttpAiGateway>();

        services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
        // Candidate sessions (D07): own cookie, bound to one invitation. Never the default scheme, so staff endpoints ignore it;
        // candidate endpoints accept only it (CandidateAuth.Policy), so a staff cookie cannot open them either.
        services.AddAuthentication().AddCookie(CandidateAuth.Scheme, o =>
        {
            o.Cookie.Name = CandidateAuth.CookieName;
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.Cookie.Path = "/";
            o.SlidingExpiration = false;
            o.Events = new CookieAuthenticationEvents
            {
                OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; },
                OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; },
            };
        });
        services.ConfigureApplicationCookie(o =>
        {
            o.Cookie.Name = CookieName;
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.Cookie.Path = "/";
            o.ExpireTimeSpan = RememberedLifetime;
            o.SlidingExpiration = true;
            o.Events = new CookieAuthenticationEvents
            {
                // Without "remember this device" the session lasts 12 hours at most.
                OnSigningIn = ctx =>
                {
                    if (!ctx.Properties.IsPersistent)
                    {
                        ctx.Properties.ExpiresUtc = DateTimeOffset.UtcNow.Add(SessionLifetime);
                        ctx.Properties.AllowRefresh = false;
                    }
                    return Task.CompletedTask;
                },
                // An API answers 401/403; it never redirects to a login page.
                OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; },
                OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; },
                OnValidatePrincipal = SecurityStampValidator.ValidatePrincipalAsync,
            };
        });
        // Check the security stamp on every request so sign-out-everywhere and account disabling take effect at once.
        services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.Zero);

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(CandidateAuth.Policy, p => p.AddAuthenticationSchemes(CandidateAuth.Scheme).RequireAuthenticatedUser());

        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        services.AddCors(o => o.AddPolicy(CorsPolicy, p => p
            .WithOrigins(origins)
            .AllowCredentials()
            .WithHeaders("Content-Type", CsrfHeader)
            .WithMethods("GET", "POST", "PATCH", "DELETE")));

        // Per-IP limit for anonymous code and invitation-link calls (ADR-0012). Configurable only so tests can run long flows.
        var authPerMinute = configuration.GetValue("RateLimits:AuthPerMinute", 10);
        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy(IdentityTenantModule.AuthRateLimitPolicy, http => RateLimitPartition.GetFixedWindowLimiter(
                http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = authPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
        });

        // Real SMTP when Email:Smtp:Host is set (any environment); otherwise the local pickup folder in Development.
        services.AddOptions<SmtpOptions>().BindConfiguration(SmtpOptions.Section);
        if (configuration.GetSection(SmtpOptions.Section).Get<SmtpOptions>() is { IsConfigured: true })
        {
            services.AddSingleton<IEmailSender, SmtpEmailSender>();
        }
        else if (environment.IsDevelopment())
        {
            services.AddSingleton<IEmailSender, PickupFolderEmailSender>();
        }
        else
        {
            services.AddSingleton<IEmailSender, NotConfiguredEmailSender>();
        }
        return services;
    }

    /// <summary>
    /// Rejects state-changing API calls without the custom header. Browsers cannot add it cross-site without a CORS
    /// pre-flight, which only our allow-listed origins pass (OWASP custom-request-header CSRF defence, with SameSite=Strict).
    /// </summary>
    public static IApplicationBuilder UseCsrfHeaderCheck(this IApplicationBuilder app) => app.Use(async (http, next) =>
    {
        var unsafeMethod = !(HttpMethods.IsGet(http.Request.Method) || HttpMethods.IsHead(http.Request.Method) || HttpMethods.IsOptions(http.Request.Method));
        if (unsafeMethod && http.Request.Path.StartsWithSegments("/api", StringComparison.Ordinal) &&
            !string.Equals(http.Request.Headers[CsrfHeader], "1", StringComparison.Ordinal))
        {
            await Results.Problem("Missing anti-forgery header.", statusCode: StatusCodes.Status400BadRequest).ExecuteAsync(http);
            return;
        }
        await next(http);
    });

    /// <summary>Copies the signed-in user id into the request context (used by EF, RLS session settings and audit).</summary>
    public static IApplicationBuilder UseRequestUser(this IApplicationBuilder app) => app.Use(async (http, next) =>
    {
        if (http.User.Identity?.IsAuthenticated == true &&
            Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            http.RequestServices.GetRequiredService<RequestContext>().SetUser(userId);
        }
        await next(http);
    });
}
