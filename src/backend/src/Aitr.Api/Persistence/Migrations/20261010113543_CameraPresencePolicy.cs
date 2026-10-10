using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CameraPresencePolicy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "camera_presence_enabled",
                schema: "app",
                table: "tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "camera_presence_enabled",
                schema: "app",
                table: "tenants");
        }
    }
}
