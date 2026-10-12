using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CodingTasks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "coding_runs",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    run_id = table.Column<Guid>(type: "uuid", nullable: false),
                    requested_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    is_final = table.Column<bool>(type: "boolean", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_coding_runs", x => x.id);
                    table.UniqueConstraint("AK_coding_runs_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_coding_runs_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_coding_runs_interview_items_item_id",
                        column: x => x.item_id,
                        principalSchema: "app",
                        principalTable: "interview_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "coding_workspaces",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    files_json = table.Column<string>(type: "jsonb", nullable: false),
                    saved_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_coding_workspaces", x => x.id);
                    table.UniqueConstraint("AK_coding_workspaces_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_coding_workspaces_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_coding_workspaces_interview_items_item_id",
                        column: x => x.item_id,
                        principalSchema: "app",
                        principalTable: "interview_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_coding_runs_item_id_run_id",
                schema: "app",
                table: "coding_runs",
                columns: new[] { "item_id", "run_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_coding_runs_session_id",
                schema: "app",
                table: "coding_runs",
                column: "session_id");

            migrationBuilder.CreateIndex(
                name: "IX_coding_workspaces_item_id",
                schema: "app",
                table: "coding_workspaces",
                column: "item_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_coding_workspaces_session_id",
                schema: "app",
                table: "coding_workspaces",
                column: "session_id");

            // P02-03 second lock: every read and write of a candidate's code and runs must match app.tenant_id.
            migrationBuilder.Sql(@"
ALTER TABLE app.coding_workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.coding_workspaces USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.coding_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.coding_runs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "coding_runs",
                schema: "app");

            migrationBuilder.DropTable(
                name: "coding_workspaces",
                schema: "app");
        }
    }
}
