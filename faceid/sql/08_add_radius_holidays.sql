-- Add radius column to companies for geofencing
ALTER TABLE companies ADD COLUMN IF NOT EXISTS radius integer DEFAULT 200;

-- Create holidays table
CREATE TABLE IF NOT EXISTS holidays (
  id bigint generated always as identity primary key,
  company_id bigint not null references companies(id),
  date date not null,
  name text not null,
  created_at timestamptz default now(),
  UNIQUE(company_id, date)
);

-- RLS for holidays
ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON holidays FOR ALL USING (true) WITH CHECK (true);
