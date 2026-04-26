import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiService {
  // For Android emulator, use 10.0.2.2 instead of localhost
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000',
  );

  Future<String?> _getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('token');
  }

  Future<void> _setToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('token', token);
  }

  Future<void> _setUserName(String name) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_name', name);
  }

  Future<String?> getUserName() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('user_name');
  }

  Future<void> signOut() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    await prefs.remove('user_name');
  }

  Future<bool> isSignedIn() async {
    final token = await _getToken();
    return token != null && token.isNotEmpty;
  }

  Future<LoginResult> login(String email, String password) async {
    final res = await http.post(
      Uri.parse('$baseUrl/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );
    if (res.statusCode != 200) {
      final err = jsonDecode(res.body)['error'] ?? 'login failed';
      throw Exception(err);
    }
    final body = jsonDecode(res.body);
    await _setToken(body['token']);
    await _setUserName(body['user']['name']);
    return LoginResult(
      role: body['user']['role'],
      name: body['user']['name'],
    );
  }

  Future<RedeemResult> redeem(String qrToken, {String? customerFingerprint}) async {
    final token = await _getToken();
    if (token == null) throw Exception('not signed in');

    final res = await http.post(
      Uri.parse('$baseUrl/redemptions/redeem'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({
        'token': qrToken,
        if (customerFingerprint != null) 'customer_fingerprint': customerFingerprint,
      }),
    );

    final body = jsonDecode(res.body);
    if (res.statusCode == 201) {
      return RedeemResult(
        success: true,
        isRepeatVisit: body['is_repeat_visit'] ?? false,
      );
    }
    return RedeemResult(
      success: false,
      error: body['error'] ?? 'redeem failed',
      isRepeatVisit: false,
    );
  }
}

class LoginResult {
  final String role;
  final String name;
  LoginResult({required this.role, required this.name});
}

class RedeemResult {
  final bool success;
  final String? error;
  final bool isRepeatVisit;
  RedeemResult({required this.success, this.error, required this.isRepeatVisit});
}
