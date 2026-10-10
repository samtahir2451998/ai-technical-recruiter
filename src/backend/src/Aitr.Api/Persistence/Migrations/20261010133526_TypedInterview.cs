using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TypedInterview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "assessment_sessions",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    invitation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    candidate_id = table.Column<Guid>(type: "uuid", nullable: false),
                    state = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    role_title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    content_version = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    stage2started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    stage2deadline_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    system_paused_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    completed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    credit_consumed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_assessment_sessions", x => x.id);
                    table.UniqueConstraint("AK_assessment_sessions_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "candidate_claims",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    quote = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    skill = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_candidate_claims", x => x.id);
                    table.UniqueConstraint("AK_candidate_claims_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_candidate_claims_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "interview_items",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    stage = table.Column<int>(type: "integer", nullable: false),
                    ordinal = table.Column<int>(type: "integer", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    content_key = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    question = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    about = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    prompt_ref = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    invocation_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    source_item_id = table.Column<Guid>(type: "uuid", nullable: true),
                    answer = table.Column<string>(type: "character varying(20000)", maxLength: 20000, nullable: true),
                    draft = table.Column<string>(type: "character varying(20000)", maxLength: 20000, nullable: true),
                    draft_saved_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    opened_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    answered_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_interview_items", x => x.id);
                    table.UniqueConstraint("AK_interview_items_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_interview_items_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "model_invocations",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: true),
                    external_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    prompt_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    prompt_version = table.Column<int>(type: "integer", nullable: true),
                    prompt_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    input_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    model_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    model_digest = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    attempts = table.Column<int>(type: "integer", nullable: false),
                    outcome = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    input_tokens = table.Column<int>(type: "integer", nullable: true),
                    output_tokens = table.Column<int>(type: "integer", nullable: true),
                    latency_ms = table.Column<int>(type: "integer", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_model_invocations", x => x.id);
                    table.UniqueConstraint("AK_model_invocations_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_model_invocations_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "session_events",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: true),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    value = table.Column<int>(type: "integer", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_session_events", x => x.id);
                    table.UniqueConstraint("AK_session_events_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_session_events_assessment_sessions_session_id",
                        column: x => x.session_id,
                        principalSchema: "app",
                        principalTable: "assessment_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_assessment_sessions_tenant_id_invitation_id",
                schema: "app",
                table: "assessment_sessions",
                columns: new[] { "tenant_id", "invitation_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_candidate_claims_session_id",
                schema: "app",
                table: "candidate_claims",
                column: "session_id");

            migrationBuilder.CreateIndex(
                name: "IX_interview_items_session_id_ordinal",
                schema: "app",
                table: "interview_items",
                columns: new[] { "session_id", "ordinal" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_model_invocations_session_id_occurred_at",
                schema: "app",
                table: "model_invocations",
                columns: new[] { "session_id", "occurred_at" });

            migrationBuilder.CreateIndex(
                name: "IX_session_events_session_id_occurred_at",
                schema: "app",
                table: "session_events",
                columns: new[] { "session_id", "occurred_at" });

            // P02-03 second lock for the interview tables: every read and write must match app.tenant_id.
            // Integrity events and AI provenance are append-only (#138, P03-07): the database rejects UPDATE and DELETE.
            migrationBuilder.Sql(@"
ALTER TABLE app.assessment_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.assessment_sessions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.interview_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.interview_items USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.candidate_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.candidate_claims USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());

ALTER TABLE app.session_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.session_events FOR SELECT USING (tenant_id = app.current_tenant_id());
CREATE POLICY rls_insert ON app.session_events FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER session_events_append_only BEFORE UPDATE OR DELETE ON app.session_events FOR EACH ROW EXECUTE FUNCTION app.reject_audit_change();

ALTER TABLE app.model_invocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.model_invocations FOR SELECT USING (tenant_id = app.current_tenant_id());
CREATE POLICY rls_insert ON app.model_invocations FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());
CREATE TRIGGER model_invocations_append_only BEFORE UPDATE OR DELETE ON app.model_invocations FOR EACH ROW EXECUTE FUNCTION app.reject_audit_change();
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP TRIGGER IF EXISTS session_events_append_only ON app.session_events;
DROP TRIGGER IF EXISTS model_invocations_append_only ON app.model_invocations;
");
            migrationBuilder.DropTable(
                name: "candidate_claims",
                schema: "app");

            migrationBuilder.DropTable(
                name: "interview_items",
                schema: "app");

            migrationBuilder.DropTable(
                name: "model_invocations",
                schema: "app");

            migrationBuilder.DropTable(
                name: "session_events",
                schema: "app");

            migrationBuilder.DropTable(
                name: "assessment_sessions",
                schema: "app");
        }
    }
}
