-- Create Offices Table for Multi-office support
CREATE TABLE IF NOT EXISTS offices (
    id bigint generated always as identity primary key,
    company_id bigint REFERENCES companies(id) ON DELETE CASCADE,
    name text not null,
    lat double precision not null,
    lon double precision not null,
    created_at timestamptz default now()
);

-- Enable RLS
ALTER TABLE offices ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Offices are viewable by everyone" ON offices FOR SELECT USING (true);
CREATE POLICY "Company admins can manage their offices" ON offices 
    FOR ALL USING (
        auth.uid() IN (
            SELECT telegram_id FROM users WHERE company_id = offices.company_id AND role = 'company_admin'
        )
    );
