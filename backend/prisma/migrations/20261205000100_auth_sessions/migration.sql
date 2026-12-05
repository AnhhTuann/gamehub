BEGIN;

CREATE TABLE "AuthSession" (
    "digest" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("digest"),
    CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "AuthSession_userId_revokedAt_idx" ON "AuthSession"("userId", "revokedAt");
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

CREATE FUNCTION gamehub_revoke_sessions_on_account_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE "AuthSession" SET "revokedAt" = CURRENT_TIMESTAMP
      WHERE "userId" = NEW.id AND "revokedAt" IS NULL;
    RETURN NEW;
END;
$$;

CREATE TRIGGER gamehub_account_session_revocation
AFTER UPDATE OF "role", "isActive" ON "User"
FOR EACH ROW
WHEN (OLD."role" IS DISTINCT FROM NEW."role" OR OLD."isActive" IS DISTINCT FROM NEW."isActive")
EXECUTE FUNCTION gamehub_revoke_sessions_on_account_change();

COMMIT;
