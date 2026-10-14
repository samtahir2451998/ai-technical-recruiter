using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReviewAndBriefs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "candidate_appeals",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    message = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    response = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    answered_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    answered_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    raised_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_candidate_appeals", x => x.id);
                    table.UniqueConstraint("AK_candidate_appeals_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "decision_briefs",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    rubric_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    draft_json = table.Column<string>(type: "jsonb", nullable: false),
                    ai_suggestion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    ai_suggestion_reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ai_confidence = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    human_decision = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    human_reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    decided_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    drafted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_decision_briefs", x => x.id);
                    table.UniqueConstraint("AK_decision_briefs_tenant_id_id", x => new { x.tenant_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "reviewer_judgements",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    competency_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reviewer_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    outcome = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    score = table.Column<int>(type: "integer", nullable: true),
                    rationale = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    was_blind = table.Column<bool>(type: "boolean", nullable: false),
                    judged_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    tenant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reviewer_judgements", x => x.id);
                    table.UniqueConstraint("AK_reviewer_judgements_tenant_id_id", x => new { x.tenant_id, x.id });
                    table.ForeignKey(
                        name: "FK_reviewer_judgements_rubric_competencies_competency_id",
                        column: x => x.competency_id,
                        principalSchema: "app",
                        principalTable: "rubric_competencies",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_candidate_appeals_assessment_id_raised_at",
                schema: "app",
                table: "candidate_appeals",
                columns: new[] { "assessment_id", "raised_at" });

            migrationBuilder.CreateIndex(
                name: "IX_decision_briefs_assessment_id",
                schema: "app",
                table: "decision_briefs",
                column: "assessment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_reviewer_judgements_assessment_id_competency_id_reviewer_us~",
                schema: "app",
                table: "reviewer_judgements",
                columns: new[] { "assessment_id", "competency_id", "reviewer_user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_reviewer_judgements_competency_id",
                schema: "app",
                table: "reviewer_judgements",
                column: "competency_id");

            // P02-03 second lock: briefs, appeals and reviewer judgements are all about one candidate.
            migrationBuilder.Sql(@"
ALTER TABLE app.decision_briefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.decision_briefs USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.candidate_appeals ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.candidate_appeals USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
ALTER TABLE app.reviewer_judgements ENABLE ROW LEVEL SECURITY;
CREATE POLICY rls_all ON app.reviewer_judgements USING (tenant_id = app.current_tenant_id()) WITH CHECK (tenant_id = app.current_tenant_id());
");        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "candidate_appeals",
                schema: "app");

            migrationBuilder.DropTable(
                name: "decision_briefs",
                schema: "app");

            migrationBuilder.DropTable(
                name: "reviewer_judgements",
                schema: "app");
        }
    }
}
