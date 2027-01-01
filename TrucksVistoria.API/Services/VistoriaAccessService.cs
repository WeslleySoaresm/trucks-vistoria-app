using Microsoft.EntityFrameworkCore;
using TrucksVistoria.API.Permissions;
using TrucksVistoria.Domain.Entities;
using TrucksVistoria.Infrastructure;

namespace TrucksVistoria.API.Services;

public sealed class VistoriaAccessService
{
    private readonly AppDbContext _context;
    private readonly SupabaseSessionService _sessions;

    public VistoriaAccessService(AppDbContext context, SupabaseSessionService sessions)
    {
        _context = context;
        _sessions = sessions;
    }

    public async Task<VistoriaAccess?> ResolveAsync(string? authorization, CancellationToken cancellationToken)
    {
        var email = await _sessions.GetEmailAsync(authorization, cancellationToken);
        if (string.IsNullOrWhiteSpace(email)) return null;

        var user = await _context.Usuarios.AsNoTracking()
            .FirstOrDefaultAsync(item => item.Email.ToLower() == email, cancellationToken);
        if (user == null) return null;

        var role = AppPermissions.RoleFor(user);
        var roleOverrides = await _context.RolePermissions.AsNoTracking()
            .Where(item => item.EmpresaNome == user.EmpresaNome && item.Role == role)
            .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
        var userOverrides = await _context.UserPermissions.AsNoTracking()
            .Where(item => item.EmpresaNome == user.EmpresaNome && item.UsuarioId == user.Id)
            .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
        var modules = AppPermissions.Resolve(role, roleOverrides, userOverrides);
        var actions = ActionPermissions.Resolve(role, modules, roleOverrides, userOverrides);
        return new VistoriaAccess(user, role, actions);
    }
}

public sealed record VistoriaAccess(Usuario User, string Role, IReadOnlyDictionary<string, bool> Actions)
{
    public bool Can(string action) =>
        !string.IsNullOrWhiteSpace(User.EmpresaNome)
        && Actions.TryGetValue(action, out var enabled) && enabled;
}
