using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;
using TrucksVistoria.Infrastructure; 
using TrucksVistoria.Domain.Entities;
using TrucksVistoria.API.Permissions;
using TrucksVistoria.API.Services;

namespace MobileTrucks.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UsuarioController : ControllerBase
    {
        private readonly AppDbContext _context; 
        private readonly SupabaseSessionService _sessionService;

        public UsuarioController(AppDbContext context, SupabaseSessionService sessionService)
        {
            _context = context;
            _sessionService = sessionService;
        }

        // 1. POST: api/usuario
        [HttpPost]
        public async Task<IActionResult> CadastrarUsuario([FromBody] UsuarioRequest model)
        {
            if (model == null)
            {
                return BadRequest("Dados inválidos.");
            }

            try
            {
                var novoUsuario = new TrucksVistoria.Domain.Entities.Usuario
                {
                    Id = model.Id == Guid.Empty ? Guid.NewGuid() : model.Id,
                    Nome = model.Nome,
                    Email = model.Email.ToLower().Trim(),
                    EmpresaNome = model.EmpresaNome.Trim(), // 👈 Atribuição direta da string limpa
                    TipoUsuario = model.TipoUsuario,
                    StatusPresenca = model.StatusPresenca ?? "offline",
                    FotoUrl = model.FotoUrl
                };

                _context.Usuarios.Add(novoUsuario);
                await _context.SaveChangesAsync();

                return Ok(novoUsuario);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Erro interno ao salvar: {ex.Message}");
            }
        }

        // 2. GET: api/usuario?empresaNome=TEXTO
        // CORRIGIDO: Modificado de 'Guid empresaId' para 'string empresaNome' para habilitar o isolamento nominal solicitado
        [HttpGet]
        public async Task<IActionResult> ListarPorEmpresa([FromQuery] string? empresaNome)
        {
            if (string.IsNullOrWhiteSpace(empresaNome))
            {
                return BadRequest("O parâmetro 'empresaNome' é obrigatório.");
            }

            try
            {
                // Busca ignorando espaçamentos marginais e case-sensitivity
                var usuarios = await _context.Usuarios
                    .Where(u => u.EmpresaNome.ToLower() == empresaNome.ToLower().Trim())
                    .ToListAsync();

                return Ok(usuarios);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Erro ao buscar usuários: {ex.Message}");
            }
        }

        // GET: api/usuario/perfil?email=w@w.com
        [HttpGet("perfil")]
        public async Task<IActionResult> ObterPerfilPorEmail([FromQuery] string email)
        {
            if (string.IsNullOrWhiteSpace(email))
            {
                return BadRequest("O e-mail é obrigatório.");
            }

            try
            {
                var usuario = await _context.Usuarios
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower().Trim());

                if (usuario == null)
                {
                    return NotFound($"Usuário com o e-mail {email} não foi encontrado no banco local.");
                }

                return Ok(usuario);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Erro ao buscar perfil: {ex.Message}");
            }
        }

        [HttpGet("permissoes")]
        public async Task<IActionResult> ObterMinhasPermissoes(CancellationToken cancellationToken)
        {
            var usuario = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (usuario == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            var role = AppPermissions.RoleFor(usuario);
            var overrides = await _context.RolePermissions
                .Where(item => item.EmpresaNome == usuario.EmpresaNome && item.Role == role)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
            var userOverrides = await _context.UserPermissions
                .Where(item => item.EmpresaNome == usuario.EmpresaNome && item.UsuarioId == usuario.Id)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
            var permissions = AppPermissions.Resolve(role, overrides, userOverrides);

            return Ok(new { role, permissions });
        }

        [HttpGet("permissoes/usuarios")]
        public async Task<IActionResult> ListarUsuariosParaPermissoes(CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome))
            {
                return StatusCode(StatusCodes.Status403Forbidden, "Acesso permitido apenas a administradores.");
            }

            var usuarios = await _context.Usuarios.AsNoTracking()
                .Where(user => user.EmpresaNome == administrador.EmpresaNome)
                .OrderBy(user => user.Nome)
                .Select(user => new { user.Id, user.Nome, user.Email, user.TipoUsuario, user.Cargo })
                .ToListAsync(cancellationToken);

            return Ok(usuarios.Select(user => new
            {
                user.Id,
                user.Nome,
                user.Email,
                role = AppPermissions.NormalizeRole(user.TipoUsuario) == "admin"
                    || AppPermissions.NormalizeRole(user.Cargo) == "admin"
                    ? "admin"
                    : AppPermissions.NormalizeRole(user.TipoUsuario)
            }));
        }

        [HttpGet("permissoes/usuarios/{usuarioId:guid}")]
        public async Task<IActionResult> ObterPermissoesDoUsuario(Guid usuarioId, CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome))
            {
                return StatusCode(StatusCodes.Status403Forbidden, "Acesso permitido apenas a administradores.");
            }

            var usuario = await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(
                user => user.Id == usuarioId && user.EmpresaNome == administrador.EmpresaNome,
                cancellationToken);
            if (usuario == null)
            {
                return NotFound();
            }

            var role = AppPermissions.RoleFor(usuario);
            var roleOverrides = await _context.RolePermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.Role == role)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
            var userOverrides = await _context.UserPermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.UsuarioId == usuarioId)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);
            var inheritedPermissions = AppPermissions.Resolve(role, roleOverrides, Array.Empty<KeyValuePair<string, bool>>());

            return Ok(new
            {
                usuario = new { usuario.Id, usuario.Nome, usuario.Email, role },
                editableModules = role == "admin" ? Array.Empty<string>() : AppPermissions.IndividuallyManagedModules,
                inheritedPermissions,
                overrides = userOverrides
                    .Where(item => AppPermissions.IndividuallyManagedModules.Contains(item.Key))
                    .ToDictionary(item => item.Key, item => item.Value),
                permissions = AppPermissions.Resolve(role, roleOverrides, userOverrides)
            });
        }

        [HttpPut("permissoes/usuarios/{usuarioId:guid}")]
        public async Task<IActionResult> AtualizarPermissoesDoUsuario(
            Guid usuarioId,
            [FromBody] UserPermissionsRequest request,
            CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome))
            {
                return StatusCode(StatusCodes.Status403Forbidden, "Acesso permitido apenas a administradores.");
            }

            var usuario = await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(
                user => user.Id == usuarioId && user.EmpresaNome == administrador.EmpresaNome,
                cancellationToken);
            if (usuario == null)
            {
                return NotFound();
            }

            if (AppPermissions.RoleFor(usuario) == "admin")
            {
                return BadRequest("As permissões de administradores não podem ser alteradas individualmente.");
            }

            if (request?.Permissions == null
                || request.Permissions.Keys.Any(permission => !AppPermissions.IndividuallyManagedModules.Contains(permission)))
            {
                return BadRequest("A lista contém módulos inválidos ou reservados a administradores.");
            }

            var existentes = await _context.UserPermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.UsuarioId == usuarioId)
                .ToListAsync(cancellationToken);

            foreach (var (modulo, enabled) in request.Permissions)
            {
                var registro = existentes.FirstOrDefault(item => item.Permission == modulo);
                if (!enabled.HasValue)
                {
                    if (registro != null)
                    {
                        _context.UserPermissions.Remove(registro);
                    }
                }
                else if (registro == null)
                {
                    _context.UserPermissions.Add(new UserPermission
                    {
                        EmpresaNome = administrador.EmpresaNome,
                        UsuarioId = usuarioId,
                        Permission = modulo,
                        Enabled = enabled.Value,
                        UpdatedAtUtc = DateTime.UtcNow
                    });
                }
                else
                {
                    registro.Enabled = enabled.Value;
                    registro.UpdatedAtUtc = DateTime.UtcNow;
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return NoContent();
        }

        [HttpGet("permissoes/roles")]
        public async Task<IActionResult> ObterMatrizDePermissoes(CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            if (!AppPermissions.IsAdministrator(administrador, administrador.Email))
            {
                return StatusCode(StatusCodes.Status403Forbidden, "Acesso permitido apenas a administradores.");
            }

            var registros = await _context.RolePermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome
                    && AppPermissions.ManagedRoles.Contains(item.Role))
                .ToListAsync(cancellationToken);

            var matrix = AppPermissions.ManagedRoles.ToDictionary(
                role => role,
                role =>
                {
                    var permissions = AppPermissions.Defaults(role);
                    foreach (var registro in registros.Where(item => item.Role == role))
                    {
                        if (permissions.ContainsKey(registro.Permission))
                        {
                            permissions[registro.Permission] = registro.Enabled;
                        }
                    }

                    return permissions;
                }
            );

            return Ok(new
            {
                empresaNome = administrador.EmpresaNome,
                permissions = AppPermissions.Modules,
                roles = matrix
            });
        }

        [HttpPut("permissoes/roles/{role}")]
        public async Task<IActionResult> AtualizarPermissoesDaRole(
            string role,
            [FromBody] RolePermissionsRequest request,
            CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null)
            {
                return Unauthorized("Sessão inválida ou expirada.");
            }

            if (!AppPermissions.IsAdministrator(administrador, administrador.Email))
            {
                return StatusCode(StatusCodes.Status403Forbidden, "Acesso permitido apenas a administradores.");
            }

            role = AppPermissions.NormalizeRole(role);
            if (!AppPermissions.ManagedRoles.Contains(role))
            {
                return BadRequest("Este perfil não pode ser configurado.");
            }

            if (request?.Permissions == null
                || request.Permissions.Keys.Any(permission => !AppPermissions.Modules.Contains(permission)))
            {
                return BadRequest("A matriz contém módulos inválidos.");
            }

            var existentes = await _context.RolePermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.Role == role)
                .ToListAsync(cancellationToken);

            foreach (var modulo in AppPermissions.Modules)
            {
                if (!request.Permissions.TryGetValue(modulo, out var enabled))
                {
                    continue;
                }

                var registro = existentes.FirstOrDefault(item => item.Permission == modulo);
                if (registro == null)
                {
                    _context.RolePermissions.Add(new RolePermission
                    {
                        EmpresaNome = administrador.EmpresaNome,
                        Role = role,
                        Permission = modulo,
                        Enabled = enabled,
                        UpdatedAtUtc = DateTime.UtcNow
                    });
                }
                else
                {
                    registro.Enabled = enabled;
                    registro.UpdatedAtUtc = DateTime.UtcNow;
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return NoContent();
        }

        [HttpGet("permissoes/acoes")]
        public async Task<IActionResult> ObterMinhasAcoes(CancellationToken cancellationToken)
        {
            var usuario = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (usuario == null) return Unauthorized("Sessão inválida ou expirada.");
            if (string.IsNullOrWhiteSpace(usuario.EmpresaNome)) return StatusCode(StatusCodes.Status403Forbidden);

            var role = AppPermissions.RoleFor(usuario);
            var roleOverrides = await ObterAjustesPerfil(usuario.EmpresaNome, role, cancellationToken);
            var userOverrides = await ObterAjustesUsuario(usuario.EmpresaNome, usuario.Id, cancellationToken);
            var modules = AppPermissions.Resolve(role, roleOverrides, userOverrides);
            return Ok(new { role, permissions = ActionPermissions.Resolve(role, modules, roleOverrides, userOverrides) });
        }

        [HttpGet("permissoes/acoes/roles/{role}")]
        public async Task<IActionResult> ObterAcoesDaRole(string role, CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null) return Unauthorized("Sessão inválida ou expirada.");
            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome)) return StatusCode(StatusCodes.Status403Forbidden);
            if (!AppPermissions.ManagedRoles.Contains(role)) return BadRequest("Perfil inválido.");

            var roleOverrides = await ObterAjustesPerfil(administrador.EmpresaNome, role, cancellationToken);
            var modules = AppPermissions.Resolve(role, roleOverrides, Array.Empty<KeyValuePair<string, bool>>());
            return Ok(new
            {
                role,
                availableActions = ActionPermissions.Keys.Where(key => ActionPermissions.IsAvailableForRole(role, key)),
                overrides = ActionPermissions.ExtractOverrides(roleOverrides),
                permissions = ActionPermissions.Resolve(role, modules, roleOverrides, new Dictionary<string, bool>())
            });
        }

        [HttpPut("permissoes/acoes/roles/{role}")]
        public async Task<IActionResult> AtualizarAcoesDaRole(
            string role, [FromBody] ActionPermissionsRequest request, CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null) return Unauthorized("Sessão inválida ou expirada.");
            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome)) return StatusCode(StatusCodes.Status403Forbidden);
            if (!AppPermissions.ManagedRoles.Contains(role)) return BadRequest("Perfil inválido.");
            if (!AcoesValidas(request, role)) return BadRequest("A lista contém ações inválidas ou indisponíveis para o perfil.");

            var existentes = await _context.RolePermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.Role == role)
                .ToListAsync(cancellationToken);
            foreach (var (key, enabled) in request.Permissions)
            {
                var storedKey = ActionPermissions.StorageKey(key);
                var registro = existentes.FirstOrDefault(item => item.Permission == storedKey);
                if (!enabled.HasValue)
                {
                    if (registro != null) _context.RolePermissions.Remove(registro);
                }
                else if (registro == null)
                {
                    _context.RolePermissions.Add(new RolePermission
                    {
                        EmpresaNome = administrador.EmpresaNome,
                        Role = role,
                        Permission = storedKey,
                        Enabled = enabled.Value,
                        UpdatedAtUtc = DateTime.UtcNow
                    });
                }
                else
                {
                    registro.Enabled = enabled.Value;
                    registro.UpdatedAtUtc = DateTime.UtcNow;
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return NoContent();
        }

        [HttpGet("permissoes/acoes/usuarios/{usuarioId:guid}")]
        public async Task<IActionResult> ObterAcoesDoUsuario(Guid usuarioId, CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null) return Unauthorized("Sessão inválida ou expirada.");
            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome)) return StatusCode(StatusCodes.Status403Forbidden);

            var usuario = await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(
                item => item.Id == usuarioId && item.EmpresaNome == administrador.EmpresaNome, cancellationToken);
            if (usuario == null) return NotFound();

            var role = AppPermissions.RoleFor(usuario);
            var roleOverrides = await ObterAjustesPerfil(administrador.EmpresaNome, role, cancellationToken);
            var userOverrides = await ObterAjustesUsuario(administrador.EmpresaNome, usuario.Id, cancellationToken);
            var inheritedModules = AppPermissions.Resolve(role, roleOverrides, Array.Empty<KeyValuePair<string, bool>>());
            var effectiveModules = AppPermissions.Resolve(role, roleOverrides, userOverrides);
            return Ok(new
            {
                usuario = new { usuario.Id, usuario.Nome, usuario.Email, role },
                availableActions = role == "admin"
                    ? Array.Empty<string>()
                    : ActionPermissions.Keys.Where(key => ActionPermissions.IsAvailableForRole(role, key)).ToArray(),
                inheritedPermissions = ActionPermissions.Resolve(role, inheritedModules, roleOverrides, new Dictionary<string, bool>()),
                overrides = ActionPermissions.ExtractOverrides(userOverrides),
                permissions = ActionPermissions.Resolve(role, effectiveModules, roleOverrides, userOverrides)
            });
        }

        [HttpPut("permissoes/acoes/usuarios/{usuarioId:guid}")]
        public async Task<IActionResult> AtualizarAcoesDoUsuario(
            Guid usuarioId, [FromBody] ActionPermissionsRequest request, CancellationToken cancellationToken)
        {
            var administrador = await ObterUsuarioAutenticadoAsync(cancellationToken);
            if (administrador == null) return Unauthorized("Sessão inválida ou expirada.");
            if (!AppPermissions.IsAdministrator(administrador, administrador.Email)
                || string.IsNullOrWhiteSpace(administrador.EmpresaNome)) return StatusCode(StatusCodes.Status403Forbidden);

            var usuario = await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(
                item => item.Id == usuarioId && item.EmpresaNome == administrador.EmpresaNome, cancellationToken);
            if (usuario == null) return NotFound();
            var role = AppPermissions.RoleFor(usuario);
            if (role == "admin") return BadRequest("As permissões de administradores não podem ser alteradas individualmente.");
            if (!AcoesValidas(request, role)) return BadRequest("A lista contém ações inválidas ou indisponíveis para o perfil.");

            var existentes = await _context.UserPermissions
                .Where(item => item.EmpresaNome == administrador.EmpresaNome && item.UsuarioId == usuarioId)
                .ToListAsync(cancellationToken);
            foreach (var (key, enabled) in request.Permissions)
            {
                var storedKey = ActionPermissions.StorageKey(key);
                var registro = existentes.FirstOrDefault(item => item.Permission == storedKey);
                if (!enabled.HasValue)
                {
                    if (registro != null) _context.UserPermissions.Remove(registro);
                }
                else if (registro == null)
                {
                    _context.UserPermissions.Add(new UserPermission
                    {
                        EmpresaNome = administrador.EmpresaNome,
                        UsuarioId = usuarioId,
                        Permission = storedKey,
                        Enabled = enabled.Value,
                        UpdatedAtUtc = DateTime.UtcNow
                    });
                }
                else
                {
                    registro.Enabled = enabled.Value;
                    registro.UpdatedAtUtc = DateTime.UtcNow;
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return NoContent();
        }

        private static bool AcoesValidas(ActionPermissionsRequest? request, string role) =>
            request?.Permissions != null && request.Permissions.Count > 0
            && request.Permissions.Keys.All(key => ActionPermissions.IsAvailableForRole(role, key));

        private Task<Dictionary<string, bool>> ObterAjustesPerfil(string empresa, string role, CancellationToken cancellationToken) =>
            _context.RolePermissions.AsNoTracking()
                .Where(item => item.EmpresaNome == empresa && item.Role == role)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);

        private Task<Dictionary<string, bool>> ObterAjustesUsuario(string empresa, Guid usuarioId, CancellationToken cancellationToken) =>
            _context.UserPermissions.AsNoTracking()
                .Where(item => item.EmpresaNome == empresa && item.UsuarioId == usuarioId)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);

        private async Task<Usuario?> ObterUsuarioAutenticadoAsync(CancellationToken cancellationToken)
        {
            var authorization = Request.Headers.Authorization.ToString();
            var email = await _sessionService.GetEmailAsync(authorization, cancellationToken);

            return string.IsNullOrWhiteSpace(email)
                ? null
                : await _context.Usuarios.FirstOrDefaultAsync(
                    user => user.Email.ToLower() == email,
                    cancellationToken);
        }
    }

    public class UsuarioRequest
    {
        public Guid Id { get; set; }
        public required string Nome { get; set; }
        public required string Email { get; set; }
        public required string EmpresaNome { get; set; } // 👈 Modificado de Guid para string
        public required string TipoUsuario { get; set; }
        public string? StatusPresenca { get; set; }
        public string? FotoUrl { get; set; }
    }

    public class RolePermissionsRequest
    {
        public required Dictionary<string, bool> Permissions { get; set; }
    }

    public class UserPermissionsRequest
    {
        public required Dictionary<string, bool?> Permissions { get; set; }
    }

    public class ActionPermissionsRequest
    {
        public required Dictionary<string, bool?> Permissions { get; set; }
    }
}