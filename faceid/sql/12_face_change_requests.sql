-- 12. Face change request support
-- Yuzni almashtirish arizalari uchun: ariza turi + eski/yangi rasm URL'lari.
-- Admin arizani ko'rib chiqishda joriy (before) va so'ralgan (new) rasmni solishtira oladi.

ALTER TABLE extra_work_requests
    ADD COLUMN IF NOT EXISTS request_type   text NOT NULL DEFAULT 'extra_work',
    ADD COLUMN IF NOT EXISTS before_face_url text,
    ADD COLUMN IF NOT EXISTS new_face_url    text;

-- request_type: 'extra_work' (qo'shimcha ish) | 'face_change' (yuzni almashtirish) | 'account_deletion'
ALTER TABLE extra_work_requests DROP CONSTRAINT IF EXISTS extra_work_requests_request_type_check;
ALTER TABLE extra_work_requests
    ADD CONSTRAINT extra_work_requests_request_type_check
    CHECK (request_type IN ('extra_work', 'face_change', 'account_deletion'));
