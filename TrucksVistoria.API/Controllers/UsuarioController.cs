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

            var roleTipo = AppPermissions.NormalizeRole(usuario.TipoUsuario);
            var roleCargo = AppPermissions.NormalizeRole(usuario.Cargo);
            var role = roleTipo == "admin" || roleCargo == "admin"
                ? "admin"
                : roleTipo;
            var overrides = await _context.RolePermissions
                .Where(item => item.EmpresaNome == usuario.EmpresaNome && item.Role == role)
                .ToDictionaryAsync(item => item.Permission, item => item.Enabled, cancellationToken);

            var permissions = AppPermissions.Defaults(role);
            foreach (var (permission, enabled) in overrides)
            {
                if (permissions.ContainsKey(permission))
                {
                    permissions[permission] = enabled;
                }
            }

            return Ok(new { role, permissions });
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
                return Forbid();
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
                return Forbid();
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
}