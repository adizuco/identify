-- Add 'type' column to entries if it doesn't exist
ALTER TABLE entries ADD COLUMN IF NOT EXISTS type text DEFAULT 'in';
