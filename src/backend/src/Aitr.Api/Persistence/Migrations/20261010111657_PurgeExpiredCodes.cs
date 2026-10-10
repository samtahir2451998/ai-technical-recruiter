using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aitr.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PurgeExpiredCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // DATA_CLASSIFICATION: one-time codes are deleted 30 days after expiry. Candidate codes sit behind tenant RLS and a
            // clean-up job has no tenant, so this narrow function (owned by the migration role) deletes only expired codes,
            // across all workspaces, and returns how many rows went. It reads and returns nothing else.
            migrationBuilder.Sql(@"
CREATE FUNCTION app.purge_expired_codes(p_expired_before timestamptz)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE n1 integer; n2 integer;
BEGIN
    DELETE FROM app.email_codes WHERE expires_at < p_expired_before;
    GET DIAGNOSTICS n1 = ROW_COUNT;
    DELETE FROM app.candidate_access_codes WHERE expires_at < p_expired_before;
    GET DIAGNOSTICS n2 = ROW_COUNT;
    RETURN n1 + n2;
END $$;
REVOKE ALL ON FUNCTION app.purge_expired_codes(timestamptz) FROM PUBLIC;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aitr_app') THEN
        GRANT EXECUTE ON FUNCTION app.purge_expired_codes(timestamptz) TO aitr_app;
    END IF;
END $$;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS app.purge_expired_codes(timestamptz);");
        }
    }
}
