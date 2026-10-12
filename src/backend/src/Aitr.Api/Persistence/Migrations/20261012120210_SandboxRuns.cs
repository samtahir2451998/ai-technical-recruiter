using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SandboxRuns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "sandbox_runs",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    scenario_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    scenario_version = table.Column<int>(type: "integer", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    files_json = table.Column<string>(type: "jsonb", nullable: false),
                    submission_sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    limits_json = table.Column<string>(type: "jsonb", nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    attempts = table.Column<int>(type: "integer", nullable: false),
                    lease_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    exit_reason = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: true),
                    result_payload = table.Column<string>(type: "text", nullable: true),
                    result_signature = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    result_key_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    isolation = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    output = table.Column<string>(type: "character varying(1048576)", maxLength: 1048576, nullable: true),
                    verified = table.Column<bool>(type: "boolean", nullable: false),
                    completed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_sandbox_runs", x => x.id);
                    table.UniqueConstraint("AK_sandbox_runs_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_sandbox_runs_status_created_at",
                schema: "app",
                table: "sandbox_runs",
                columns: new[] { "status", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_sandbox_runs_tenant_id_item_id_submission_sha256",
                schema: "app",
                table: "sandbox_runs",
                columns: new[] { "tenant_id", "item_id", "submission_sha256" },
                unique: true);

            // P02-03 second lock: every read and write must match app.tenant_id.
            // The worker endpoint has no workspace yet when it asks for work, so claiming goes through two narrow SECURITY DEFINER
            // functions (contract §2): claim returns only ids (the API then reads the row inside that workspace); reject only marks a
            // running run NOT ASSESSED. Runs whose lease expired too often become NOT ASSESSED (SandboxUnavailable), never failed.
            migrationBuilder.Sql(@"
ALTER TABLE app.sandbox_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.sandbox_runs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());

CREATE FUNCTION app.sandbox_claim(p_lease_seconds integer, p_max_attempts integer)
RETURNS TABLE (run_id uuid, run_tenant_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    UPDATE app.sandbox_runs
       SET status = 'NotAssessed', exit_reason = 'SandboxUnavailable', completed_at = now(), updated_at = now()
     WHERE status = 'Running' AND lease_until < now() AND attempts >= p_max_attempts;

    RETURN QUERY
    UPDATE app.sandbox_runs r
       SET status = 'Running', attempts = r.attempts + 1, lease_until = now() + make_interval(secs => p_lease_seconds), updated_at = now()
     WHERE r.id = (SELECT s.id FROM app.sandbox_runs s
                    WHERE s.status = 'Queued' OR (s.status = 'Running' AND s.lease_until < now())
                    ORDER BY s.created_at
                    FOR UPDATE SKIP LOCKED
                    LIMIT 1)
    RETURNING r.id, r.tenant_id;
END $$;

CREATE FUNCTION app.sandbox_reject_result(p_run_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    UPDATE app.sandbox_runs
       SET status = 'NotAssessed', exit_reason = 'ResultTampered', verified = false, completed_at = now(), updated_at = now()
     WHERE id = p_run_id AND status = 'Running';
    RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION app.sandbox_claim(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.sandbox_reject_result(uuid) FROM PUBLIC;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aitr_app') THEN
        GRANT EXECUTE ON FUNCTION app.sandbox_claim(integer, integer) TO aitr_app;
        GRANT EXECUTE ON FUNCTION app.sandbox_reject_result(uuid) TO aitr_app;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS app.sandbox_claim(integer, integer);
DROP FUNCTION IF EXISTS app.sandbox_reject_result(uuid);
");
            migrationBuilder.DropTable(
                name: "sandbox_runs",
                schema: "app");
        }
    }
}
