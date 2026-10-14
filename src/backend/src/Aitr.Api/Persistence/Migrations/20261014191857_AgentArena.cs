using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AgentArena : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "assistance_mode",
                schema: "app",
                table: "tenants",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "assisted");

            migrationBuilder.CreateTable(
                name: "agent_actions",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    turn_id = table.Column<Guid>(type: "uuid", nullable: true),
                    step_id = table.Column<Guid>(type: "uuid", nullable: true),
                    kind = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    detail = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agent_actions", x => x.id);
                    table.UniqueConstraint("AK_agent_actions_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_agent_actions_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "agent_turns",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    prompt = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    ordinal = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    refusal_reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    prompt_version = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    model = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    input_tokens = table.Column<int>(type: "integer", nullable: false),
                    output_tokens = table.Column<int>(type: "integer", nullable: false),
                    requested_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    completed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agent_turns", x => x.id);
                    table.UniqueConstraint("AK_agent_turns_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_agent_turns_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_agent_turns_interview_items_item_id",
                        column: x => x.item_id,
                        principalSchema: "app",
                        principalTable: "interview_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "agent_steps",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    turn_id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    ordinal = table.Column<int>(type: "integer", nullable: false),
                    title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    rationale = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    path = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    proposed_content = table.Column<string>(type: "text", nullable: false),
                    content_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    planted_defect = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    decision = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    decision_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agent_steps", x => x.id);
                    table.UniqueConstraint("AK_agent_steps_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_agent_steps_agent_turns_turn_id",
                        column: x => x.turn_id,
                        principalSchema: "app",
                        principalTable: "agent_turns",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_agent_steps_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_agent_actions_item_id_at",
                schema: "app",
                table: "agent_actions",
                columns: new[] { "item_id", "at" });

            migrationBuilder.CreateIndex(
                name: "IX_agent_actions_session_id",
                schema: "app",
                table: "agent_actions",
                column: "session_id");

            migrationBuilder.CreateIndex(
                name: "IX_agent_steps_session_id",
                schema: "app",
                table: "agent_steps",
                column: "session_id");

            migrationBuilder.CreateIndex(
                name: "IX_agent_steps_turn_id_ordinal",
                schema: "app",
                table: "agent_steps",
                columns: new[] { "turn_id", "ordinal" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_agent_turns_item_id_ordinal",
                schema: "app",
                table: "agent_turns",
                columns: new[] { "item_id", "ordinal" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_agent_turns_session_id",
                schema: "app",
                table: "agent_turns",
                column: "session_id");

            // P02-03 second lock: the agent arena holds candidate prompts and code, so every read and write must match app.tenant_id.
            migrationBuilder.Sql(@"
ALTER TABLE app.agent_turns ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.agent_turns USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.agent_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.agent_steps USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.agent_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.agent_actions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());

-- P06-03: agent_actions is the evidence Phase 7 scores oversight from, so a row may never be rewritten.
-- UPDATE only: deleting the whole session's rows stays possible, because retention deletion must keep working.
CREATE FUNCTION app.reject_agent_action_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'agent actions are append-only'; END $$;
CREATE TRIGGER agent_actions_append_only BEFORE UPDATE ON app.agent_actions FOR EACH ROW EXECUTE FUNCTION app.reject_agent_action_change();
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP TRIGGER IF EXISTS agent_actions_append_only ON app.agent_actions;
DROP FUNCTION IF EXISTS app.reject_agent_action_change();
");

            migrationBuilder.DropTable(
                name: "agent_actions",
                schema: "app");

            migrationBuilder.DropTable(
                name: "agent_steps",
                schema: "app");

            migrationBuilder.DropTable(
                name: "agent_turns",
                schema: "app");

            migrationBuilder.DropColumn(
                name: "assistance_mode",
                schema: "app",
                table: "tenants");
        }
    }
}
