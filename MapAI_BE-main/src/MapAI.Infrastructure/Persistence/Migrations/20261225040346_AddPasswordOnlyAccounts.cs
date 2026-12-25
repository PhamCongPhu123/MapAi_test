using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MapAI.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPasswordOnlyAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsPasswordOnly",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsPasswordOnly",
                table: "Users");
        }
    }
}
