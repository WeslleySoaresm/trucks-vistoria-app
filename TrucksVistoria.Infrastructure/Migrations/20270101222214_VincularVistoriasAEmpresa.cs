using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrucksVistoria.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class VincularVistoriasAEmpresa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "EmpresaNome",
                schema: "MobileTrucks",
                table: "Vistorias",
                type: "text",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Vistorias_EmpresaNome_UsuarioId",
                schema: "MobileTrucks",
                table: "Vistorias",
                columns: new[] { "EmpresaNome", "UsuarioId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Vistorias_EmpresaNome_UsuarioId",
                schema: "MobileTrucks",
                table: "Vistorias");

            migrationBuilder.DropColumn(
                name: "EmpresaNome",
                schema: "MobileTrucks",
                table: "Vistorias");
        }
    }
}
