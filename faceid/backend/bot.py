import os
import json
import logging
import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from dotenv import load_dotenv

from telegram import (
    Update, ReplyKeyboardMarkup, ReplyKeyboardRemove, KeyboardButton,
    InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo, MenuButtonWebApp,
)
from telegram.ext import (
    Application, CommandHandler, MessageHandler, filters,
    ContextTypes, ConversationHandler
)

from faceboy import FaceAttendanceSystem
from db_client import supabase
from utils import (
    calculate_distance, get_user_by_telegram_id, get_user_by_phone,
    update_user_telegram_id, get_company, get_companies, get_company_offices,
    get_company_workers, create_company_db, create_user_db, create_office_db,
    delete_office_db, delete_user_db,
)

load_dotenv()

# --- CONFIGURATION ---
TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
OWNER_ID = int(os.getenv("OWNER_ID", "5471121432"))
MAX_DISTANCE_METERS = 50
MINI_APP_URL = os.getenv("MINI_APP_URL", "https://www.identify.uz/mini-app")

# Initialize System
system = FaceAttendanceSystem()

# Logging
logging.basicConfig(
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    level=logging.INFO
)
logger = logging.getLogger(__name__)

executor = ThreadPoolExecutor(max_workers=2)

# --- STATES ---
(
    GET_CONTACT,
    SUPER_ADMIN_MENU,
    CREATE_COMPANY_NAME,
    CREATE_COMPANY_LOCATION,
    CREATE_COMPANY_ADMIN_PHONE,
    ADD_ADMIN_PHONE,
    ADD_ADMIN_COMPANY_SELECT,
    COMPANY_ADMIN_MENU,
    ADD_WORKER_PHONE,
    ADD_WORKER_NAME,
    ADD_WORKER_PHOTO,
    REMOVE_WORKER,
    UPDATE_LOCATION,
    WORKER_WAIT_LOCATION,
    MY_COMPANY_MENU,
    OFFICES_MENU,
    ADD_OFFICE_NAME,
    ADD_OFFICE_LOCATION,
    UPDATE_COMPANY_LOCATION,
    REMOVE_OFFICE
) = range(20)

# --- DB HELPERS imported from utils.py ---

# --- START & AUTH FLOW ---

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user_id = update.effective_user.id
    user = get_user_by_telegram_id(user_id)
    
    if user:
        context.user_data['db_user'] = user
        if user['role'] == 'super_admin':
            return await show_super_admin_menu(update, context)
        elif user['role'] == 'company_admin':
            return await show_company_admin_menu(update, context)
        else:
            # Worker uchun Mini App tugmasini ko'rsatish
            keyboard = InlineKeyboardMarkup([[
                InlineKeyboardButton(
                    text="📸 Davomatni boshlash",
                    web_app=WebAppInfo(url=MINI_APP_URL)
                )
            ]])
            await update.message.reply_text(
                f"Assalomu alaykum, {user.get('full_name', 'ishchi')}! Davomad uchun pastdagi tugmani bosing.",
                reply_markup=keyboard
            )
            return ConversationHandler.END # Worker handles via Mini App
    else:
        # Check if OWNER bootstrapping
        if user_id == OWNER_ID:
             msg = "Salom Xo'jayin! Iltimos, telefon raqamingizni yuboring (ro'yxatdan o'tish uchun)."
        else:
             msg = "Assalomu alaykum! Tizimdan foydalanish uchun telefon raqamingizni yuboring.\nPastdagi tugmani bosing 👇"
             
        kb = [[KeyboardButton("📞 Telefon raqamni yuborish", request_contact=True)]]
        await update.message.reply_text(msg, reply_markup=ReplyKeyboardMarkup(kb, one_time_keyboard=True, resize_keyboard=True))
        return GET_CONTACT

async def handle_contact(update: Update, context: ContextTypes.DEFAULT_TYPE):
    contact = update.message.contact
    if not contact:
        await update.message.reply_text("Iltimos, kontaktni yuboring.")
        return GET_CONTACT

    phone = contact.phone_number
    tg_id = update.effective_user.id

    if tg_id == OWNER_ID:
        user = get_user_by_phone(phone)
        if not user:
            # Create super admin
            user = create_user_db(phone, 'super_admin', full_name="Super Admin")
            if user:
                update_user_telegram_id(user['id'], tg_id)
            await update.message.reply_text("Super Admin sifatida ro'yxatdan o'tdingiz!")
        else:
            if user['role'] != 'super_admin':
                 supabase.table("users").update({"role": "super_admin"}).eq("id", user['id']).execute()
            update_user_telegram_id(user['id'], tg_id)

        context.user_data['db_user'] = user
        return await show_super_admin_menu(update, context)

    user = get_user_by_phone(phone)
    if user:
        update_user_telegram_id(user['id'], tg_id)
        context.user_data['db_user'] = user

        # Get Company Name for Welcome
        company_name = "Hech qaysi"
        if user.get('company_id'):
            comp = get_company(user['company_id'])
            if comp:
                company_name = comp['name']
        
        if company_name == "Hech qaysi":
            welcome_msg = f"Xush kelibsiz, {user.get('full_name', 'Foydalanuvchi')}!\nSiz hozircha hech qaysi kompaniyada ishlamaysiz."
        else:
            welcome_msg = f"Xush kelibsiz, {user.get('full_name', 'Foydalanuvchi')}!\nSiz **{company_name}** kompaniyasiga biriktirilgansiz."
            
        await update.message.reply_text(welcome_msg, parse_mode="Markdown")
        
        if user['role'] == 'super_admin':
            return await show_super_admin_menu(update, context)
        elif user['role'] == 'company_admin':
            return await show_company_admin_menu(update, context)
        else:
            keyboard = InlineKeyboardMarkup([[
                InlineKeyboardButton(
                    text="📸 Davomatni boshlash",
                    web_app=WebAppInfo(url=MINI_APP_URL)
                )
            ]])
            await update.message.reply_text(
                "Davomad uchun pastdagi tugmani bosing 👇",
                reply_markup=keyboard
            )
            return ConversationHandler.END
    else:
        await update.message.reply_text("Siz tizimda ro'yxatdan o'tmagansiz. Adminga murojaat qiling.")
        return ConversationHandler.END

# --- MENUS ---

async def show_super_admin_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    kb = [["🏢 Kompaniya Yaratish", "🏢 Kompaniyalar Ro'yxati"], ["🚪 Chiqish"]]
    await update.message.reply_text("🛠 Super Admin Paneli", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return SUPER_ADMIN_MENU

async def show_company_admin_menu(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = context.user_data.get('db_user')
    company = get_company(user['company_id'])
    name = company['name'] if company else "Kompaniya"
    
    kb = [
        ["➕ Ishchi Qo'shish", "➖ Ishchi O'chirish"],
        ["🏢 Kompaniyam", "📍 Ofislarim"],
        ["🚪 Chiqish"]
    ]
    await update.message.reply_text(f"🏢 **{name}** Boshqaruv Paneli", parse_mode="Markdown", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return COMPANY_ADMIN_MENU

# --- SUPER ADMIN ACTIONS ---

async def super_admin_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "🏢 Kompaniya Yaratish":
        kb = [["🔙 Orqaga"]]
        await update.message.reply_text("Kompaniya nomini kiriting:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return CREATE_COMPANY_NAME
    elif text == "🏢 Kompaniyalar Ro'yxati":
        companies = get_companies()
        msg = "🏢 Ro'yxatdan o'tgan kompaniyalar:\n\n"
        if companies:
            for c in companies:
                msg += f"🆔 {c['id']} - **{c['name']}**\n📍 {c['lat']}, {c['lon']}\n\n"
        else:
            msg += "Hozircha kompaniyalar yo'q."
        await update.message.reply_text(msg, parse_mode="Markdown")
        return await show_super_admin_menu(update, context)
    elif text == "🚪 Chiqish":
        await update.message.reply_text("Xayr!", reply_markup=ReplyKeyboardRemove())
        return ConversationHandler.END
    return SUPER_ADMIN_MENU

async def create_company_name(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "🔙 Orqaga":
        return await show_super_admin_menu(update, context)
        
    context.user_data['new_comp_name'] = text
    kb = [["🔙 Orqaga"]]
    await update.message.reply_text("Kompaniya joylashuvini (Location) yuboring:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return CREATE_COMPANY_LOCATION

async def create_company_location(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == "🔙 Orqaga":
        return await show_super_admin_menu(update, context)

    loc = update.message.location
    if not loc:
        await update.message.reply_text("Lokatsiya yuboring! Yoki '🔙 Orqaga' deb yozing.")
        return CREATE_COMPANY_LOCATION
    
    context.user_data['new_comp_lat'] = loc.latitude
    context.user_data['new_comp_lon'] = loc.longitude
    
    kb = [["🔙 Orqaga"]]
    await update.message.reply_text("Endi ushbu kompaniya uchun Admin telefon raqamini kiriting (+998...):", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return CREATE_COMPANY_ADMIN_PHONE

async def create_company_admin_phone(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "🔙 Orqaga":
        return await show_super_admin_menu(update, context)

    phone = text.replace("+", "").replace(" ", "")
    name = context.user_data['new_comp_name']
    lat = context.user_data['new_comp_lat']
    lon = context.user_data['new_comp_lon']

    # 1. Create Company
    comp = create_company_db(name, lat, lon)
    
    if comp:
        # 2. Create Admin
        admin = create_user_db(phone, 'company_admin', company_id=comp['id'], full_name="Admin")
        if admin:
            await update.message.reply_text(f"✅ Kompaniya **{name}** va Admin muvaffaqiyatli yaratildi!\nAdmin telfoni: {phone}", parse_mode="Markdown")
        else:
            await update.message.reply_text(f"⚠️ Kompaniya yaratildi (ID: {comp['id']}), lekin admin yaratishda xatolik yuz berdi.")
    else:
        await update.message.reply_text("❌ Kompaniya yaratishda xatolik yuz berdi.")
    
    return await show_super_admin_menu(update, context)

# --- COMPANY ADMIN ACTIONS ---

async def company_admin_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "➕ Ishchi Qo'shish":
        kb = [["🔙 Orqaga"]]
        await update.message.reply_text("Ishchining telefon raqamini kiriting (+998...):", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return ADD_WORKER_PHONE
    elif text == "➖ Ishchi O'chirish":
        user = context.user_data['db_user']
        workers = get_company_workers(user['company_id'])
        if not workers:
            await update.message.reply_text("Ishchilar yo'q.")
            return await show_company_admin_menu(update, context)
            
        kb = [[f"{w['full_name']} ({w['phone_number']})"] for w in workers]
        kb.append(["🔙 Orqaga"])
        await update.message.reply_text("O'chirish uchun tanlang:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return REMOVE_WORKER
        
    elif text == "🏢 Kompaniyam":
        user = context.user_data['db_user']
        comp = get_company(user['company_id'])
        msg = f"🏢 {comp['name']}\nID: {comp['id']}\nAsosiy Lokatsiya: {comp['lat']}, {comp['lon']}\n\nLokatsiyani o'zgartirish uchun pastdagi tugmani bosing."
        kb = [["📍 Lokatsiyani Yangilash"], ["🔙 Orqaga"]]
        await update.message.reply_text(msg, reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return MY_COMPANY_MENU
        
    elif text == "📍 Ofislarim":
        user = context.user_data['db_user']
        offices = get_company_offices(user['company_id'])
        msg = "📍 Sizning ofislaringiz:\n\n"
        if offices:
            for off in offices:
                msg += f"🏢 {off['name']}\n📍 {off['lat']}, {off['lon']}\n\n"
        else:
            msg += "Hozircha ofislar yo'q."
            
        kb = [["➕ Yangi Ofis Qo'shish"], ["➖ Ofisni O'chirish"], ["🔙 Orqaga"]]
        await update.message.reply_text(msg, reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return OFFICES_MENU
        
    elif text == "🚪 Chiqish":
        await update.message.reply_text("Xayr!", reply_markup=ReplyKeyboardRemove())
        return ConversationHandler.END
        
    return await show_company_admin_menu(update, context)

async def my_company_menu_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "📍 Lokatsiyani Yangilash":
        kb = [["🔙 Orqaga"]]
        await update.message.reply_text("Kompaniyaning yangi lokatsiyasini yuboring (📎 -> Location):", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return UPDATE_COMPANY_LOCATION
    elif text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)
    
    # If user sends something else, stay in menu
    user = context.user_data['db_user']
    comp = get_company(user['company_id'])
    msg = f"🏢 {comp['name']}\nID: {comp['id']}\nAsosiy Lokatsiya: {comp['lat']}, {comp['lon']}\n\nLokatsiyani o'zgartirish uchun pastdagi tugmani bosing."
    kb = [["📍 Lokatsiyani Yangilash"], ["🔙 Orqaga"]]
    await update.message.reply_text(msg, reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return MY_COMPANY_MENU

async def update_company_location(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)

    loc = update.message.location
    if not loc:
        await update.message.reply_text("Iltimos, lokatsiya yuboring! (📎 -> Location tugmasi orqali)\n(Yoki '🔙 Orqaga' deb yozing)")
        return UPDATE_COMPANY_LOCATION
    
    user = context.user_data['db_user']
    supabase.table("companies").update({"lat": loc.latitude, "lon": loc.longitude}).eq("id", user['company_id']).execute()
    await update.message.reply_text("✅ Kompaniya lokatsiyasi muvaffaqiyatli yangilandi!")
    return await show_company_admin_menu(update, context)

async def offices_menu_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "➕ Yangi Ofis Qo'shish":
        kb = [["🔙 Orqaga"]]
        await update.message.reply_text("Yangi ofis nomini kiriting (masalan: Chilonzor filiali):", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return ADD_OFFICE_NAME
    elif text == "➖ Ofisni O'chirish":
        user = context.user_data['db_user']
        offices = get_company_offices(user['company_id'])
        if not offices:
            await update.message.reply_text("Ofislar yo'q.")
            return OFFICES_MENU
        kb = [[f"{o['id']}: {o['name']}"] for o in offices]
        kb.append(["🔙 Orqaga"])
        await update.message.reply_text("O'chirish uchun ofisni tanlang:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return REMOVE_OFFICE
    elif text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)
    return OFFICES_MENU

async def remove_office_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "🔙 Orqaga":
        user = context.user_data['db_user']
        offices = get_company_offices(user['company_id'])
        msg = "📍 Sizning ofislaringiz:\n\n"
        if offices:
            for off in offices:
                msg += f"🏢 {off['name']}\n📍 {off['lat']}, {off['lon']}\n\n"
        else:
            msg += "Hozircha ofislar yo'q."
        kb = [["➕ Yangi Ofis Qo'shish"], ["➖ Ofisni O'chirish"], ["🔙 Orqaga"]]
        await update.message.reply_text(msg, reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
        return OFFICES_MENU
    
    try:
        office_id = int(text.split(":")[0])
        if delete_office_db(office_id):
            await update.message.reply_text("Ofis o'chirildi! ✅")
        else:
            await update.message.reply_text("Xatolik yuz berdi.")
    except Exception as e:
        logger.error(f"Remove office error: {e}")
        await update.message.reply_text("Xatolik yuz berdi.")

    return await show_company_admin_menu(update, context)

async def add_office_name(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data['new_office_name'] = update.message.text
    kb = [["🔙 Orqaga"]]
    await update.message.reply_text("Endi ofis joylashuvini (Location) yuboring:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return ADD_OFFICE_LOCATION

async def add_office_location(update: Update, context: ContextTypes.DEFAULT_TYPE):
    loc = update.message.location
    if not loc:
        await update.message.reply_text("Lokatsiya yuboring!")
        return ADD_OFFICE_LOCATION
    
    name = context.user_data['new_office_name']
    user = context.user_data['db_user']
    
    res = create_office_db(user['company_id'], name, loc.latitude, loc.longitude)
    
    if res:
        await update.message.reply_text(f"Ofis **{name}** muvaffaqiyatli qo'shildi! ✅", parse_mode="Markdown")
    else:
        await update.message.reply_text("Xatolik yuz berdi.")
        
    return await show_company_admin_menu(update, context)

# --- WORKER MANAGEMENT HANDLERS ---

async def add_worker_phone(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)

    context.user_data['new_worker_phone'] = update.message.text
    kb = [["🔙 Orqaga"]]
    await update.message.reply_text("Ishchining to'liq ismini (Ism Familiya) kiriting:", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return ADD_WORKER_NAME

async def add_worker_name(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)

    context.user_data['new_worker_name'] = update.message.text
    kb = [["🔙 Orqaga"]]
    await update.message.reply_text(f"Ism: {update.message.text}. Endi rasmini yuboring (yuzini aniq ko'rsatib):", reply_markup=ReplyKeyboardMarkup(kb, resize_keyboard=True))
    return ADD_WORKER_PHOTO

async def add_worker_photo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)

    if not update.message.photo:
        await update.message.reply_text("Rasm yuboring! Yoki '🔙 Orqaga' deb yozing.")
        return ADD_WORKER_PHOTO

    photo_file = await update.message.photo[-1].get_file()
    
    phone = context.user_data['new_worker_phone']
    name = context.user_data['new_worker_name']
    admin_user = context.user_data['db_user']
    company_id = admin_user['company_id']

    new_user = create_user_db(phone, 'worker', company_id, name)
    
    if not new_user:
        await update.message.reply_text("Xatolik: Ishchi qo'shib bo'lmadi (ehtimol telefon raqam banddir).")
        return await show_company_admin_menu(update, context)

    user_id = new_user['id']
    
    temp_path = f"temp_{user_id}.jpg"
    await photo_file.download_to_drive(temp_path)
    
    loop = asyncio.get_event_loop()
    success = await loop.run_in_executor(executor, system.add_known_face, str(user_id), temp_path)
    
    if os.path.exists(temp_path):
        os.remove(temp_path)
        
    if success:
        await update.message.reply_text(f"{name} muvaffaqiyatli qo'shildi! ✅")
    else:
        delete_user_db(user_id)
        await update.message.reply_text("Rasmda yuz topilmadi yoki xatolik.")

    return await show_company_admin_menu(update, context)

async def remove_worker(update: Update, context: ContextTypes.DEFAULT_TYPE):
    text = update.message.text
    if text == "🔙 Orqaga":
        return await show_company_admin_menu(update, context)
    
    try:
        phone_part = text.split("(")[-1].replace(")", "")
        user = get_user_by_phone(phone_part)
        if user:
            delete_user_db(user['id'])
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(executor, system.delete_face, str(user['id']))
            await update.message.reply_text("O'chirildi.")
        else:
            await update.message.reply_text("Topilmadi.")
            
    except Exception as e:
        logger.error(f"Remove worker error: {e}")
        await update.message.reply_text("Xatolik yuz berdi.")

    return await show_company_admin_menu(update, context)

async def update_location_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    loc = update.message.location
    if loc:
        user = context.user_data['db_user']
        try:
            supabase.table("companies").update({"lat": loc.latitude, "lon": loc.longitude}).eq("id", user['company_id']).execute()
            await update.message.reply_text("Yangilandi.")
        except Exception as e:
            logger.error(f"Update location error: {e}")
            await update.message.reply_text("Xatolik yuz berdi.")

    return await show_company_admin_menu(update, context)

# --- WORKER ATTENDANCE HANDLERS ---
# Workerlar faqat Mini App (web) orqali checking qiladi.
# Bot orqali rasm/lokatsiya yuborish o'chirilgan.

async def handle_worker_photo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Worker bot orqali rasm yuborganda Mini App ga yo'naltiradi."""
    user_id = update.effective_user.id
    user = context.user_data.get('db_user')
    if not user:
        user = get_user_by_telegram_id(user_id)
        context.user_data['db_user'] = user

    if not user or user['role'] != 'worker':
        return

    keyboard = InlineKeyboardMarkup([[
        InlineKeyboardButton(
            text="📸 Davomatni boshlash",
            web_app=WebAppInfo(url=MINI_APP_URL)
        )
    ]])
    await update.message.reply_text(
        "⚠️ Bot orqali davomatni qayd etish imkoni yo'q.\n"
        "Iltimos, pastdagi tugma orqali davomatni belgilang 👇",
        reply_markup=keyboard
    )

async def cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text("Bekor qilindi.", reply_markup=ReplyKeyboardRemove())
    return ConversationHandler.END

# --- MINI APP DATA HANDLER ---

async def handle_web_app_data(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Mini App yopilganda yuborilgan ma'lumotni qabul qiladi."""
    try:
        data = json.loads(update.effective_message.web_app_data.data)
        if data.get('success'):
            await update.message.reply_text(
                f"✅ Davomad qayd etildi!\nVaqt: {data.get('timestamp', '')}\nJoy: {data.get('location_name', '')}",
                reply_markup=ReplyKeyboardRemove()
            )
    except Exception as e:
        logger.error(f"Web app data error: {e}")

# --- MAIN ---

async def post_init(application):
    """Bot ishga tushganda Mini App menu button ni o'rnatadi."""
    try:
        await application.bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(
                text="📸 Davomad",
                web_app=WebAppInfo(url=MINI_APP_URL)
            )
        )
        logger.info("Mini App menu button set successfully")
    except Exception as e:
        logger.error(f"Failed to set menu button: {e}")

def main():
    application = Application.builder().token(TOKEN).post_init(post_init).build()

    # Conversation Handler for Admins & Setup
    conv_handler = ConversationHandler(
        entry_points=[
            CommandHandler('start', start),
            MessageHandler(filters.CONTACT, handle_contact)
        ],
        states={
            GET_CONTACT: [MessageHandler(filters.CONTACT, handle_contact)],
            
            SUPER_ADMIN_MENU: [MessageHandler(filters.TEXT & ~filters.COMMAND, super_admin_handler)],
            CREATE_COMPANY_NAME: [MessageHandler(filters.TEXT & ~filters.COMMAND, create_company_name)],
            CREATE_COMPANY_LOCATION: [MessageHandler(filters.LOCATION | filters.TEXT, create_company_location)],
            CREATE_COMPANY_ADMIN_PHONE: [MessageHandler(filters.TEXT & ~filters.COMMAND, create_company_admin_phone)],
            
            COMPANY_ADMIN_MENU: [MessageHandler(filters.TEXT & ~filters.COMMAND, company_admin_handler)],
            MY_COMPANY_MENU: [MessageHandler(filters.TEXT, my_company_menu_handler)],
            OFFICES_MENU: [MessageHandler(filters.TEXT, offices_menu_handler)],
            ADD_OFFICE_NAME: [MessageHandler(filters.TEXT, add_office_name)],
            ADD_OFFICE_LOCATION: [MessageHandler(filters.LOCATION | filters.TEXT, add_office_location)],
            UPDATE_COMPANY_LOCATION: [MessageHandler(filters.LOCATION | filters.TEXT, update_company_location)],
            ADD_WORKER_PHONE: [MessageHandler(filters.TEXT & ~filters.COMMAND, add_worker_phone)],
            ADD_WORKER_NAME: [MessageHandler(filters.TEXT & ~filters.COMMAND, add_worker_name)],
            ADD_WORKER_PHOTO: [MessageHandler(filters.PHOTO, add_worker_photo), MessageHandler(filters.TEXT & ~filters.COMMAND, add_worker_photo)],
            REMOVE_WORKER: [MessageHandler(filters.TEXT & ~filters.COMMAND, remove_worker)],
            REMOVE_OFFICE: [MessageHandler(filters.TEXT & ~filters.COMMAND, remove_office_handler)],
            UPDATE_LOCATION: [MessageHandler(filters.LOCATION, update_location_handler)],
        },
        fallbacks=[CommandHandler('start', start), CommandHandler('cancel', cancel)]
    )

    application.add_handler(conv_handler)
    
    # Mini App data handler
    application.add_handler(MessageHandler(filters.StatusUpdate.WEB_APP_DATA, handle_web_app_data))

    # Worker rasm yuborganda Mini App ga yo'naltirish
    application.add_handler(MessageHandler(filters.PHOTO, handle_worker_photo))

    logger.info("Bot started...")
    application.run_polling()

if __name__ == '__main__':
    main()
