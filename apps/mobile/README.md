# ServoLend mobile

Standalone Flutter project. Use a Flutter SDK with Dart 3.6.2 or newer and an
Android or iOS device configured for the existing Google OAuth client.

```sh
cd apps/mobile
flutter pub get
flutter run
```

The API defaults to `https://servolend-ai.vercel.app`. To use another backend,
pass its device-reachable origin (no `/api` or path) at compile time:

```sh
flutter run --dart-define=API_ORIGIN=https://api.example.com
```

The same flag works with `flutter build apk` and `flutter build ios`. Use HTTPS;
sessions are scoped to the chosen origin. Run `flutter test` from this directory.
