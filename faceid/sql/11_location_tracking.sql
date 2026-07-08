-- Live worker location tracking (during work hours only)

-- 1. Worker location pings (history, 30-day retention)
CREATE TABLE IF NOT EXISTS worker_locations (
    id bigint generated always as identity primary key,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    latitude double precision not null,
    longitude double precision not null,
    accuracy double precision,
    battery_level int,
    is_within_office boolean default false,
    office_name text,
    distance_to_office double precision,
    created_at timestamptz default now()
);

CREATE INDEX IF NOT EXISTS idx_worker_locations_user_time
    ON worker_locations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_worker_locations_company_time
    ON worker_locations(company_id, created_at DESC);

ALTER TABLE worker_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON worker_locations
    FOR ALL USING (true) WITH CHECK (true);

-- 2. Cached last-known location on users (for fast map render)
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_lat double precision;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_lng double precision;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_location_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_on_shift boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_users_on_shift
    ON users(company_id, is_on_shift) WHERE is_on_shift = true;

-- 3. Auto-cleanup function: delete pings older than 30 days
CREATE OR REPLACE FUNCTION cleanup_old_worker_locations()
RETURNS void LANGUAGE sql AS $$
    DELETE FROM worker_locations
    WHERE created_at < now() - interval '30 days';
$$;
