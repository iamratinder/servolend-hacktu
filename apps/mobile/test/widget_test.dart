import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:servolend_ai/helpers/fetch.dart';
import 'package:servolend_ai/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({
      'cookies:https://other.example': '{"token":"other"}',
    });
  });

  testWidgets('Unauthenticated startup stays on the Google sign-in screen',
      (tester) async {
    await http.runWithClient(() async {
      await tester.pumpWidget(const MyApp());
      await tester.pump();
      expect(find.text('Continue with Google'), findsOneWidget);
    }, () => MockClient((request) async {
      expect(request.url.path, '/api/auth/status');
      expect(request.headers['cookie'], isNull);
      return http.Response('{"error":"Not authenticated"}', 401);
    }));
  });

  test('Only the session cookie is replayed, even when logout fails', () async {
    final origin = Uri.parse(apiOrigin).origin;
    final prefs = await SharedPreferences.getInstance();
    await http.runWithClient(() async {
      expect(await fetch('auth/google', {'credential': 'test'}, 'POST'), isNotNull);
      expect(await fetch('user/profile', {}, 'GET'), isNotNull);
      expect(await fetch('auth/logout', {}, 'POST'), isNull);
      expect(prefs.containsKey('cookies:$origin'), isFalse);
      expect(prefs.containsKey('cookies:https://other.example'), isTrue);
    }, () => MockClient((request) async {
      expect(request.url.origin, origin);
      expect(request.followRedirects, isFalse);
      if (request.url.path == '/api/auth/google') {
        expect(request.headers['cookie'], isNull);
        return http.Response('{"user":{"name":"Test"}}', 200, headers: {
          'set-cookie': 'other=ignored; Expires=Wed, 01 Jan 2031 00:00:00 GMT, '
              'token=sample==; Max-Age=3600; Path=/; HttpOnly',
        });
      }
      expect(request.headers['cookie'], 'token=sample==');
      if (request.url.path == '/api/auth/logout') {
        throw http.ClientException('offline');
      }
      return http.Response('{"name":"Test"}', 200);
    }));
  });

  test('Malformed and null API responses are recoverable', () async {
    for (final body in ['null', '[]', 'not json', '{"error":"failed"}']) {
      final result = await http.runWithClient(
        () => fetch('user/predict', {}, 'POST'),
        () => MockClient((_) async => http.Response(body, 200)),
      );
      expect(result, isNull);
    }
  });
}
