-- Mobile app features: device tokens (FCM), password reset OTP, app version config.

-- 1. User devices (FCM tokens for push notifications). One user can have multiple devices.
CREATE TABLE IF NOT EXISTS user_devices (
    id bigint generated always as identity primary key,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    fcm_token text not null,
    platform text check (platform in ('android', 'ios', 'web')),
    app_version text,
    last_seen timestamptz default now(),
    created_at timestamptz default now(),
    UNIQUE(fcm_token)
);

CREATE INDEX IF NOT EXISTS idx_user_devices_user ON user_devices(user_id);

ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON user_devices FOR ALL USING (true) WITH CHECK (true);

-- 2. Password reset codes (OTP delivered via Telegram bot)
CREATE TABLE IF NOT EXISTS password_resets (
    id bigint generated always as identity primary key,
    user_id bigint not null references users(id) ON DELETE CASCADE,
    code text not null,
    expires_at timestamptz not null,
    used_at timestamptz,
    attempts int default 0,
    created_at timestamptz default now()
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id, created_at DESC);

ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON password_resets FOR ALL USING (true) WITH CHECK (true);

-- 3. App config (minimum supported versions per platform)
CREATE TABLE IF NOT EXISTS app_config (
    id bigint generated always as identity primary key,
    platform text not null check (platform in ('android', 'ios')),
    min_version text not null,
    latest_version text not null,
    force_update boolean default false,
    update_url text,
    message text,
    updated_at timestamptz default now(),
    UNIQUE(platform)
);

ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable all access for anon" ON app_config FOR ALL USING (true) WITH CHECK (true);

-- Seed initial app versions
INSERT INTO app_config (platform, min_version, latest_version, force_update, update_url)
VALUES
  ('android', '1.0.0', '1.0.0', false, 'https://play.google.com/store/apps/details?id=uz.identify.hrd'),
  ('ios',     '1.0.0', '1.0.0', false, 'https://apps.apple.com/app/identify-hrd/id000000000')
ON CONFLICT (platform) DO NOTHING;

-- 4. Avatar URL (profile photo, distinct from face-recognition photo)
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text;

-- 5. Track if user has completed face enrollment for the mobile app
ALTER TABLE users ADD COLUMN IF NOT EXISTS face_enrolled boolean DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS face_enrolled_at timestamptz;
