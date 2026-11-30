DO $$ BEGIN
  CREATE TYPE public.email_provider AS ENUM ('gmail', 'outlook', 'hotmail', 'imap');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.email_account_status AS ENUM ('pending', 'connected', 'error');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.email_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider public.email_provider NOT NULL,
  email text NOT NULL,
  display_name text,
  imap_host text,
  imap_port integer DEFAULT 993,
  smtp_host text,
  smtp_port integer DEFAULT 465,
  status public.email_account_status NOT NULL DEFAULT 'pending',
  last_sync_at timestamptz,
  last_error text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_account_secrets (
  account_id uuid PRIMARY KEY REFERENCES public.email_accounts(id) ON DELETE CASCADE,
  app_password text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.email_accounts(id) ON DELETE CASCADE,
  uid text NOT NULL,
  message_id text,
  from_name text,
  from_address text,
  subject text,
  preview text,
  received_at timestamptz,
  is_read boolean NOT NULL DEFAULT false,
  ai_category text,
  ai_summary text,
  ai_suggested_reply text,
  ai_contact_name text,
  ai_contact_phone text,
  ai_vehicle_interest text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, uid)
);

CREATE INDEX IF NOT EXISTS email_messages_account_received_idx
  ON public.email_messages (account_id, received_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_accounts TO authenticated;
GRANT ALL ON public.email_accounts TO service_role;
GRANT ALL ON public.email_account_secrets TO service_role;
GRANT SELECT, UPDATE ON public.email_messages TO authenticated;
GRANT ALL ON public.email_messages TO service_role;

ALTER TABLE public.email_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_account_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "informatica manage email accounts" ON public.email_accounts;
CREATE POLICY "informatica manage email accounts" ON public.email_accounts
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'informatica'))
  WITH CHECK (public.has_role(auth.uid(), 'informatica'));

DROP POLICY IF EXISTS "read email messages" ON public.email_messages;
CREATE POLICY "read email messages" ON public.email_messages
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'informatica'));

DROP POLICY IF EXISTS "informatica edit email messages" ON public.email_messages;
CREATE POLICY "informatica edit email messages" ON public.email_messages
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'informatica'))
  WITH CHECK (public.has_role(auth.uid(), 'informatica'));

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.email_messages;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;