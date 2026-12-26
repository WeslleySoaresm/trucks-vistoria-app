using System.ComponentModel.DataAnnotations;

namespace TrucksVistoria.Domain.Entities;

public class RolePermission
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, StringLength(120)]
    public string EmpresaNome { get; set; } = string.Empty;

    [Required, StringLength(30)]
    public string Role { get; set; } = string.Empty;

    [Required, StringLength(50)]
    public string Permission { get; set; } = string.Empty;

    public bool Enabled { get; set; }

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
