-- Fix for "new row violates row-level security policy" error on storage upload

-- 1. Allow public read access to faces bucket
CREATE POLICY "Public Select"
ON storage.objects FOR SELECT
USING ( bucket_id = 'faces' );

-- 2. Allow public upload access to faces bucket
CREATE POLICY "Public Insert"
ON storage.objects FOR INSERT
WITH CHECK ( bucket_id = 'faces' );

-- 3. Allow public delete access to faces bucket
CREATE POLICY "Public Delete"
ON storage.objects FOR DELETE
USING ( bucket_id = 'faces' );

-- 4. Allow public update access to faces bucket
CREATE POLICY "Public Update"
ON storage.objects FOR UPDATE
USING ( bucket_id = 'faces' );

-- Create table for attendance entries (logs)
CREATE TABLE IF NOT EXISTS entries (
    id bigint generated always as identity primary key,
    name text,
    time text,
    created_at timestamptz default now()
);

ALTER TABLE entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON entries FOR ALL USING (true) WITH CHECK (true);
