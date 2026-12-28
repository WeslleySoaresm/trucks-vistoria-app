using TrucksVistoria.Domain.Entities;

namespace TrucksVistoria.API.Permissions;

public static class AppPermissions
{
    public static readonly string[] Modules =
    {
        "nova", "admin", "dados", "meta", "historico", "checkcar", "ajuda", "permissoes"
    };

    public static readonly string[] ManagedRoles = { "gestor", "funcionario" };
    public static readonly string[] IndividuallyManagedModules =
        Modules.Where(module => module != "permissoes").ToArray();

    public static string RoleFor(Usuario user)
    {
        var tipo = NormalizeRole(user.TipoUsuario);
        return tipo == "admin" || NormalizeRole(user.Cargo) == "admin" ? "admin" : tipo;
    }

    public static Dictionary<string, bool> Resolve(
        string role,
        IEnumerable<KeyValuePair<string, bool>> roleOverrides,
        IEnumerable<KeyValuePair<string, bool>> userOverrides)
    {
        var permissions = Defaults(role);
        foreach (var (permission, enabled) in roleOverrides)
        {
            if (permissions.ContainsKey(permission))
            {
                permissions[permission] = enabled;
            }
        }

        if (role != "admin")
        {
            foreach (var (permission, enabled) in userOverrides)
            {
                if (IndividuallyManagedModules.Contains(permission))
                {
                    permissions[permission] = enabled;
                }
            }
        }

        return permissions;
    }

    public static Dictionary<string, bool> Defaults(string role)
    {
        var permissions = Modules.ToDictionary(permission => permission, _ => false);

        foreach (var permission in role.ToLowerInvariant() switch
        {
            "admin" => Modules,
            "gestor" => new[] { "nova", "admin", "dados", "checkcar", "ajuda" },
            _ => new[] { "nova", "meta", "historico", "checkcar", "ajuda" }
        })
        {
            permissions[permission] = true;
        }

        return permissions;
    }

    public static string NormalizeRole(string? role)
    {
        var normalized = role?.Trim().ToLowerInvariant();
        return normalized switch
        {
            "admin" or "administrador" or "master" => "admin",
            "gestor" => "gestor",
            _ => "funcionario"
        };
    }

    public static bool IsAdministrator(Usuario user, string email)
    {
        return user.Email.Equals(email, StringComparison.OrdinalIgnoreCase)
            && (NormalizeRole(user.TipoUsuario) == "admin"
                || NormalizeRole(user.Cargo) == "admin");
    }
}
