-- OWNER_CONFIRMED 2026-12-10: harden view security_invoker and system catalog qualification.
-- Apply once to an existing DormFlow database initialized from an earlier snapshot.
BEGIN;
ALTER VIEW room_availability SET (security_invoker = true);
CREATE OR REPLACE FUNCTION require_business_lock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF pg_catalog.current_setting('transaction_isolation')<>'read committed' OR NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_locks WHERE locktype='advisory' AND pid=pg_catalog.pg_backend_pid()
       AND database=(SELECT oid FROM pg_catalog.pg_database WHERE datname=pg_catalog.current_database())
       AND classid=724006::oid AND objid=1::oid AND objsubid=2
       AND mode='ExclusiveLock' AND granted) THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_LOCK_REQUIRED';
    END IF;
    RETURN NULL;
END $$;
COMMIT;
