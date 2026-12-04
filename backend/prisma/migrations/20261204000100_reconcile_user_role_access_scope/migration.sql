-- AccessProfile.type is the source of truth for STAFF/COMPANY panel scope.
-- Remove stale role assignments left by earlier account-type/company moves.
-- Users without an AccessProfile (for example B2C customers) are intentionally
-- untouched so CUSTOMER-scoped roles remain available to non-panel accounts.
DELETE FROM "UserRole" AS ur
USING "Role" AS r, "AccessProfile" AS ap
WHERE ur."roleId" = r."id"
  AND ur."userId" = ap."userId"
  AND r."scope"::text <> ap."type"::text;
