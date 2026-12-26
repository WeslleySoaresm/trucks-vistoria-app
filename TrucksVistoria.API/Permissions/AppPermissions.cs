using TrucksVistoria.Domain.Entities;

namespace TrucksVistoria.API.Permissions;

public static class AppPermissions
{
    public static readonly string[] Modules =
    {
        "nova", "admin", "dados", "meta", "historico", "checkcar", "ajuda", "permissoes"
    };

    public static readonly string[] ManagedRoles = { "gestor", "funcionario" };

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
