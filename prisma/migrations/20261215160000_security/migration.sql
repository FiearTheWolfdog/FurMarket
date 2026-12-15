-- Integrity and security rules that Prisma cannot express.
-- Rows are created through Prisma, which generates UUIDv7 ids in the application, so raw SQL
-- inserts must supply ids themselves.

-- Staff role values, normalized email, and length caps (mirrored by the Zod schemas).
ALTER TABLE "users" ADD CONSTRAINT "users_role_chk" CHECK ("role" IN ('user', 'moderator', 'admin'));
ALTER TABLE "users" ADD CONSTRAINT "users_email_lower_chk" CHECK ("email" = lower("email"));
ALTER TABLE "users" ADD CONSTRAINT "users_name_len_chk" CHECK (char_length("name") BETWEEN 1 AND 80);

ALTER TABLE "profiles" ADD CONSTRAINT "profiles_username_format_chk" CHECK ("username" ~ '^[A-Za-z0-9_]{3,24}$');
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_username_lower_chk" CHECK ("username_lower" = lower("username"));
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_display_name_len_chk" CHECK (char_length("display_name") BETWEEN 1 AND 80);
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_bio_len_chk" CHECK (char_length("bio") <= 1000);
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_website_https_chk" CHECK ("website_url" IS NULL OR "website_url" ~ '^https://');

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_action_len_chk" CHECK (char_length("action") BETWEEN 1 AND 100);

-- Rate-limit counters are disposable, so skip write-ahead logging.
ALTER TABLE "rate_limit_buckets" SET UNLOGGED;
ALTER TABLE "rate_limit_buckets" ADD CONSTRAINT "rate_limit_buckets_count_chk" CHECK ("count" >= 0);

-- The audit log is append-only for the application role.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'furmarket_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "audit_logs" FROM furmarket_app;
  END IF;
END
$$;

-- Hosted platforms such as Supabase expose tables in the public schema through a Data API that
-- connects as the anon and authenticated roles. This shields every table: row-level security is
-- enabled with no policies (deny-all for those roles) and their grants are revoked wherever the
-- roles exist. The application role has BYPASSRLS, and authorization happens in the application.
-- Every migration that creates tables must end with: SELECT furmarket_secure_public_tables();
CREATE OR REPLACE FUNCTION furmarket_secure_public_tables() RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  t record;
  api_role text;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', t.relname, api_role);
      END IF;
    END LOOP;
  END LOOP;
END
$$;

REVOKE ALL ON FUNCTION furmarket_secure_public_tables() FROM PUBLIC;

SELECT furmarket_secure_public_tables();
