"""P00-05 static check: every tenant-owned table in database/SCHEMA_PLAN.sql has a tenant_id column.

Global (platform-wide) tables must be listed in GLOBAL_TABLES with a reason. Exit code 0 = PASS, 1 = FAIL.
Usage: python -I scripts/check_schema_tenancy.py [path/to/SCHEMA_PLAN.sql]
"""
import pathlib
import re
import sys

GLOBAL_TABLES = {
    "tenants": "the tenant root itself",
    "app_users": "login identity; tenant access only via user_memberships",
    "email_codes": "one-time sign-in codes; exist before any session or tenant (ADR-0012)",
    "auth_events": "sign-in and access events that belong to no workspace; append-only (ADR-0012)",
    "competencies": "platform skill catalog",
    "rubric_versions": "platform rubric catalog (versioned, immutable)",
    "scenario_versions": "immutable version of a scenario; tenancy inherited from scenarios.tenant_id (NULL = platform)",
    "roles": "fixed role catalog",
    "role_permissions": "fixed permission catalog",
    "packages": "public price catalog",
    "package_entitlements": "public price catalog",
}

def main() -> int:
    path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "database/SCHEMA_PLAN.sql")
    sql = path.read_text(encoding="utf-8")
    tables = re.findall(r"CREATE TABLE app\.(\w+)\s*\((.*?)\);", sql, flags=re.S)
    if not tables:
        print("FAIL: no tables parsed")
        return 1
    failures = []
    for name, body in tables:
        has_tenant = re.search(r"\btenant_id\b", body) is not None
        if name in GLOBAL_TABLES:
            print(f"GLOBAL  {name:24} ({GLOBAL_TABLES[name]})")
        elif has_tenant:
            print(f"OK      {name}")
        else:
            failures.append(name)
            print(f"MISSING {name}: tenant-owned table without tenant_id")
    cand = dict(tables).get("candidates", "")
    if "UNIQUE (tenant_id, email)" not in cand:
        failures.append("candidates-unique")
        print("MISSING candidates: email must be unique per tenant, not globally")
    print(f"\n{len(tables)} tables, {len(GLOBAL_TABLES)} global, {len(failures)} failures")
    print("PASS" if not failures else "FAIL")
    return 0 if not failures else 1

if __name__ == "__main__":
    sys.exit(main())
