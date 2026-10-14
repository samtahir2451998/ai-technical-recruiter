using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EvidenceAndScoring : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "evidence_items",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: true),
                    kind = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    source_table = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    source_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    label = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    indexed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_evidence_items", x => x.id);
                    table.UniqueConstraint("AK_evidence_items_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "rubric_versions",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    rubric_id = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    number = table.Column<int>(type: "integer", nullable: false),
                    title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    locked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rubric_versions", x => x.id);
                    table.UniqueConstraint("AK_rubric_versions_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "deterministic_results",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    scenario_key = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    tests_passed = table.Column<int>(type: "integer", nullable: false),
                    tests_run = table.Column<int>(type: "integer", nullable: false),
                    run_id = table.Column<Guid>(type: "uuid", nullable: false),
                    evidence_item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    computed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_deterministic_results", x => x.id);
                    table.UniqueConstraint("AK_deterministic_results_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_deterministic_results_evidence_items_evidence_item_id",
                        column: x => x.evidence_item_id,
                        principalSchema: "app",
                        principalTable: "evidence_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "rubric_competencies",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    rubric_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    anchors_json = table.Column<string>(type: "jsonb", nullable: false),
                    allowed_evidence_kinds = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    ordinal = table.Column<int>(type: "integer", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rubric_competencies", x => x.id);
                    table.UniqueConstraint("AK_rubric_competencies_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_rubric_competencies_rubric_versions_rubric_version_id",
                        column: x => x.rubric_version_id,
                        principalSchema: "app",
                        principalTable: "rubric_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "competency_scores",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    competency_id = table.Column<Guid>(type: "uuid", nullable: false),
                    rubric_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    outcome = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    score = table.Column<int>(type: "integer", nullable: true),
                    uncertainty = table.Column<int>(type: "integer", nullable: false),
                    proposed_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    source = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    rationale = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_competency_scores", x => x.id);
                    table.UniqueConstraint("AK_competency_scores_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_competency_scores_rubric_competencies_competency_id",
                        column: x => x.competency_id,
                        principalSchema: "app",
                        principalTable: "rubric_competencies",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "score_citations",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    competency_score_id = table.Column<Guid>(type: "uuid", nullable: false),
                    evidence_item_id = table.Column<Guid>(type: "uuid", nullable: false),
                    locator = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_score_citations", x => x.id);
                    table.UniqueConstraint("AK_score_citations_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_score_citations_competency_scores_competency_score_id",
                        column: x => x.competency_score_id,
                        principalSchema: "app",
                        principalTable: "competency_scores",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_score_citations_evidence_items_evidence_item_id",
                        column: x => x.evidence_item_id,
                        principalSchema: "app",
                        principalTable: "evidence_items",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_competency_scores_assessment_id_competency_id",
                schema: "app",
                table: "competency_scores",
                columns: new[] { "assessment_id", "competency_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_competency_scores_competency_id",
                schema: "app",
                table: "competency_scores",
                column: "competency_id");

            migrationBuilder.CreateIndex(
                name: "IX_deterministic_results_assessment_id_item_id",
                schema: "app",
                table: "deterministic_results",
                columns: new[] { "assessment_id", "item_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_deterministic_results_evidence_item_id",
                schema: "app",
                table: "deterministic_results",
                column: "evidence_item_id");

            migrationBuilder.CreateIndex(
                name: "IX_evidence_items_assessment_id_kind",
                schema: "app",
                table: "evidence_items",
                columns: new[] { "assessment_id", "kind" });

            migrationBuilder.CreateIndex(
                name: "IX_evidence_items_assessment_id_source_table_source_id",
                schema: "app",
                table: "evidence_items",
                columns: new[] { "assessment_id", "source_table", "source_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_rubric_competencies_rubric_version_id_code",
                schema: "app",
                table: "rubric_competencies",
                columns: new[] { "rubric_version_id", "code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_rubric_versions_tenant_id_rubric_id_number",
                schema: "app",
                table: "rubric_versions",
                columns: new[] { "tenant_id", "rubric_id", "number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_score_citations_competency_score_id_evidence_item_id",
                schema: "app",
                table: "score_citations",
                columns: new[] { "competency_score_id", "evidence_item_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_score_citations_evidence_item_id",
                schema: "app",
                table: "score_citations",
                column: "evidence_item_id");

            // P02-03 second lock: evidence and scores describe a candidate, so every read and write must match app.tenant_id.
            migrationBuilder.Sql(@"
ALTER TABLE app.evidence_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.evidence_items USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.rubric_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.rubric_versions USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.rubric_competencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.rubric_competencies USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.deterministic_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.deterministic_results USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.competency_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.competency_scores USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.score_citations ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.score_citations USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());

-- P07-01: evidence is a record of what happened. Rows may be added and removed with their assessment under
-- retention, but never rewritten - a report that cites evidence must be able to trust it has not changed.
CREATE FUNCTION app.reject_evidence_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'evidence items are append-only'; END $$;
CREATE TRIGGER evidence_items_append_only BEFORE UPDATE ON app.evidence_items FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_change();

-- P07-02: a rubric version that has scored somebody is frozen, so past results stay comparable.
CREATE FUNCTION app.reject_locked_rubric_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN IF OLD.locked_at IS NOT NULL THEN RAISE EXCEPTION 'this rubric version is locked'; END IF; RETURN NEW; END $$;
CREATE TRIGGER rubric_versions_locked BEFORE UPDATE ON app.rubric_versions FOR EACH ROW EXECUTE FUNCTION app.reject_locked_rubric_change();
");        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
DROP TRIGGER IF EXISTS evidence_items_append_only ON app.evidence_items;
DROP TRIGGER IF EXISTS rubric_versions_locked ON app.rubric_versions;
DROP FUNCTION IF EXISTS app.reject_evidence_change();
DROP FUNCTION IF EXISTS app.reject_locked_rubric_change();
");

            migrationBuilder.DropTable(
                name: "deterministic_results",
                schema: "app");

            migrationBuilder.DropTable(
                name: "score_citations",
                schema: "app");

            migrationBuilder.DropTable(
                name: "competency_scores",
                schema: "app");

            migrationBuilder.DropTable(
                name: "evidence_items",
                schema: "app");

            migrationBuilder.DropTable(
                name: "rubric_competencies",
                schema: "app");

            migrationBuilder.DropTable(
                name: "rubric_versions",
                schema: "app");
        }
    }
}
