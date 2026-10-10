using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CandidateAccessConsent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "candidates",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    email = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: false),
                    display_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_candidates", x => x.id);
                    table.UniqueConstraint("AK_candidates_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "candidate_invitations",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    candidate_id = table.Column<Guid>(type: "uuid", nullable: false),
                    role_title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    token_hash = table.Column<byte[]>(type: "bytea", maxLength: 32, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    invited_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    first_opened_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    session_stamp = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_candidate_invitations", x => x.id);
                    table.UniqueConstraint("AK_candidate_invitations_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_candidate_invitations_candidates_candidate_id",
                        column: x => x.candidate_id,
                        principalSchema: "app",
                        principalTable: "candidates",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "candidate_access_codes",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    invitation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    code_hash = table.Column<byte[]>(type: "bytea", maxLength: 32, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    attempts = table.Column<int>(type: "integer", nullable: false),
                    consumed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_candidate_access_codes", x => x.id);
                    table.UniqueConstraint("AK_candidate_access_codes_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_candidate_access_codes_candidate_invitations_invitation_id",
                        column: x => x.invitation_id,
                        principalSchema: "app",
                        principalTable: "candidate_invitations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "consent_records",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    candidate_id = table.Column<Guid>(type: "uuid", nullable: false),
                    invitation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    notice_key = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    notice_version = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    notice_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    choice = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    recorded_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_consent_records", x => x.id);
                    table.UniqueConstraint("AK_consent_records_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_consent_records_candidate_invitations_invitation_id",
                        column: x => x.invitation_id,
                        principalSchema: "app",
                        principalTable: "candidate_invitations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_consent_records_candidates_candidate_id",
                        column: x => x.candidate_id,
                        principalSchema: "app",
                        principalTable: "candidates",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_candidate_access_codes_invitation_id_created_at",
                schema: "app",
                table: "candidate_access_codes",
                columns: new[] { "invitation_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_candidate_invitations_candidate_id",
                schema: "app",
                table: "candidate_invitations",
                column: "candidate_id");

            migrationBuilder.CreateIndex(
                name: "IX_candidate_invitations_tenant_id_candidate_id",
                schema: "app",
                table: "candidate_invitations",
                columns: new[] { "tenant_id", "candidate_id" });

            migrationBuilder.CreateIndex(
                name: "IX_candidate_invitations_token_hash",
                schema: "app",
                table: "candidate_invitations",
                column: "token_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_candidates_tenant_id_email",
                schema: "app",
                table: "candidates",
                columns: new[] { "tenant_id", "email" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_consent_records_candidate_id",
                schema: "app",
                table: "consent_records",
                column: "candidate_id");

            migrationBuilder.CreateIndex(
                name: "IX_consent_records_invitation_id",
                schema: "app",
                table: "consent_records",
                column: "invitation_id");

            migrationBuilder.CreateIndex(
                name: "IX_consent_records_tenant_id_candidate_id_recorded_at",
                schema: "app",
                table: "consent_records",
                columns: new[] { "tenant_id", "candidate_id", "recorded_at" });

            // P02-03 second lock for the new tenant-owned tables: every read and write must match app.tenant_id.
            // The only pre-tenant read is the invitation-link lookup below.
            migrationBuilder.Sql(@"
ALTER TABLE app.candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.candidates USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.candidate_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.candidate_invitations USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.candidate_access_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.candidate_access_codes USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());

ALTER TABLE app.consent_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.consent_records FOR SELECT USING (tenant_id = app.current_tenant_id());
CREATE POLICY rls_insert ON app.consent_records FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());
-- P02-07 / D18: the consent record is the source of truth, so it is append-only like the audit trail.
CREATE TRIGGER consent_records_append_only BEFORE UPDATE OR DELETE ON app.consent_records FOR EACH ROW EXECUTE FUNCTION app.reject_audit_change();

-- P02-06: an invitation link carries no tenant, so the first lookup cannot use the tenant policy. This narrow function
-- (owned by the migration role, so it bypasses RLS) returns only the two ids for an exact token-hash match; the API
-- then sets the tenant and reads everything else under RLS. Fixed search_path prevents object hijacking.
CREATE FUNCTION app.resolve_candidate_invitation(p_token_hash bytea)
RETURNS TABLE (invitation_id uuid, tenant_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
    SELECT i.id, i.tenant_id FROM app.candidate_invitations i WHERE i.token_hash = p_token_hash
$$;
REVOKE ALL ON FUNCTION app.resolve_candidate_invitation(bytea) FROM PUBLIC;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aitr_app') THEN
        GRANT EXECUTE ON FUNCTION app.resolve_candidate_invitation(bytea) TO aitr_app;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP FUNCTION IF EXISTS app.resolve_candidate_invitation(bytea);
DROP TRIGGER IF EXISTS consent_records_append_only ON app.consent_records;
");

            migrationBuilder.DropTable(
                name: "candidate_access_codes",
                schema: "app");

            migrationBuilder.DropTable(
                name: "consent_records",
                schema: "app");

            migrationBuilder.DropTable(
                name: "candidate_invitations",
                schema: "app");

            migrationBuilder.DropTable(
                name: "candidates",
                schema: "app");
        }
    }
}
