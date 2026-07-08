import 'package:flutter/material.dart';

/// Simple in-app localization. Supports uz/ru/en.
/// Usage: `L.of(context).t('key')` or shortcut `t(context, 'key')`.
class L {
  final Locale locale;
  L(this.locale);

  static L of(BuildContext context) {
    return Localizations.of<L>(context, L) ?? L(const Locale('uz'));
  }

  static const supportedLocales = [
    Locale('uz'),
    Locale('ru'),
    Locale('en'),
  ];

  static const LocalizationsDelegate<L> delegate = _LDelegate();

  String t(String key) {
    final code = locale.languageCode;
    return _strings[key]?[code] ?? _strings[key]?['uz'] ?? key;
  }

  // Common helpers
  String get appName => t('app_name');
}

String t(BuildContext context, String key) => L.of(context).t(key);

class _LDelegate extends LocalizationsDelegate<L> {
  const _LDelegate();
  @override
  bool isSupported(Locale locale) =>
      ['uz', 'ru', 'en'].contains(locale.languageCode);
  @override
  Future<L> load(Locale locale) async => L(locale);
  @override
  bool shouldReload(_LDelegate old) => false;
}

// ───────────────────────── Translations ─────────────────────────
const Map<String, Map<String, String>> _strings = {
  'app_name': {'uz': 'FaceID HRD', 'ru': 'FaceID HRD', 'en': 'FaceID HRD'},

  // Common
  'cancel': {'uz': 'Bekor qilish', 'ru': 'Отмена', 'en': 'Cancel'},
  'save': {'uz': 'Saqlash', 'ru': 'Сохранить', 'en': 'Save'},
  'delete': {'uz': "O'chirish", 'ru': 'Удалить', 'en': 'Delete'},
  'confirm': {'uz': 'Tasdiqlash', 'ru': 'Подтвердить', 'en': 'Confirm'},
  'edit': {'uz': 'Tahrirlash', 'ru': 'Редактировать', 'en': 'Edit'},
  'send': {'uz': 'Yuborish', 'ru': 'Отправить', 'en': 'Send'},
  'close': {'uz': 'Yopish', 'ru': 'Закрыть', 'en': 'Close'},
  'loading': {'uz': 'Yuklanmoqda...', 'ru': 'Загрузка...', 'en': 'Loading...'},
  'error': {'uz': 'Xatolik', 'ru': 'Ошибка', 'en': 'Error'},
  'success': {'uz': 'Muvaffaqiyatli', 'ru': 'Успешно', 'en': 'Success'},
  'no_data': {'uz': "Ma'lumotlar yo'q", 'ru': 'Нет данных', 'en': 'No data'},
  'search': {'uz': 'Qidirish', 'ru': 'Поиск', 'en': 'Search'},
  'view_all': {'uz': "Hammasi", 'ru': 'Все', 'en': 'View All'},
  'back': {'uz': 'Orqaga', 'ru': 'Назад', 'en': 'Back'},
  'on_time': {'uz': 'Vaqtida', 'ru': 'Вовремя', 'en': 'On Time'},
  'late': {'uz': 'Kech', 'ru': 'Опоздание', 'en': 'Late'},
  'active': {'uz': 'Faol', 'ru': 'Активен', 'en': 'Active'},
  'offline': {'uz': 'Oflayn', 'ru': 'Офлайн', 'en': 'Offline'},

  // Nav tabs
  'tab_dashboard': {'uz': 'Boshqaruv', 'ru': 'Главная', 'en': 'Dashboard'},
  'tab_employees': {'uz': 'Xodimlar', 'ru': 'Сотрудники', 'en': 'Employees'},
  'tab_salary': {'uz': 'Maosh', 'ru': 'Зарплата', 'en': 'Salary'},
  'tab_profile': {'uz': 'Profil', 'ru': 'Профиль', 'en': 'Profile'},
  'tab_requests': {'uz': 'Arizalarim', 'ru': 'Заявки', 'en': 'Requests'},

  // Dashboard
  'welcome_back': {'uz': 'Xush kelibsiz', 'ru': 'С возвращением', 'en': 'Welcome Back'},
  'todays_overview': {'uz': "BUGUNGI HISOBOT", 'ru': "ОБЗОР ДНЯ", 'en': "TODAY'S OVERVIEW"},
  'total_staff': {'uz': 'Jami xodimlar', 'ru': 'Всего сотрудников', 'en': 'Total Staff'},
  'present': {'uz': 'Vaqtida', 'ru': 'Вовремя', 'en': 'On-Time'},
  'late_today': {'uz': 'Kech qoldi', 'ru': 'Опоздавшие', 'en': 'Late Today'},
  'absent': {'uz': 'Kelmadi', 'ru': 'Отсутствует', 'en': 'Absent'},
  'quick_actions': {'uz': 'TEZKOR', 'ru': 'БЫСТРЫЕ ДЕЙСТВИЯ', 'en': 'QUICK ACTIONS'},
  'new_request': {'uz': 'Yangi ariza', 'ru': 'Новая заявка', 'en': 'New Request'},
  'schedule': {'uz': 'Jadval', 'ru': 'График', 'en': 'Schedule'},
  'reports': {'uz': 'Hisobotlar', 'ru': 'Отчёты', 'en': 'Reports'},
  'live_map': {'uz': 'Xarita', 'ru': 'Карта', 'en': 'Live Map'},
  'branches': {'uz': 'Filiallar', 'ru': 'Филиалы', 'en': 'Branches'},
  'recent_activity': {'uz': 'OXIRGI FAOLLIK', 'ru': 'НЕДАВНЯЯ АКТИВНОСТЬ', 'en': 'RECENT ACTIVITY'},
  'check_in_face': {'uz': 'Yuz orqali kirish', 'ru': 'Вход через Face ID', 'en': 'Check-in via Face ID'},
  'check_out': {'uz': 'Chiqish', 'ru': 'Выход', 'en': 'Check-out'},
  'monthly_summary': {'uz': 'OYLIK XULOSA', 'ru': 'ИТОГ МЕСЯЦА', 'en': 'MONTHLY SUMMARY'},
  'fines': {'uz': 'Jarimalar', 'ru': 'Штрафы', 'en': 'Fines'},
  'bonuses': {'uz': 'Bonuslar', 'ru': 'Бонусы', 'en': 'Bonuses'},
  'pending_requests': {'uz': 'ta yangi ariza kutmoqda', 'ru': 'новых заявок ожидают', 'en': 'new requests pending'},

  // Employees
  'attendance_pro': {'uz': 'Attendance Pro', 'ru': 'Attendance Pro', 'en': 'Attendance Pro'},
  'search_employees': {'uz': 'Ism yoki lavozim...', 'ru': 'Имя или должность...', 'en': 'Search by name or role...'},
  'on_duty': {'uz': 'ISH USTIDA', 'ru': 'НА СМЕНЕ', 'en': 'ON DUTY'},
  'employees': {'uz': 'Xodimlar', 'ru': 'Сотрудники', 'en': 'Employees'},
  'filter': {'uz': 'Filtr', 'ru': 'Фильтр', 'en': 'Filter'},
  'employees_not_found': {'uz': 'Xodimlar topilmadi', 'ru': 'Сотрудники не найдены', 'en': 'No employees found'},
  'new_employee': {'uz': 'Yangi xodim', 'ru': 'Новый сотрудник', 'en': 'New Employee'},
  'full_name': {'uz': "To'liq ism", 'ru': 'Полное имя', 'en': 'Full Name'},
  'phone': {'uz': 'Telefon', 'ru': 'Телефон', 'en': 'Phone'},
  'department': {'uz': "Bo'lim", 'ru': 'Отдел', 'en': 'Department'},
  'position': {'uz': 'Lavozim', 'ru': 'Должность', 'en': 'Position'},
  'base_salary': {'uz': 'Asosiy ish haqi', 'ru': 'Базовая зарплата', 'en': 'Base Salary'},
  'name_phone_required': {'uz': 'Ism va telefon majburiy', 'ru': 'Имя и телефон обязательны', 'en': 'Name and phone required'},
  'worker_added': {'uz': "Xodim qo'shildi", 'ru': 'Сотрудник добавлен', 'en': 'Employee added'},
  'add': {'uz': "Qo'shish", 'ru': 'Добавить', 'en': 'Add'},
  'password_label': {'uz': 'Parol', 'ru': 'Пароль', 'en': 'Password'},
  'default_password_hint': {'uz': "Standart parol: 1234. Xodim keyin o'zgartira oladi.", 'ru': 'Пароль по умолчанию: 1234. Сотрудник сможет его изменить.', 'en': 'Default password: 1234. The employee can change it later.'},
  'worker_credentials_title': {'uz': 'Xodim qo\'shildi', 'ru': 'Сотрудник добавлен', 'en': 'Employee added'},
  'worker_credentials_msg': {'uz': "Xodim quyidagi ma'lumotlar bilan kirishi mumkin:", 'ru': 'Сотрудник может войти с этими данными:', 'en': 'The employee can log in with these credentials:'},
  'copy': {'uz': 'Nusxalash', 'ru': 'Скопировать', 'en': 'Copy'},
  'copied': {'uz': 'Nusxalandi', 'ru': 'Скопировано', 'en': 'Copied'},
  'done': {'uz': 'Tayyor', 'ru': 'Готово', 'en': 'Done'},

  // Admin requests
  'tab_requests_admin': {'uz': 'Arizalar', 'ru': 'Заявки', 'en': 'Requests'},
  'request_status_pending': {'uz': 'Kutilmoqda', 'ru': 'В ожидании', 'en': 'Pending'},
  'request_status_approved': {'uz': 'Tasdiqlangan', 'ru': 'Одобренные', 'en': 'Approved'},
  'request_status_rejected': {'uz': 'Rad etilgan', 'ru': 'Отклонённые', 'en': 'Rejected'},
  'request_approve': {'uz': 'Tasdiqlash', 'ru': 'Одобрить', 'en': 'Approve'},
  'request_reject': {'uz': 'Rad etish', 'ru': 'Отклонить', 'en': 'Reject'},
  'request_approved': {'uz': 'Ariza tasdiqlandi', 'ru': 'Заявка одобрена', 'en': 'Request approved'},
  'request_rejected': {'uz': 'Ariza rad etildi', 'ru': 'Заявка отклонена', 'en': 'Request rejected'},
  'no_requests': {'uz': "Arizalar yo'q", 'ru': 'Заявок нет', 'en': 'No requests'},
  'revert_to_pending': {'uz': "Qayta ko'rib chiqish", 'ru': 'Вернуть в ожидание', 'en': 'Revert to pending'},
  'revert_confirm': {'uz': 'Ariza statusi qaytadan "kutilmoqda" ga o\'tkaziladi.', 'ru': 'Заявка вернётся в статус "ожидание".', 'en': 'The request will be moved back to pending.'},

  // AppBar titles
  'title_schedule': {'uz': 'Ish jadvali', 'ru': 'График работы', 'en': 'Work schedule'},
  'title_my_branches': {'uz': 'Mening filiallarim', 'ru': 'Мои филиалы', 'en': 'My branches'},
  'title_attendance_history': {'uz': 'Davomat tarixi', 'ru': 'История посещений', 'en': 'Attendance history'},
  'title_admin_payments': {'uz': "Maosh to'lovlari", 'ru': 'Зарплатные выплаты', 'en': 'Payroll'},
  'title_change_password': {'uz': "Parolni o'zgartirish", 'ru': 'Сменить пароль', 'en': 'Change password'},
  'title_forgot_password': {'uz': 'Parolni unutdim', 'ru': 'Восстановить пароль', 'en': 'Forgot password'},
  'title_reset_password': {'uz': 'Parolni tiklash', 'ru': 'Сбросить пароль', 'en': 'Reset password'},
  'title_branches_map': {'uz': 'Filiallar xaritasi', 'ru': 'Карта филиалов', 'en': 'Branches map'},
  'title_live_map': {'uz': 'Jonli xarita', 'ru': 'Карта в реальном времени', 'en': 'Live map'},
  'title_location_picker': {'uz': 'Joylashuvni tanlang', 'ru': 'Выберите место', 'en': 'Pick location'},
  'title_fines_bonuses': {'uz': 'Jarimalar va Bonuslar', 'ru': 'Штрафы и Бонусы', 'en': 'Fines & Bonuses'},
  'title_face_enrollment': {'uz': "Yuzni ro'yxatga olish", 'ru': 'Регистрация лица', 'en': 'Face enrollment'},
  'title_new_request': {'uz': 'Yangi ariza', 'ru': 'Новая заявка', 'en': 'New request'},
  'title_admin_branches': {'uz': 'Filiallarim', 'ru': 'Филиалы', 'en': 'Branches'},
  'title_admin_attendance': {'uz': 'Davomat', 'ru': 'Посещаемость', 'en': 'Attendance'},
  'title_admin_fines': {'uz': 'Jarimalar', 'ru': 'Штрафы', 'en': 'Fines'},
  'title_worker_detail': {'uz': 'Xodim', 'ru': 'Сотрудник', 'en': 'Employee'},
  'title_new_branch': {'uz': 'Yangi filial', 'ru': 'Новый филиал', 'en': 'New branch'},
  'title_add_fine': {'uz': "Jarima qo'shish", 'ru': 'Добавить штраф', 'en': 'Add fine'},
  'title_add_bonus': {'uz': "Bonus qo'shish", 'ru': 'Добавить бонус', 'en': 'Add bonus'},

  // Common labels
  'continue_action': {'uz': 'Davom etish', 'ru': 'Продолжить', 'en': 'Continue'},
  'details': {'uz': 'Batafsil', 'ru': 'Подробнее', 'en': 'Details'},
  'view_on_map': {'uz': "Xaritada ko'rish", 'ru': 'Показать на карте', 'en': 'View on map'},
  'pick_on_map': {'uz': 'Xaritada joy tanlang', 'ru': 'Выберите место на карте', 'en': 'Pick a place on the map'},
  'no_activity': {'uz': "Hozircha faollik yo'q", 'ru': 'Пока нет активности', 'en': 'No activity yet'},
  'todays_schedule': {'uz': 'Bugungi jadval', 'ru': 'График на сегодня', 'en': 'Today\'s schedule'},
  'mark_attendance': {'uz': 'Davomatni belgilash', 'ru': 'Отметить посещение', 'en': 'Mark attendance'},
  'face_and_location': {'uz': 'Yuz va joylashuv orqali', 'ru': 'По лицу и геолокации', 'en': 'Via face and location'},
  'update_required': {'uz': 'Yangilanish kerak', 'ru': 'Необходимо обновление', 'en': 'Update required'},
  'update_btn': {'uz': 'Yangilash', 'ru': 'Обновить', 'en': 'Update'},
  'description': {'uz': 'Tavsif', 'ru': 'Описание', 'en': 'Description'},
  'description_required': {'uz': 'Tavsif majburiy', 'ru': 'Введите описание', 'en': 'Description required'},
  'date': {'uz': 'Sana', 'ru': 'Дата', 'en': 'Date'},
  'start': {'uz': 'Boshlanish', 'ru': 'Начало', 'en': 'Start'},
  'end': {'uz': 'Tugash', 'ru': 'Окончание', 'en': 'End'},
  'request_sent': {'uz': 'Ariza yuborildi', 'ru': 'Заявка отправлена', 'en': 'Request sent'},
  'my_requests_empty': {'uz': "Arizalaringiz yo'q", 'ru': 'У вас нет заявок', 'en': 'You have no requests'},
  'my_requests': {'uz': 'Arizalarim', 'ru': 'Мои заявки', 'en': 'My requests'},
  'new_btn': {'uz': 'Yangi', 'ru': 'Новая', 'en': 'New'},
  'requests': {'uz': 'Arizalar', 'ru': 'Заявки', 'en': 'Requests'},

  // Attendance
  'came': {'uz': 'Keldi', 'ru': 'Пришёл', 'en': 'Arrived'},
  'left': {'uz': 'Ketdi', 'ru': 'Ушёл', 'en': 'Left'},
  'history': {'uz': 'Tarix', 'ru': 'История', 'en': 'History'},
  'my_fines': {'uz': 'Jarimalarim', 'ru': 'Мои штрафы', 'en': 'My fines'},

  // Auth
  'new_password': {'uz': 'Yangi parol', 'ru': 'Новый пароль', 'en': 'New password'},
  'old_password': {'uz': 'Eski parol', 'ru': 'Старый пароль', 'en': 'Old password'},
  'confirm_password': {'uz': 'Parolni tasdiqlang', 'ru': 'Подтвердите пароль', 'en': 'Confirm password'},
  'password_changed': {'uz': "Parol o'zgartirildi", 'ru': 'Пароль изменён', 'en': 'Password changed'},

  // Face
  'face_change_title': {'uz': 'Yuzni almashtirish', 'ru': 'Сменить лицо', 'en': 'Change face'},
  'face_change_warn': {'uz': "Avval eski yuz ma'lumoti o'chiriladi. Davom etasizmi?", 'ru': 'Прежние данные лица будут удалены. Продолжить?', 'en': 'Existing face data will be removed. Continue?'},

  // Fines
  'fine_late_arrival': {'uz': 'Kech kelish', 'ru': 'Опоздание', 'en': 'Late arrival'},
  'fine_no_show': {'uz': "Chiqish yo'q", 'ru': 'Невыход', 'en': 'No show'},
  'fine_missing_day': {'uz': 'Kelmagan kun', 'ru': 'Пропущенный день', 'en': 'Missed day'},
  'fine_early_leave': {'uz': 'Erta ketish', 'ru': 'Ранний уход', 'en': 'Early leave'},
  'amount': {'uz': 'Miqdor', 'ru': 'Сумма', 'en': 'Amount'},
  'reason': {'uz': 'Sabab', 'ru': 'Причина', 'en': 'Reason'},

  // Errors / status
  'something_wrong': {'uz': 'Xatolik yuz berdi', 'ru': 'Произошла ошибка', 'en': 'Something went wrong'},

  // Attendance screen
  'title_attendance': {'uz': 'Davomat', 'ru': 'Посещаемость', 'en': 'Attendance'},
  'att_preparing_camera': {'uz': 'Kamerani tayyorlash...', 'ru': 'Подготовка камеры...', 'en': 'Preparing camera...'},
  'att_camera_denied': {'uz': 'Kameraga ruxsat berilmadi', 'ru': 'Нет доступа к камере', 'en': 'Camera permission denied'},
  'att_location_denied': {'uz': 'Joylashuvga ruxsat berilmadi', 'ru': 'Нет доступа к геолокации', 'en': 'Location permission denied'},
  'att_ready': {'uz': 'Tayyor', 'ru': 'Готово', 'en': 'Ready'},
  'att_capturing': {'uz': 'Rasm olinmoqda...', 'ru': 'Снимок...', 'en': 'Capturing...'},
  'att_locating': {'uz': 'Joylashuv aniqlanmoqda...', 'ru': 'Определение геолокации...', 'en': 'Locating...'},
  'att_verifying': {'uz': 'Yuz tekshirilmoqda...', 'ru': 'Проверка лица...', 'en': 'Verifying face...'},
  'att_camera_error': {'uz': "Kamerani ochib bo'lmadi", 'ru': 'Не удалось открыть камеру', 'en': 'Could not open camera'},
  'att_mark_in': {'uz': 'Keldi belgilash', 'ru': 'Отметить приход', 'en': 'Mark Check-in'},
  'att_mark_out': {'uz': 'Ketdi belgilash', 'ru': 'Отметить уход', 'en': 'Mark Check-out'},
  'att_in_done': {'uz': 'Keldi belgilandi!', 'ru': 'Приход отмечен!', 'en': 'Checked in!'},
  'att_out_done': {'uz': 'Ketdi belgilandi!', 'ru': 'Уход отмечен!', 'en': 'Checked out!'},
  'att_time': {'uz': 'Vaqt', 'ru': 'Время', 'en': 'Time'},
  'att_place': {'uz': 'Joy', 'ru': 'Место', 'en': 'Location'},
  'att_distance': {'uz': 'Masofa', 'ru': 'Расстояние', 'en': 'Distance'},
  'att_retry': {'uz': 'Qayta urinish', 'ru': 'Повторить', 'en': 'Try again'},
  'att_status_at_work': {'uz': 'Hozir ishdasiz', 'ru': 'Вы на работе', 'en': "You're at work"},
  'att_status_not_in': {'uz': "Hozir ishda emassiz", 'ru': 'Вы не на работе', 'en': 'Not at work'},
  'att_status_in_at': {'uz': 'Kirgan: ', 'ru': 'Пришли: ', 'en': 'Checked in: '},
  'att_status_out_at': {'uz': 'Chiqgan: ', 'ru': 'Ушли: ', 'en': 'Checked out: '},
  'att_must_in_first': {'uz': 'Avval ishga kelganingizni belgilang', 'ru': 'Сначала отметьте приход', 'en': 'You must check in first'},
  'att_already_in': {'uz': 'Bugun allaqachon kelganligingiz belgilangan', 'ru': 'Вы уже отметили приход сегодня', 'en': 'You already checked in today'},

  // Salary
  'total_salary': {'uz': 'JAMI ISH HAQI', 'ru': 'ИТОГО ЗАРПЛАТА', 'en': 'TOTAL SALARY'},
  'tab_maosh': {'uz': 'Maosh', 'ru': 'Зарплата', 'en': 'Salary'},
  'tab_payments': {'uz': "To'lovlar", 'ru': 'Выплаты', 'en': 'Payments'},
  'tab_fines': {'uz': 'Jarimalar', 'ru': 'Штрафы', 'en': 'Fines'},
  'base': {'uz': 'Asosiy', 'ru': 'Базовая', 'en': 'Base'},
  'paid': {'uz': "To'langan", 'ru': 'Выплачено', 'en': 'Paid'},
  'remaining': {'uz': 'Qolgan', 'ru': 'Остаток', 'en': 'Remaining'},
  'current_period': {'uz': 'Joriy davr', 'ru': 'Текущий период', 'en': 'Current Period'},
  'work_days': {'uz': 'Ish kunlari', 'ru': 'Рабочих дней', 'en': 'Work Days'},
  'late_count': {'uz': 'Kech qolishlar', 'ru': 'Опозданий', 'en': 'Late Count'},
  'no_payments': {'uz': "Hozircha to'lovlar yo'q", 'ru': 'Пока нет выплат', 'en': 'No payments yet'},
  'no_fines': {'uz': "Hozircha jarimalar yo'q", 'ru': 'Пока нет штрафов', 'en': 'No fines yet'},
  'not_on_shift': {'uz': 'Smenada emas', 'ru': 'Не на смене', 'en': 'Off shift'},
  'on_shift': {'uz': 'Smenada', 'ru': 'На смене', 'en': 'On shift'},
  'face_short': {'uz': 'Yuz', 'ru': 'Лицо', 'en': 'Face'},
  'face_missing': {'uz': "Yuz yo'q", 'ru': 'Нет лица', 'en': 'No face'},

  // Profile
  'profile': {'uz': 'Profil', 'ru': 'Профиль', 'en': 'Profile'},
  'salary_label': {'uz': 'Maosh', 'ru': 'Зарплата', 'en': 'Salary'},
  'face_id_settings': {'uz': 'Yuz orqali kirish', 'ru': 'Настройки Face ID', 'en': 'Face ID Settings'},
  'request_face_change': {'uz': 'Yuzni almashtirishni so\'rash', 'ru': 'Запрос на смену лица', 'en': 'Request face change'},
  'request_face_change_hint': {'uz': 'Yangi yuz yozish uchun admin\'ga ariza yuboriladi', 'ru': 'Заявка будет отправлена администратору', 'en': 'A request will be sent to the admin'},
  'face_request_sent': {'uz': "Ariza yuborildi. Admin tasdiqlashini kuting.", 'ru': 'Заявка отправлена. Ожидайте подтверждения.', 'en': 'Request sent. Awaiting admin approval.'},
  'security_pin': {'uz': 'Xavfsizlik va PIN', 'ru': 'Безопасность и PIN', 'en': 'Security & PIN'},
  'attendance_history': {'uz': 'Davomat tarixi', 'ru': 'История посещений', 'en': 'Attendance History'},
  'language': {'uz': 'Til', 'ru': 'Язык', 'en': 'Language'},
  'help_support': {'uz': 'Yordam va qo\'llab-quvvatlash', 'ru': 'Помощь и поддержка', 'en': 'Help & Support'},
  'logout': {'uz': 'Tizimdan chiqish', 'ru': 'Выйти', 'en': 'Logout'},
  'confirm_logout': {'uz': 'Chiqishni tasdiqlang', 'ru': 'Подтвердите выход', 'en': 'Confirm logout'},
  'logout_question': {'uz': 'Tizimdan chiqmoqchimisiz?', 'ru': 'Выйти из системы?', 'en': 'Are you sure you want to log out?'},

  // Language picker
  'select_language': {'uz': 'Tilni tanlang', 'ru': 'Выберите язык', 'en': 'Select Language'},
  'lang_uz': {'uz': "O'zbekcha", 'ru': 'Узбекский', 'en': 'Uzbek'},
  'lang_ru': {'uz': 'Ruscha', 'ru': 'Русский', 'en': 'Russian'},
  'lang_en': {'uz': 'Inglizcha', 'ru': 'Английский', 'en': 'English'},

  // Help screen
  'help_title': {'uz': 'Yordam va qo\'llab-quvvatlash', 'ru': 'Помощь и поддержка', 'en': 'Help & Support'},
  'help_contact_admin': {'uz': 'Adminga murojaat', 'ru': 'Связаться с админом', 'en': 'Contact Admin'},
  'help_contact_admin_sub': {'uz': 'Savol yoki muammo bo\'lsa adminga yozing', 'ru': 'По любым вопросам пишите администратору', 'en': 'Reach out to your admin for any issue'},
  'help_faq': {'uz': 'Ko\'p so\'raladigan savollar', 'ru': 'Часто задаваемые вопросы', 'en': 'Frequently asked questions'},
  'help_q1': {'uz': 'Davomatni qanday belgilayman?', 'ru': 'Как отметить посещение?', 'en': 'How do I check in?'},
  'help_a1': {'uz': 'Asosiy ekrandagi "Davomatni belgilash" tugmasini bosing va yuzingizni skanerlang.', 'ru': 'Нажмите "Отметить посещение" на главном экране и сканируйте лицо.', 'en': 'Press "Check in" on the home screen and scan your face.'},
  'help_q2': {'uz': 'Yuzni qanday yangilayman?', 'ru': 'Как обновить лицо?', 'en': 'How do I update my face?'},
  'help_a2': {'uz': 'Yuzni faqat admin yangilashi mumkin. Profil > Yuzni almashtirishni so\'rash orqali ariza yuboring.', 'ru': 'Лицо обновляет только администратор. Отправьте заявку через Профиль.', 'en': 'Only the admin can update the face. Send a request via Profile.'},
  'help_q3': {'uz': 'Parolni qanday o\'zgartiraman?', 'ru': 'Как сменить пароль?', 'en': 'How do I change my password?'},
  'help_a3': {'uz': 'Profil > Xavfsizlik va PIN orqali parolni o\'zgartiring.', 'ru': 'Через Профиль > Безопасность и PIN.', 'en': 'Profile > Security & PIN.'},

  // Common (extra)
  'continue_btn': {'uz': 'Davom etish', 'ru': 'Продолжить', 'en': 'Continue'},
  'try_again': {'uz': 'Qayta urinib ko\'ring', 'ru': 'Попробуйте снова', 'en': 'Try again'},
  'camera_denied': {'uz': 'Kameraga ruxsat berilmadi', 'ru': 'Доступ к камере запрещён', 'en': 'Camera permission denied'},

  // Privacy policy
  'privacy_policy': {'uz': 'Maxfiylik siyosati', 'ru': 'Политика конфиденциальности', 'en': 'Privacy Policy'},

  // Face change request (with photo)
  'face_change_capture_title': {'uz': 'Yangi yuz rasmi', 'ru': 'Новое фото лица', 'en': 'New face photo'},
  'face_change_instruction': {'uz': 'Yangi yuz rasmingizni oling. U admin tasdiqlagunicha joriy rasm o\'zgarmaydi.', 'ru': 'Сделайте новое фото лица. Текущее фото не изменится до подтверждения администратором.', 'en': 'Take a new face photo. Your current photo stays until the admin approves.'},
  'face_change_request_title': {'uz': 'Yuzni almashtirish so\'rovi', 'ru': 'Запрос на смену лица', 'en': 'Face change request'},
  'face_change_before': {'uz': 'Joriy rasm', 'ru': 'Текущее фото', 'en': 'Current photo'},
  'face_change_new': {'uz': 'So\'ralgan rasm', 'ru': 'Запрошенное фото', 'en': 'Requested photo'},

  // Account deletion
  'account_deletion_title': {'uz': 'Akkauntni o\'chirish', 'ru': 'Удаление аккаунта', 'en': 'Delete account'},
  'account_deletion_q': {'uz': 'Akkauntimni qanday o\'chiraman?', 'ru': 'Как удалить мой аккаунт?', 'en': 'How do I delete my account?'},
  'account_deletion_a': {'uz': 'Akkauntingizni o\'chirish uchun admin\'ga so\'rov yuborasiz. So\'rov tasdiqlangach, hisobingiz va ma\'lumotlaringiz tizimdan o\'chiriladi.', 'ru': 'Чтобы удалить аккаунт, отправьте запрос администратору. После подтверждения ваш аккаунт и данные будут удалены из системы.', 'en': 'To delete your account, submit a request to the admin. Once approved, your account and data will be removed from the system.'},
  'request_account_deletion': {'uz': 'Akkauntni o\'chirishni so\'rash', 'ru': 'Запросить удаление аккаунта', 'en': 'Request account deletion'},
  'account_deletion_confirm': {'uz': 'Akkauntingizni o\'chirish uchun admin\'ga so\'rov yuborilsinmi?', 'ru': 'Отправить администратору запрос на удаление вашего аккаунта?', 'en': 'Send a request to the admin to delete your account?'},
  'account_deletion_sent': {'uz': 'So\'rov yuborildi. Admin ko\'rib chiqadi.', 'ru': 'Запрос отправлен. Администратор рассмотрит его.', 'en': 'Request sent. The admin will review it.'},

  // Notifications
  'notifications': {'uz': 'Bildirishnomalar', 'ru': 'Уведомления', 'en': 'Notifications'},
  'no_notifications': {'uz': 'Hozircha bildirishnoma yo\'q', 'ru': 'Уведомлений пока нет', 'en': 'No notifications yet'},
  'notif_check_in_success': {'uz': 'Bugun davomat belgilandi', 'ru': 'Посещение отмечено', 'en': 'Attendance marked today'},

  // Login
  'login_title': {'uz': 'Tizimga kirish', 'ru': 'Войти в систему', 'en': 'Sign in'},
  'login_subtitle': {'uz': 'Tizimga kirish uchun ma\'lumotlaringizni kiriting', 'ru': 'Введите данные для входа', 'en': 'Enter your details to sign in'},
  'phone_number': {'uz': 'Telefon raqam', 'ru': 'Номер телефона', 'en': 'Phone number'},
  'password': {'uz': 'Parol', 'ru': 'Пароль', 'en': 'Password'},
  'forgot_password': {'uz': 'Parolni unutdingizmi?', 'ru': 'Забыли пароль?', 'en': 'Forgot password?'},
  'login_btn': {'uz': 'Kirish', 'ru': 'Войти', 'en': 'Sign in'},
  'phone_password_required': {'uz': 'Telefon va parol majburiy', 'ru': 'Введите телефон и пароль', 'en': 'Phone and password required'},
};
