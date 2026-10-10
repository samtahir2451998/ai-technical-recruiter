using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InterviewGreeting : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "candidate_name",
                schema: "app",
                table: "assessment_sessions",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "company_name",
                schema: "app",
                table: "assessment_sessions",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "candidate_name",
                schema: "app",
                table: "assessment_sessions");

            migrationBuilder.DropColumn(
                name: "company_name",
                schema: "app",
                table: "assessment_sessions");
        }
    }
}
