CREATE TABLE IF NOT EXISTS schedules (
    id bigint generated always as identity primary key,
    company_id bigint not null,
    user_id bigint not null,
    start_time time not null default '09:00',
    end_time time not null default '18:00',
    created_at timestamptz default now()
);

ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON schedules FOR ALL USING (true) WITH CHECK (true);
