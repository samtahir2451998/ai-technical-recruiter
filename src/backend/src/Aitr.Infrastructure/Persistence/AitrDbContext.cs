using System.Reflection;
using System.Text;
using Microsoft.EntityFrameworkCore;

namespace Aitr.Infrastructure.Persistence;

/// <summary>Assemblies whose <c>IEntityTypeConfiguration</c> classes form the model. Supplied by the API host,
/// so Infrastructure never references modules directly (ADR-0001).</summary>
public sealed record ModelSources(IReadOnlyList<Assembly> Assemblies);

/// <summary>Single PostgreSQL context for the modular monolith. Schema <c>app</c>, snake_case columns.</summary>
public class AitrDbContext(DbContextOptions<AitrDbContext> options, ModelSources sources) : DbContext(options)
{
    public const string Schema = "app";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
        foreach (var assembly in sources.Assemblies)
        {
            modelBuilder.ApplyConfigurationsFromAssembly(assembly);
        }

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entity.GetProperties())
            {
                property.SetColumnName(ToSnakeCase(property.Name));
            }
        }
    }

    internal static string ToSnakeCase(string name)
    {
        var sb = new StringBuilder(name.Length + 8);
        for (var i = 0; i < name.Length; i++)
        {
            var c = name[i];
            if (char.IsUpper(c))
            {
                if (i > 0 && (char.IsLower(name[i - 1]) || (i + 1 < name.Length && char.IsLower(name[i + 1]) && char.IsUpper(name[i - 1]))))
                {
                    sb.Append('_');
                }
                sb.Append(char.ToLowerInvariant(c));
            }
            else
            {
                sb.Append(c);
            }
        }
        return sb.ToString();
    }
}
