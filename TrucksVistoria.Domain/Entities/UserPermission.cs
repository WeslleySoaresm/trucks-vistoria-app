using System.ComponentModel.DataAnnotations;

namespace TrucksVistoria.Domain.Entities;

public class UserPermission
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, StringLength(120)]
    public string EmpresaNome { get; set; } = string.Empty;

    public Guid UsuarioId { get; set; }
    public Usuario Usuario { get; set; } = null!;

    [Required, StringLength(50)]
    public string Permission { get; set; } = string.Empty;

    public bool Enabled { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
