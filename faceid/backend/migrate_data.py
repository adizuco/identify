import json
import os
from pathlib import Path
from faceboy import supabase

def migrate_company_config():
    if os.path.exists("../../Downloads/Telegram Desktop/company_config.json"):
        with open("../../Downloads/Telegram Desktop/company_config.json", "r") as f:
            data = json.load(f)
            # Add existing data
            print("Migrating company_config...")
            try:
                # check if exists
                res = supabase.table("company_config").select("*").limit(1).execute()
                if not res.data:
                    supabase.table("company_config").insert(data).execute()
                    print("Company config migrated.")
                else:
                    print("Company config already exists.")
            except Exception as e:
                print(f"Error migrating company_config: {e}")

def migrate_attendance_limits():
    if os.path.exists("../../Downloads/Telegram Desktop/attendance_limit.json"):
        with open("../../Downloads/Telegram Desktop/attendance_limit.json", "r") as f:
            data = json.load(f)
            print("Migrating attendance_limits...")
            rows = []
            for date_str, users in data.items():
                for user_id, name in users.items():
                    rows.append({
                        "date": date_str,
                        "user_id": int(user_id),
                        "name": name
                    })
            if rows:
                try:
                    supabase.table("attendance_limits").insert(rows).execute()
                    print(f"Migrated {len(rows)} attendance limits.")
                except Exception as e:
                    print(f"Error migrating attendance_limits: {e}")

def migrate_faces():
    faces_dir = Path("faces")
    if faces_dir.exists():
        print("Migrating faces...")
        for img_path in faces_dir.glob("*"):
            if img_path.suffix.lower() in ['.jpg', '.jpeg', '.png']:
                try:
                    with open(img_path, "rb") as f:
                        supabase.storage.from_("faces").upload(img_path.name, f, {"upsert": "true"})
                    print(f"Uploaded {img_path.name}")
                except Exception as e:
                    print(f"Error uploading {img_path.name}: {e}")

if __name__ == "__main__":
    migrate_company_config()
    migrate_attendance_limits()
    migrate_faces()
    print("Migration complete.")
