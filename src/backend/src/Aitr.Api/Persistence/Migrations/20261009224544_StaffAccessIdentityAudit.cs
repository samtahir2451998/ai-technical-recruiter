using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class StaffAccessIdentityAudit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "can_review_scores",
                schema: "app",
                table: "user_memberships",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "email_domain",
                schema: "app",
                table: "tenants",
                type: "character varying(253)",
                maxLength: 253,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "seat_limit",
                schema: "app",
                table: "tenants",
                type: "integer",
                nullable: false,
                defaultValue: 5);

            migrationBuilder.AddColumn<string>(
                name: "status",
                schema: "app",
                table: "tenants",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "Active");

            migrationBuilder.AddColumn<int>(
                name: "access_failed_count",
                schema: "app",
                table: "app_users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "display_name",
                schema: "app",
                table: "app_users",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "email_confirmed",
                schema: "app",
                table: "app_users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "last_sign_in_at",
                schema: "app",
                table: "app_users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "lockout_end",
                schema: "app",
                table: "app_users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "security_stamp",
                schema: "app",
                table: "app_users",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "status",
                schema: "app",
                table: "app_users",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "Active");

            migrationBuilder.CreateTable(
                name: "audit_events",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    action = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    outcome = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    target_type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    target_id = table.Column<Guid>(type: "uuid", nullable: true),
                    detail = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    correlation_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_audit_events", x => x.id);
                    table.UniqueConstraint("AK_audit_events_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "auth_events",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    email_hash = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    action = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    outcome = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    detail = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    correlation_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_auth_events", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "email_codes",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    purpose = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    code_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    attempts = table.Column<int>(type: "integer", nullable: false),
                    consumed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_email_codes", x => x.id);
                    table.ForeignKey(
                        name: "FK_email_codes_app_users_user_id",
                        column: x => x.user_id,
                        principalSchema: "app",
                        principalTable: "app_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "join_requests",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    decided_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_join_requests", x => x.id);
                    table.UniqueConstraint("AK_join_requests_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_join_requests_app_users_user_id",
                        column: x => x.user_id,
                        principalSchema: "app",
                        principalTable: "app_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_join_requests_tenants_tenant_id",
                        column: x => x.tenant_id,
                        principalSchema: "app",
                        principalTable: "tenants",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_tenants_email_domain",
                schema: "app",
                table: "tenants",
                column: "email_domain",
                unique: true,
                filter: "email_domain IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_audit_events_tenant_id_occurred_at",
                schema: "app",
                table: "audit_events",
                columns: new[] { "tenant_id", "occurred_at" });

            migrationBuilder.CreateIndex(
                name: "IX_auth_events_user_id_occurred_at",
                schema: "app",
                table: "auth_events",
                columns: new[] { "user_id", "occurred_at" });

            migrationBuilder.CreateIndex(
                name: "IX_email_codes_user_id_purpose_created_at",
                schema: "app",
                table: "email_codes",
                columns: new[] { "user_id", "purpose", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_join_requests_tenant_id_user_id",
                schema: "app",
                table: "join_requests",
                columns: new[] { "tenant_id", "user_id" },
                unique: true,
                filter: "status = 'Pending'");

            migrationBuilder.CreateIndex(
                name: "IX_join_requests_user_id",
                schema: "app",
                table: "join_requests",
                column: "user_id");

            // Existing users get a real security stamp (the column default is empty).
            migrationBuilder.Sql("UPDATE app.app_users SET security_stamp = replace(gen_random_uuid()::text, '-', '') WHERE security_stamp = '';");

            // audit_events.tenant_id deliberately has no foreign key: audit history must outlive any later tenant clean-up,
            // and the Audit module cannot order its inserts after a workspace row it does not know about (ADR-0001 boundaries).

            // P02-03 second lock: PostgreSQL row-level security on tenant-owned tables. The API sets app.tenant_id / app.user_id
            // per connection (TenantSessionInterceptor). Reading your own membership or join request is allowed without a tenant
            // (to list your workspaces); every write must match the current tenant. Superusers and the table owner bypass RLS,
            // so the runtime role (aitr_app) must never be either.
            migrationBuilder.Sql(@"
CREATE FUNCTION app.current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;
CREATE FUNCTION app.current_user_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

ALTER TABLE app.user_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.user_memberships FOR SELECT USING (tenant_id = app.current_tenant_id() OR user_id = app.current_user_id());
CREATE POLICY rls_insert ON app.user_memberships FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());
CREATE POLICY rls_update ON app.user_memberships FOR UPDATE USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE POLICY rls_delete ON app.user_memberships FOR DELETE USING (tenant_id = app.current_tenant_id());

ALTER TABLE app.join_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.join_requests FOR SELECT USING (tenant_id = app.current_tenant_id() OR user_id = app.current_user_id());
CREATE POLICY rls_insert ON app.join_requests FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());
CREATE POLICY rls_update ON app.join_requests FOR UPDATE USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
CREATE POLICY rls_delete ON app.join_requests FOR DELETE USING (tenant_id = app.current_tenant_id());

ALTER TABLE app.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_read ON app.audit_events FOR SELECT USING (tenant_id = app.current_tenant_id());
CREATE POLICY rls_insert ON app.audit_events FOR INSERT WITH CHECK (tenant_id = app.current_tenant_id());

-- P02-08: audit tables are append-only for everyone, including the application.
CREATE FUNCTION app.reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit records are append-only'; END $$;
CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON app.audit_events FOR EACH ROW EXECUTE FUNCTION app.reject_audit_change();
CREATE TRIGGER auth_events_append_only BEFORE UPDATE OR DELETE ON app.auth_events FOR EACH ROW EXECUTE FUNCTION app.reject_audit_change();
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP POLICY IF EXISTS rls_read ON app.user_memberships; DROP POLICY IF EXISTS rls_insert ON app.user_memberships;
DROP POLICY IF EXISTS rls_update ON app.user_memberships; DROP POLICY IF EXISTS rls_delete ON app.user_memberships;
ALTER TABLE app.user_memberships DISABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_read ON app.join_requests; DROP POLICY IF EXISTS rls_insert ON app.join_requests;
DROP POLICY IF EXISTS rls_update ON app.join_requests; DROP POLICY IF EXISTS rls_delete ON app.join_requests;
DROP POLICY IF EXISTS rls_read ON app.audit_events; DROP POLICY IF EXISTS rls_insert ON app.audit_events;
DROP TRIGGER IF EXISTS audit_events_append_only ON app.audit_events;
DROP TRIGGER IF EXISTS auth_events_append_only ON app.auth_events;
DROP FUNCTION IF EXISTS app.reject_audit_change();
DROP FUNCTION IF EXISTS app.current_tenant_id();
DROP FUNCTION IF EXISTS app.current_user_id();
");

            migrationBuilder.DropTable(
                name: "audit_events",
                schema: "app");

            migrationBuilder.DropTable(
                name: "auth_events",
                schema: "app");

            migrationBuilder.DropTable(
                name: "email_codes",
                schema: "app");

            migrationBuilder.DropTable(
                name: "join_requests",
                schema: "app");

            migrationBuilder.DropIndex(
                name: "IX_tenants_email_domain",
                schema: "app",
                table: "tenants");

            migrationBuilder.DropColumn(
                name: "can_review_scores",
                schema: "app",
                table: "user_memberships");

            migrationBuilder.DropColumn(
                name: "email_domain",
                schema: "app",
                table: "tenants");

            migrationBuilder.DropColumn(
                name: "seat_limit",
                schema: "app",
                table: "tenants");

            migrationBuilder.DropColumn(
                name: "status",
                schema: "app",
                table: "tenants");

            migrationBuilder.DropColumn(
                name: "access_failed_count",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "display_name",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "email_confirmed",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "last_sign_in_at",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "lockout_end",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "security_stamp",
                schema: "app",
                table: "app_users");

            migrationBuilder.DropColumn(
                name: "status",
                schema: "app",
                table: "app_users");
        }
    }
}
