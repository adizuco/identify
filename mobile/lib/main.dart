import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';
import 'l10n/app_l10n.dart';
import 'providers/auth_provider.dart';
import 'providers/language_provider.dart';
import 'screens/splash_screen.dart';
import 'services/location_service.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('uz', null);
  await initializeDateFormatting('ru', null);
  await initializeDateFormatting('en', null);
  await LocationService.init();
  runApp(const FaceIdHrdApp());
}

class FaceIdHrdApp extends StatelessWidget {
  const FaceIdHrdApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider(create: (_) => LanguageProvider()..load()),
      ],
      child: Consumer<LanguageProvider>(
        builder: (_, lp, __) => MaterialApp(
          title: 'FaceID HRD',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light(),
          themeMode: ThemeMode.light,
          localizationsDelegates: const [
            L.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
          ],
          supportedLocales: L.supportedLocales,
          locale: lp.locale,
          builder: (context, child) {
            // Clamp system text scaling so the layout never collapses or
            // overflows on devices with very large or very small system fonts.
            final mq = MediaQuery.of(context);
            final clamped = mq.textScaler.clamp(minScaleFactor: 0.9, maxScaleFactor: 1.15);
            return MediaQuery(
              data: mq.copyWith(textScaler: clamped),
              child: child ?? const SizedBox.shrink(),
            );
          },
          home: const SplashScreen(),
        ),
      ),
    );
  }
}
