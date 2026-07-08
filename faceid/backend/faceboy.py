import cv2
import pandas as pd
import numpy as np
from datetime import datetime
from deepface import DeepFace
import os
import shutil
import logging
from pathlib import Path
from db_client import supabase


class FaceAttendanceSystem:
    def __init__(self):
        self.faces_dir = Path(os.environ.get("FACES_DIR", "./faces"))
        self.faces_dir.mkdir(exist_ok=True)
        self.min_confidence = 0.40
        self.last_detection = {}
        # Try to sync faces on startup
        self.sync_faces_from_supabase()

    def sync_faces_from_supabase(self):
        """Download missing faces from Supabase Storage"""
        try:
            files = supabase.storage.from_("faces").list()
            if isinstance(files, list): # Ensure list returned
                for file in files:
                    filename = file['name']
                    # Skip folders or empty names
                    if not filename or filename.endswith('/'):
                        continue
                        
                    local_path = self.faces_dir / filename
                    if not local_path.exists():
                        try:
                            res = supabase.storage.from_("faces").download(filename)
                            with open(local_path, 'wb+') as f:
                                f.write(res)
                            logging.info(f"Downloaded {filename} from Supabase")
                            
                            # Clear old representations since we added new file
                            for pkl in self.faces_dir.glob("representations_*.pkl"):
                                pkl.unlink()
                        except Exception as e:
                            logging.error(f"Error downloading {filename}: {str(e)}")
        except Exception as e:
            logging.error(f"Sync error (bucket 'faces' might not exist yet): {str(e)}")

    def add_known_face(self, name, image_path):
        """Add registered face to local directory"""
        try:
            # Just ensure the file is in the right place if it isn't already
            target_path = self.faces_dir / f"{name}.jpg"
            if Path(image_path) != target_path:
                import shutil
                shutil.copy(image_path, target_path)
            
            # Remove the pickle file to force DeepFace to refresh representations
            pkl_path = self.faces_dir / "representations_vgg_face.pkl"
            if pkl_path.exists():
                os.remove(pkl_path)
            # Check for other models too if needed
            for pkl in self.faces_dir.glob("representations_*.pkl"):
                pkl.unlink()

            # Upload to Supabase Storage
            try:
                with open(target_path, 'rb') as f:
                    supabase.storage.from_("faces").upload(f"{name}.jpg", f, {"upsert": "true"})
            except Exception as e:
                logging.error(f"Supabase upload error: {str(e)}")
            
            logging.info(f"{name} added to faces directory")
            return True
        except Exception as e:
            logging.error(f"Error adding face: {str(e)}")
            return False

    # ===== Attendance =====
    def mark_attendance(self, user_id, company_id=None, check_type='in'):
        current_time = datetime.now()
        time_iso = current_time.isoformat()

        # Unique key for caching (user_id + type)
        cache_key = f"{user_id}_{check_type}"

        # 1. Check local cache first
        # 1 daqiqa ichida bir xil turdagi (masalan, faqat "keldi") qayta yozmaslik (spamdan himoya)
        if cache_key in self.last_detection:
            last_time = self.last_detection[cache_key]
            if (current_time - last_time).total_seconds() < 60: 
                return last_time.strftime("%Y-%m-%d %H:%M:%S")

        try:
            # 2. Always insert new entry (Har safar kelganda yoziladi)
            data = {
                "user_id": user_id,
                "company_id": company_id,
                "time": time_iso,
                "type": check_type
            }
            supabase.table("entries").insert(data).execute()
            
            self.last_detection[cache_key] = current_time
            logging.info(f"Attendance marked ({check_type}): {user_id}")

            return current_time.strftime("%Y-%m-%d %H:%M:%S")

        except Exception as e:
            logging.error(f"Supabase error: {str(e)}")
            # Fallback
            return current_time.strftime("%Y-%m-%d %H:%M:%S")

    def get_last_attendance(self, user_id):
        """Get the last attendance time for a user from Supabase"""
        try:
            response = supabase.table("entries").select("time").eq("user_id", user_id).order("time", desc=True).limit(1).execute()
            if response.data:
                time_str = response.data[0]['time']
                # Convert ISO to readable
                dt = datetime.fromisoformat(time_str)
                return dt.strftime("%Y-%m-%d %H:%M:%S")
            return None
        except Exception as e:
            logging.error(f"Supabase read error: {str(e)}")
            return None

    # ===== Face Recognition for Bot =====
    def recognize_face_from_image(self, image_path, expected_user_id=None):
        try:
            # 1. Direct Verification (Fastest)
            if expected_user_id:
                target_path = self.faces_dir / f"{expected_user_id}.jpg"
                if target_path.exists():
                    # Compare only 2 images
                    result = DeepFace.verify(
                        img1_path=str(image_path),
                        img2_path=str(target_path),
                        model_name='Facenet512',
                        distance_metric='euclidean_l2',
                        enforce_detection=False,
                        silent=True
                    )
                    
                    if result['verified']:
                        distance = result['distance']
                        confidence = 1 - distance
                        return str(expected_user_id), confidence
                    else:
                        # Agar aniq shu odam bo'lmasa, demak u boshqa odam yoki tanilmadi
                        return None, (1 - result['distance'])

            # 2. Search All (Slower) - faqat expected_user_id bo'lmasa ishlaydi
            # Use DeepFace to find the face in the DB
            # enforce_detection=False allows it to run even if face not perfectly found, 
            # but we might want True to ensure there is a face.
            result = DeepFace.find(
                img_path=str(image_path),
                db_path=str(self.faces_dir),
                model_name='Facenet512',
                distance_metric='euclidean_l2',
                enforce_detection=False,
                silent=True
            )

            if len(result) > 0 and len(result[0]) > 0:
                best_match = result[0].iloc[0]
                # DeepFace returns distance. Lower is better. 
                # Facenet512 usually threshold is around 0.3-0.4 for L2.
                # Code used 1 - distance as confidence.
                distance = best_match['distance']
                confidence = 1 - distance # Approximate
                
                # Check identity
                identity_path = best_match['identity']
                # identity_path is absolute path usually.
                # Extract filename without extension
                filename = os.path.basename(identity_path)
                name = os.path.splitext(filename)[0]

                if confidence >= self.min_confidence:
                    return name, confidence
                else:
                    return None, confidence
            
            return None, 0

        except Exception as e:
            logging.error(f"Recognition error: {str(e)}")
            return None, 0

    def get_all_faces(self):
        """Get list of all registered names"""
        names = []
        for img in self.faces_dir.glob("*"):
            if img.suffix.lower() in (".jpg", ".jpeg", ".png"):
                names.append(img.stem)
        return names

    def delete_face(self, name):
        """Delete a registered face"""
        try:
            # Find the file
            target = None
            filename = None
            for img in self.faces_dir.glob(f"{name}.*"):
                target = img
                filename = img.name
                break
            
            if target:
                os.remove(target)
                
                # Clear representations to force rebuild
                for pkl in self.faces_dir.glob("representations_*.pkl"):
                    pkl.unlink()

                # Delete from Supabase
                try:
                    if filename:
                        supabase.storage.from_("faces").remove([filename])
                except Exception as e:
                    logging.error(f"Supabase delete error: {str(e)}")

                logging.info(f"Deleted face: {name}")
                return True
            return False
        except Exception as e:
            logging.error(f"Error deleting face: {str(e)}")
            return False

if __name__ == "__main__":
    system = FaceAttendanceSystem()
    print("Registered faces:", system.get_all_faces())
