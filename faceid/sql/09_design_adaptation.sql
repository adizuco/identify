-- HRD design adaptation: departments, positions, branches w/ radius,
-- many-to-many user↔branches, fines, salary fields, salary payments,
-- extra work requests, activity log.

-- 1. Departments (Bo'limlar)
CREATE TABLE IF NOT EXISTS departments (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    name text not null,
    created_at timestamptz default now()
);

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON departments FOR ALL USING (true) WITH CHECK (true);

-- 2. Positions (Lavozimlar)
CREATE TABLE IF NOT EXISTS positions (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    name text not null,
    created_at timestamptz default now()
);

ALTER TABLE positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON positions FOR ALL USING (true) WITH CHECK (true);

-- 3. Extend users with department/position/base_salary
ALTER TABLE users ADD COLUMN IF NOT EXISTS department_id bigint references departments(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS position_id bigint references positions(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS base_salary numeric(14,2) DEFAULT 0;

-- 4. Add radius to offices (branches)
ALTER TABLE offices ADD COLUMN IF NOT EXISTS radius integer DEFAULT 200;

-- 5. Many-to-many: user ↔ branches (offices)
CREATE TABLE IF NOT EXISTS user_branches (
    id bigint generated always as identity primary key,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    office_id bigint not null references offices(id) ON DELETE CASCADE,
    created_at timestamptz default now(),
    UNIQUE(user_id, office_id)
);

ALTER TABLE user_branches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON user_branches FOR ALL USING (true) WITH CHECK (true);

-- 6. Schedule templates + assign to users
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS is_template boolean DEFAULT false;

-- 7. Fines (Jarimalar) — fine templates
CREATE TABLE IF NOT EXISTS fines (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    name text not null,
    status text not null default 'active' check (status in ('active', 'inactive')),
    -- Fine type flags & amounts
    late_arrival boolean default false,
    late_arrival_amount numeric(14,2) default 0,
    no_show boolean default false,
    no_show_amount numeric(14,2) default 0,
    missing_day boolean default false,
    missing_day_amount numeric(14,2) default 0,
    early_leave boolean default false,
    early_leave_amount numeric(14,2) default 0,
    updated_at timestamptz default now(),
    created_at timestamptz default now()
);

ALTER TABLE fines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON fines FOR ALL USING (true) WITH CHECK (true);

-- 8. Individual fine charges applied to specific users
CREATE TABLE IF NOT EXISTS fine_charges (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    fine_id bigint references fines(id) ON DELETE SET NULL,
    fine_type text check (fine_type in ('late_arrival', 'no_show', 'missing_day', 'early_leave')),
    amount numeric(14,2) not null default 0,
    reason text,
    charged_date date default current_date,
    created_at timestamptz default now()
);

ALTER TABLE fine_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON fine_charges FOR ALL USING (true) WITH CHECK (true);

-- 9. Salary payments history
CREATE TABLE IF NOT EXISTS salary_payments (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    amount numeric(14,2) not null,
    month text,
    year integer,
    payment_date date default current_date,
    note text,
    created_at timestamptz default now()
);

ALTER TABLE salary_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON salary_payments FOR ALL USING (true) WITH CHECK (true);

-- 10. Salary bonuses (used in salary history calculation)
CREATE TABLE IF NOT EXISTS salary_bonuses (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    amount numeric(14,2) not null,
    reason text,
    bonus_date date default current_date,
    created_at timestamptz default now()
);

ALTER TABLE salary_bonuses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON salary_bonuses FOR ALL USING (true) WITH CHECK (true);

-- 11. Extra work requests (Qo'shimcha ish arizalari)
CREATE TABLE IF NOT EXISTS extra_work_requests (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    description text not null,
    request_date date default current_date,
    start_time time,
    end_time time,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz default now()
);

ALTER TABLE extra_work_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON extra_work_requests FOR ALL USING (true) WITH CHECK (true);

-- 12. Activity log (Xodimlarni kuzatish)
CREATE TABLE IF NOT EXISTS activity_log (
    id bigint generated always as identity primary key,
    company_id bigint not null references companies(id) ON DELETE CASCADE,
    user_id bigint references users(id) ON DELETE SET NULL,
    action text not null,
    details text,
    ip_address text,
    created_at timestamptz default now()
);

ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON activity_log FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_activity_log_company_date ON activity_log(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fine_charges_user ON fine_charges(user_id, charged_date DESC);
CREATE INDEX IF NOT EXISTS idx_salary_payments_user ON salary_payments(user_id, payment_date DESC);
