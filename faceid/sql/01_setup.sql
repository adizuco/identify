-- Create table for company configuration
CREATE TABLE IF NOT EXISTS company_config (
    id bigint generated always as identity primary key,
    admin_id bigint,
    company_name text,
    lat double precision,
    lon double precision
);

-- Create table for daily attendance limits/checks
CREATE TABLE IF NOT EXISTS attendance_limits (
    id bigint generated always as identity primary key,
    date date,
    user_id bigint,
    name text,
    created_at timestamptz default now()
);

-- Enable Row Level Security (RLS) if needed, currently using anon key so we need policies if RLS is on.
-- Assuming RLS might be enabled by default.
ALTER TABLE company_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_limits ENABLE ROW LEVEL SECURITY;

-- Allow anon access for now (since we are using anon key in python)
CREATE POLICY "Enable all access for anon" ON company_config FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for anon" ON attendance_limits FOR ALL USING (true) WITH CHECK (true);

-- Storage bucket 'faces' should be created via dashboard or client if possible.
-- If you can run SQL to create buckets (requires pg_net or specific extensions usually not exposed in SQL editor directly but let's assume dashboard creation):
-- INSERT INTO storage.buckets (id, name, public) VALUES ('faces', 'faces', true);

-- Storage policies
-- CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING ( bucket_id = 'faces' );
-- CREATE POLICY "Public Insert" ON storage.objects FOR INSERT USING ( bucket_id = 'faces' );
-- CREATE POLICY "Public Delete" ON storage.objects FOR DELETE USING ( bucket_id = 'faces' );
