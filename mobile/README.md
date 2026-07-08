# Identify HRD — Mobile App

Native mobile app (Android + iOS) for the Identify HRD attendance / payroll system. Built with Flutter.

Backend API: `https://www.identify.uz/api/v1`
Swagger UI: `https://www.identify.uz/docs`

---

## Architecture

```
lib/
├── main.dart                  # MaterialApp + providers
├── api/
│   ├── api_client.dart        # Dio + JWT interceptor + token storage
│   └── api_service.dart       # Typed wrappers for every endpoint
├── models/
│   └── models.dart            # Data classes matching Pydantic schemas
├── providers/
│   └── auth_provider.dart     # User state (Provider/ChangeNotifier)
├── theme/
│   └── app_theme.dart         # Dark theme matching HRD design
├── widgets/
│   └── common.dart            # Buttons, cards, stats, empty state, snack
└── screens/
    ├── splash_screen.dart                 # Version check + auth bootstrap
    ├── auth/
    │   ├── login_screen.dart              # Phone + password
    │   ├── forgot_password_screen.dart    # Telegram OTP request
    │   └── reset_password_screen.dart     # OTP entry + new password
    └── main/
        ├── app_shell.dart                 # Bottom nav (Home / Salary / Requests / Profile)
        ├── home_screen.dart               # Dashboard: greeting, big check-in, stats
        ├── attendance_screen.dart         # Selfie + GPS verification
        ├── attendance_history_screen.dart
        ├── face_enrollment_screen.dart    # First-time face setup
        ├── salary_screen.dart             # Base / bonuses / fines / paid
        ├── fines_screen.dart
        ├── schedule_screen.dart
        ├── branches_screen.dart
        ├── requests_screen.dart           # List + create extra-work request
        ├── change_password_screen.dart
        └── profile_screen.dart            # Avatar, account info, logout
```

State management: **Provider** (ChangeNotifier).
HTTP: **Dio** with a single JWT interceptor.
Token storage: **flutter_secure_storage** (Keychain on iOS, EncryptedSharedPreferences on Android).

---

## Prerequisites

1. Flutter SDK ≥ 3.16 — [install guide](https://docs.flutter.dev/get-started/install)
2. Android Studio (Android) or Xcode (iOS)
3. A device or emulator

Verify install:
```bash
flutter doctor
```

---

## First-time setup

The repository ships only `lib/`, `android/app/src/main/AndroidManifest.xml`, and `ios/Runner/Info.plist`. You need to generate the rest of the Flutter scaffolding once:

```bash
cd faceid/mobile

# Generate the missing platform folders (gradle wrapper, Xcode project, etc.)
flutter create . \
  --project-name identify_hrd \
  --org uz.identify \
  --platforms=android,ios

# Restore packages
flutter pub get
```

`flutter create .` is non-destructive — it will keep your existing `lib/` files. It only adds the Android Gradle wrapper, the Xcode project, etc.

> If `flutter create` overwrites `AndroidManifest.xml` or `Info.plist`, copy them back from this repo — they include the camera/location/photos permissions that the app needs.

---

## Run

```bash
# Android emulator or USB device
flutter run -d android

# iOS simulator (macOS only)
flutter run -d ios

# Web (debug only)
flutter run -d chrome
```

---

## Build releases

### Android APK
```bash
flutter build apk --release
# Output: build/app/outputs/flutter-apk/app-release.apk
```

### Android AAB (Play Store)
```bash
flutter build appbundle --release
# Output: build/app/outputs/bundle/release/app-release.aab
```

Sign the release before submission — see [docs](https://docs.flutter.dev/deployment/android#signing-the-app).

### iOS
```bash
flutter build ios --release
# Then open ios/Runner.xcworkspace in Xcode and Archive.
```

---

## Configuration

Backend URL: `lib/api/api_client.dart`
```dart
const String kApiBaseUrl = 'https://www.identify.uz/api/v1';
```

Bundle / Application ID:
- Android: `android/app/build.gradle` → `applicationId "uz.identify.hrd"`
- iOS: open `ios/Runner.xcodeproj`, set `PRODUCT_BUNDLE_IDENTIFIER` to `uz.identify.hrd`.

---

## Permissions

| Permission | Used for |
| --- | --- |
| Camera | Selfie for face enrollment + attendance verification |
| Location (Fine) | GPS check against branch radius |
| Photos / Storage | Avatar picker |
| Internet | API calls |

All declared in:
- `android/app/src/main/AndroidManifest.xml`
- `ios/Runner/Info.plist`

---

## Flow

1. **Splash** → `GET /app/version?platform=android|ios`. If `force_update` → block.
2. Bootstrap auth: read JWT from secure storage, `GET /me`. If invalid → Login.
3. **Login**: `POST /auth/login` → save JWT.
4. **First-time worker**: if `face_enrolled == false` → Face enrollment screen → `POST /me/face/enroll`.
5. **Home**: shows salary tiles, schedule card, recent attendance + big "Davomatni belgilash" button.
6. **Attendance**: open camera (front-facing) → take selfie → get GPS → `POST /attendance/verify-mobile`.
7. **Forgot password**: phone → `POST /auth/forgot` (Telegram OTP) → enter code + new password → `POST /auth/reset`.

---

## Push notifications (FCM) — optional

The app already has `POST /me/device-token` wired. To enable FCM:

1. Create a Firebase project at https://console.firebase.google.com
2. Add an Android app (bundle `uz.identify.hrd`) and iOS app.
3. Download `google-services.json` → place in `android/app/`.
4. Download `GoogleService-Info.plist` → place in `ios/Runner/`.
5. Add packages:
   ```yaml
   dependencies:
     firebase_core: ^2.24.0
     firebase_messaging: ^14.7.0
   ```
6. In `main.dart`, after `runApp`, get the token and call:
   ```dart
   final fcm = await FirebaseMessaging.instance.getToken();
   if (fcm != null) {
     await ApiService.registerDeviceToken(fcmToken: fcm, platform: 'android');
   }
   ```

A backend push sender (server → FCM) is not yet implemented — Pydantic + endpoints are ready, the dispatcher needs to be added when you're ready to send.

---

## Known limitations

- No liveness detection — a printed photo could fool the verifier. Backend matches a single reference photo with DeepFace `Facenet512`.
- Faqat o'zbek tilida — i18n delegate added but no localized strings file yet. Add `flutter_intl` if you need ru/en in the UI.
- No offline queue — attendance requires network at the moment of check-in.

---

## License

Private — Identify HRD.
