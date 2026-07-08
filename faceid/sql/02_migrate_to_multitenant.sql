-- Create Users Table
CREATE TABLE IF NOT EXISTS users (
    id bigint generated always as identity primary key,
    telegram_id bigint unique,
    phone_number text unique,
    full_name text,
    role text check (role in ('super_admin', 'company_admin', 'worker')),
    company_id bigint,
    photo_url text,
    password text default '12345', -- Web login password
    created_at timestamptz default now()
);

-- Create Companies Table
CREATE TABLE IF NOT EXISTS companies (
    id bigint generated always as identity primary key,
    name text not null,
    lat double precision,
    lon double precision,
    created_at timestamptz default now()
);

-- Add foreign key constraint to users
ALTER TABLE users ADD CONSTRAINT fk_company FOREIGN KEY (company_id) REFERENCES companies(id);

-- Alter entries table to reference users and companies
ALTER TABLE entries ADD COLUMN IF NOT EXISTS user_id bigint references users(id);
ALTER TABLE entries ADD COLUMN IF NOT EXISTS company_id bigint references companies(id);

-- RLS Policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all access for anon" ON users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for anon" ON companies FOR ALL USING (true) WITH CHECK (true);
