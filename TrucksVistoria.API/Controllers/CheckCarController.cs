using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SeuProjeto.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims; // 👈 Necessário para resolver o erro CS0103 (ClaimTypes)
using System.Threading.Tasks;
using TrucksVistoria.Infrastructure;
using TrucksVistoria.API.Permissions;
using TrucksVistoria.API.Services;

namespace SeuProjeto.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CheckCarController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly SupabaseSessionService _sessionService;

        public CheckCarController(AppDbContext context, SupabaseSessionService sessionService)
        {
            _context = context;
            _sessionService = sessionService;
        }

        // GET: api/CheckCar/search?term=ABC
        [HttpGet("search")]
        public async Task<ActionResult<IEnumerable<ChecklistEntrada>>> BuscarRelatorios([FromQuery] string term)
        {
            if (string.IsNullOrWhiteSpace(term) || term.Trim().Length < 2)
            {
                return BadRequest(new { mensagem = "O termo de busca deve ter pelo menos 2 caracteres." });
            }

            string searchTerm = term.Trim().ToUpper();

            try
            {
                var resultados = await _context.ChecklistsEntrada
                    .AsNoTracking()
                    .Where(c => c.Placa.ToUpper().Contains(searchTerm) ||
                                c.Cliente.ToUpper().Contains(searchTerm) ||
                                c.Modelo.ToUpper().Contains(searchTerm))
                    .OrderByDescending(c => c.DataCadastro)
                    .Take(50)
                    .ToListAsync();

                return Ok(resultados);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensagem = $"Erro interno na busca: {ex.Message}" });
            }
        }

        // POST: api/CheckCar
        [HttpPost]
        public async Task<IActionResult> SalvarChecklist([FromBody] ChecklistEntrada novoChecklist)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            try
            {
                novoChecklist.DataCadastro = DateTime.UtcNow;
                _context.ChecklistsEntrada.Add(novoChecklist);
                await _context.SaveChangesAsync();

                return Ok(new { mensagem = "Checklist de entrada pericial salvo com sucesso!", id = novoChecklist.Id });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Erro interno ao salvar no banco: {ex.Message}");
            }
        }

        // GET: api/CheckCar/relatorio/ABC1234
        [HttpGet("relatorio/{placa}")]
        public async Task<IActionResult> ObterRelatorioPorPlaca(string placa)
        {
            if (string.IsNullOrEmpty(placa)) return BadRequest("Placa inválida.");

            var checklist = await _context.ChecklistsEntrada
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Placa == placa.ToUpper().Trim());

            if (checklist == null)
            {
                return NotFound(new { mensagem = "Nenhum checklist de entrada encontrado para esta placa." });
            }

            return Ok(checklist);
        }

        // GET: api/CheckCar
        [HttpGet]
        [Authorize]
        public async Task<IActionResult> ObterVistorias()
        {
            var usuarioId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var usuarioRole = User.FindFirst(ClaimTypes.Role)?.Value;

            // Retorna os registros da tabela ChecklistsEntrada
            if (usuarioRole == "gestor" || usuarioRole == "master")
            {
                var checklists = await _context.ChecklistsEntrada
                    .AsNoTracking()
                    .OrderByDescending(c => c.DataCadastro)
                    .ToListAsync();

                return Ok(checklists);
            }

            return Forbid();
        }

        [HttpGet("analytics")]
        public async Task<IActionResult> ObterAnaliseGerencial(CancellationToken cancellationToken)
        {
            try
            {
                var email = await _sessionService.GetEmailAsync(
                    Request.Headers.Authorization.ToString(),
                    cancellationToken);
                if (string.IsNullOrWhiteSpace(email))
                {
                    return Unauthorized("Sessão inválida ou expirada.");
                }

                var usuario = await _context.Usuarios
                    .AsNoTracking()
                    .FirstOrDefaultAsync(item => item.Email.ToLower() == email, cancellationToken);
                var role = AppPermissions.NormalizeRole(usuario?.TipoUsuario ?? usuario?.Cargo);
                var roleCargo = AppPermissions.NormalizeRole(usuario?.Cargo);

                if (usuario == null || (role != "admin" && roleCargo != "admin" && role != "gestor"))
                {
                    return Forbid();
                }

                var checklists = await _context.ChecklistsEntrada
                    .AsNoTracking()
                    .OrderByDescending(item => item.DataCadastro)
                    .ToListAsync(cancellationToken);

                return Ok(checklists);
            }
            catch (Exception)
            {
                return StatusCode(503, "O banco de dados está indisponível. Configure a conexão PostgreSQL e tente novamente.");
            }
        }
    }
}