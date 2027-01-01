using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrucksVistoria.API.Services;
using TrucksVistoria.Domain.Entities;
using TrucksVistoria.Infrastructure;

namespace TrucksVistoria.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VistoriaController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly VistoriaAccessService _accessService;

    public VistoriaController(AppDbContext context, VistoriaAccessService accessService)
    {
        _context = context;
        _accessService = accessService;
    }

    [HttpGet]
    public async Task<IActionResult> GetVistorias([FromQuery] string? visao, CancellationToken cancellationToken)
    {
        var access = await _accessService.ResolveAsync(Request.Headers.Authorization.ToString(), cancellationToken);
        if (access == null) return Unauthorized("Sessão inválida ou expirada.");
        var action = visao switch
        {
            "painel" => "admin.ler",
            "dados" => "dados.ler",
            "meta" => "meta.ler",
            "historico" => "historico.ler",
            _ => null
        };
        if (action == null) return BadRequest("Informe uma visão de vistorias válida.");
        if (!access.Can(action)) return StatusCode(StatusCodes.Status403Forbidden);

        var query = VistoriasNoEscopo(access, visao is "meta" or "historico")
            .OrderByDescending(vistoria => vistoria.DataCriacao);
        if (visao == "painel")
        {
            var painel = await query.Select(vistoria => new
            {
                vistoria.Id,
                vistoria.DataCriacao,
                vistoria.Placa,
                vistoria.ClienteNome,
                vistoria.TipoServico,
                vistoria.Status,
                vistoria.Equipe,
                qtdFotos = vistoria.Evidencias.Count
            }).ToListAsync(cancellationToken);
            return Ok(painel);
        }

        return Ok(await query.Include(vistoria => vistoria.Evidencias).ToListAsync(cancellationToken));
    }

    [HttpPost]
    public async Task<IActionResult> CriarVistoria([FromBody] VistoriaRequest request, CancellationToken cancellationToken)
    {
        var access = await _accessService.ResolveAsync(Request.Headers.Authorization.ToString(), cancellationToken);
        if (access == null) return Unauthorized("Sessão inválida ou expirada.");
        if (!access.Can("nova.criar")) return StatusCode(StatusCodes.Status403Forbidden);

        var nomeDoCliente = !string.IsNullOrWhiteSpace(request.ClienteNome)
            ? request.ClienteNome
            : (!string.IsNullOrWhiteSpace(request.Cliente) ? request.Cliente : "Não Informado");

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        var veiculo = await _context.Veiculos.FirstOrDefaultAsync(v => v.Placa == request.Placa, cancellationToken);
        if (veiculo == null)
        {
            _context.Veiculos.Add(new Veiculo { Placa = request.Placa, ClienteNome = nomeDoCliente });
            await _context.SaveChangesAsync(cancellationToken);
        }

        var vistoria = new Vistoria
        {
            Id = Guid.NewGuid(),
            Placa = request.Placa,
            ClienteNome = nomeDoCliente,
            UsuarioId = access.User.Id,
            EmpresaNome = access.User.EmpresaNome,
            Equipe = request.Equipe ?? "Geral",
            TipoServico = request.TipoServico ?? "Geral",
            Observacao = request.Observacao ?? "",
            Localizacao = request.Localizacao ?? "Não autorizada",
            Status = request.Status ?? "inicial",
            DataCriacao = DateTime.UtcNow
        };
        _context.Vistorias.Add(vistoria);
        if (_context.Entry(vistoria).Metadata.FindProperty("VeiculoPlaca") != null)
            _context.Entry(vistoria).Property("VeiculoPlaca").CurrentValue = request.Placa;
        await _context.SaveChangesAsync(cancellationToken);

        foreach (var foto in request.Evidencias ?? new List<string>())
        {
            _context.Evidencias.Add(new Evidencia
            {
                Id = Guid.NewGuid(),
                VistoriaId = vistoria.Id!.Value,
                UrlFoto = foto
            });
        }
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Ok(new { message = "Vistoria salva com sucesso!", id = vistoria.Id });
    }

    [HttpDelete("acoes/excluir-massa")]
    public async Task<IActionResult> DeleteMultiple(
        [FromBody] List<Guid> ids, [FromQuery] string? visao, CancellationToken cancellationToken)
    {
        var access = await _accessService.ResolveAsync(Request.Headers.Authorization.ToString(), cancellationToken);
        if (access == null) return Unauthorized("Sessão inválida ou expirada.");
        var action = AcaoDeExclusao(visao);
        if (action == null) return BadRequest("Informe uma visão de exclusão válida.");
        if (!access.Can(action)) return StatusCode(StatusCodes.Status403Forbidden);
        if (ids == null || ids.Count == 0) return BadRequest("Nenhum ID fornecido.");

        var idsUnicos = ids.Distinct().ToArray();
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        var vistorias = await VistoriasNoEscopo(access, visao == "meta")
            .Include(vistoria => vistoria.Evidencias)
            .Where(vistoria => vistoria.Id.HasValue && idsUnicos.Contains(vistoria.Id.Value))
            .ToListAsync(cancellationToken);
        if (vistorias.Count != idsUnicos.Length) return NotFound("Um ou mais registros não foram encontrados.");

        _context.Evidencias.RemoveRange(vistorias.SelectMany(vistoria => vistoria.Evidencias));
        _context.Vistorias.RemoveRange(vistorias);
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Ok(new { message = $"{vistorias.Count} registros excluídos com sucesso." });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> ExcluirVistoria(
        Guid id, [FromQuery] string? visao, CancellationToken cancellationToken)
    {
        var access = await _accessService.ResolveAsync(Request.Headers.Authorization.ToString(), cancellationToken);
        if (access == null) return Unauthorized("Sessão inválida ou expirada.");
        var action = AcaoDeExclusao(visao);
        if (action == null) return BadRequest("Informe uma visão de exclusão válida.");
        if (!access.Can(action)) return StatusCode(StatusCodes.Status403Forbidden);

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        var vistoria = await VistoriasNoEscopo(access, visao == "meta")
            .Include(item => item.Evidencias)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (vistoria == null) return NotFound("Vistoria não encontrada.");

        _context.Evidencias.RemoveRange(vistoria.Evidencias);
        _context.Vistorias.Remove(vistoria);
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Ok(new { message = "Excluída com sucesso!" });
    }

    [HttpGet("clientes-historico")]
    public async Task<IActionResult> GetClientesHistorico(CancellationToken cancellationToken)
    {
        var access = await _accessService.ResolveAsync(Request.Headers.Authorization.ToString(), cancellationToken);
        if (access == null) return Unauthorized("Sessão inválida ou expirada.");
        if (!access.Can("nova.criar")) return StatusCode(StatusCodes.Status403Forbidden);

        var clientes = await VistoriasNoEscopo(access, access.Role == "funcionario")
            .Where(vistoria => !string.IsNullOrEmpty(vistoria.ClienteNome))
            .Select(vistoria => vistoria.ClienteNome.Trim().ToUpper())
            .Distinct()
            .OrderBy(nome => nome)
            .ToListAsync(cancellationToken);
        return Ok(clientes);
    }

    private IQueryable<Vistoria> VistoriasNoEscopo(VistoriaAccess access, bool somenteProprias)
    {
        var query = _context.Vistorias.Where(vistoria => vistoria.EmpresaNome == access.User.EmpresaNome);
        return somenteProprias ? query.Where(vistoria => vistoria.UsuarioId == access.User.Id) : query;
    }

    private static string? AcaoDeExclusao(string? visao) => visao switch
    {
        "dados" => "dados.excluir",
        "meta" => "meta.excluir",
        _ => null
    };
}

public class VistoriaRequest
{
    public string Placa { get; set; } = string.Empty;
    public string Cliente { get; set; } = string.Empty;
    public string ClienteNome { get; set; } = string.Empty;
    public string Equipe { get; set; } = string.Empty;
    public string TipoServico { get; set; } = string.Empty;
    public string Observacao { get; set; } = string.Empty;
    public string Localizacao { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string UsuarioId { get; set; } = string.Empty;
    public List<string> Evidencias { get; set; } = new();
}
