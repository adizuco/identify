<<<<<<< HEAD
# FaceID Attendance & SaaS Management System

Ushbu loyiha yuzni tanish (Face Recognition) va geolokatsiya asosida ishchilarning davomatini hisobga oluvchi ko'p foydalanuvchili (SaaS) tizimdir.

## 🚀 Asosiy funksiyalar

### 1. Telegram Bot (Ishchilar va Adminlar uchun)
*   **FaceID Davomat:** Ishchi rasm yuborganda `DeepFace` orqali uning yuzi bazadagi rasm bilan solishtiriladi.
*   **Geolokatsiya tekshiruvi:** Ishchi kompaniyaning asosiy ofisi yoki uning istalgan filiali (Office) radiusida (50m) bo'lsagina davomat hisobga olinadi.
*   **Multi-tenant:** Bir vaqtning o'zida ko'plab kompaniyalar va ularning filiallarini boshqarish imkoniyati.
*   **Admin Paneli:** Kompaniya adminlari bot orqali ishchi qo'shishi, ofislar ochishi va lokatsiyalarni yangilashi mumkin.

### 2. Professional Dashboard (Next.js + Tailwind CSS)
*   **Uch darajali ruxsat:** 
    *   **Super Admin:** Kompaniyalar yaratish, ularga admin tayinlash va barcha kompaniyalarni xaritada ko'rish.
    *   **Company Admin:** O'z xodimlarini boshqarish (CRUD), yangi filiallar ochish va rasm yuklash.
    *   **Worker:** O'z profilini tahrirlash va shaxsiy davomat tarixini ko'rish.
*   **Interaktiv Xarita:** Barcha kompaniyalar va ofislar `Leaflet` xaritasida pin (marker) bilan ko'rsatiladi.
*   **Storage Integratsiya:** Xodimlarning rasmlari Supabase Storage-da xavfsiz saqlanadi.

## 🛠 Texnologiyalar
*   **Backend:** Python 3.x, `python-telegram-bot`, `DeepFace`, `OpenCV`.
*   **Database:** Supabase (PostgreSQL) + Storage.
*   **Frontend:** Next.js 14, React 18, Tailwind CSS, Leaflet Map.

## ⚙️ O'rnatish va Ishga tushirish

### 1. Bazani sozlash (Supabase)
`setup.sql`, `migrate_to_multitenant.sql` va `add_offices_table.sql` fayllarini Supabase SQL Editor-da ketma-ket ishga tushiring.

### 2. Botni ishga tushirish
```bash
# Kutubxonalarni o'rnatish
pip install -r requirements.txt

# Botni yurgizish
python bot.py
```

### 3. Dashboardni ishga tushirish
```bash
cd frontend

# Kutubxonalarni o'rnatish
npm install --legacy-peer-deps

# Dasturni yurgizish
npm run dev
```
Saytni ko'rish: `http://localhost:3000`

## 📂 Loyiha tuzilishi
*   `bot.py` - Telegram botning asosiy logikasi.
*   `faceboy.py` - Yuzni tanish va davomatni markirovka qilish klassi.
*   `frontend/` - Next.js loyihasi (Dashboard).
*   `db_client.py` - Supabase bilan ulanish.
*   `faces/` - Mahalliy rasmlar kesh papkasi.

---
**Muallif:** GitHub Copilot orqali yaratildi. 2026.
=======
# faceid
>>>>>>> 71d0e03407d67c751e6af0a1afabadc879621a82
