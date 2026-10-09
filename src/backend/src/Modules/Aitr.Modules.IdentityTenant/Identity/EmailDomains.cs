namespace Aitr.Modules.IdentityTenant.Identity;

/// <summary>Personal email providers never become a workspace's company domain (no join-by-domain for gmail.com etc.).</summary>
internal static class EmailDomains
{
    private static readonly HashSet<string> Personal = new(StringComparer.OrdinalIgnoreCase)
    {
        "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com",
        "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "mail.com",
        "zoho.com", "yandex.com", "yandex.ru", "qq.com", "163.com", "126.com", "hey.com", "fastmail.com", "tutanota.com",
    };

    public static string DomainOf(string email) => email[(email.LastIndexOf('@') + 1)..].ToLowerInvariant();

    public static bool IsPersonal(string domain) => Personal.Contains(domain);

    /// <summary>Minimal shape check; the email code proves ownership.</summary>
    public static bool LooksValid(string email)
    {
        var at = email.LastIndexOf('@');
        return email.Length <= 320 && at > 0 && at < email.Length - 3 && email.IndexOf('.', at) > at + 1 && !email.Any(char.IsWhiteSpace);
    }
}
