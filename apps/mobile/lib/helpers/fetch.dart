import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const apiOrigin = String.fromEnvironment(
  'API_ORIGIN',
  defaultValue: 'https://servolend-ai.vercel.app',
);

Future<Map<String, dynamic>?> fetch(
  String path,
  Map<String, dynamic> jsonData,
  String method,
) async {
  final client = http.Client();
  try {
    final origin = Uri.parse(apiOrigin);
    if (!['https', 'http'].contains(origin.scheme) ||
        origin.host.isEmpty ||
        origin.userInfo.isNotEmpty ||
        (origin.path.isNotEmpty && origin.path != '/') ||
        origin.hasQuery ||
        origin.hasFragment) {
      return null;
    }
    final verb = method.toUpperCase();
    final uri = origin.replace(
      path: '/api/$path',
      queryParameters: verb == 'GET' && jsonData.isNotEmpty
          ? jsonData.map((key, value) => MapEntry(key, value.toString()))
          : null,
    );
    final request = http.Request(verb, uri)
      ..followRedirects = false
      ..headers['Content-Type'] = 'application/json';
    if (verb != 'GET') request.body = jsonEncode(jsonData);

    final prefs = await SharedPreferences.getInstance();
    final cookieKey = 'cookies:${uri.origin}';
    // Keep the outgoing cookie for logout, but sign out locally even offline.
    final stored = prefs.getString(cookieKey);
    if (path == 'auth/logout') {
      await prefs.remove(cookieKey);
      await prefs.remove('account');
    }
    if (stored != null && path != 'auth/google') {
      final cookies = jsonDecode(stored);
      if (cookies is Map && cookies['token'] is String) {
        final expiry = cookies['expiresAt'];
        if (expiry is int && expiry <= DateTime.now().millisecondsSinceEpoch) {
          await prefs.remove(cookieKey);
        } else {
          request.headers['Cookie'] = 'token=${cookies['token']}';
        }
      }
    }

    final response = await client
        .send(request)
        .then(http.Response.fromStream)
        .timeout(Duration(seconds: path == 'user/predict' ? 160 : 20));
    if (response.statusCode == 401 && prefs.getString(cookieKey) == stored) {
      await prefs.remove(cookieKey);
    }
    if (response.statusCode < 200 || response.statusCode >= 300) return null;
    final data = jsonDecode(utf8.decode(response.bodyBytes));
    if (data is! Map<String, dynamic> || data.isEmpty || data['error'] != null) {
      return null;
    }
    if (path == 'auth/google') {
      // Only persist the API's root session cookie. Expires can contain a comma.
      final header = response.headers['set-cookie'] ?? '';
      final cookie = RegExp(r'(?:^|,)\s*token=([^;,\s]+)([^,]*)')
          .firstMatch(header);
      if (cookie == null || data['user'] is! Map<String, dynamic>) return null;
      final maxAge = RegExp(r';\s*Max-Age=(-?\d+)', caseSensitive: false)
          .firstMatch(cookie[2]!)?[1];
      final seconds = int.tryParse(maxAge ?? '');
      if (seconds != null && seconds <= 0) return null;
      await prefs.setString(cookieKey, jsonEncode({
        'token': cookie[1],
        if (seconds != null)
          'expiresAt': DateTime.now().millisecondsSinceEpoch + seconds * 1000,
      }));
    }
    return data;
  } on Exception {
    // Transport errors, timeouts and malformed responses are recoverable.
    return null;
  } finally {
    client.close();
  }
}
