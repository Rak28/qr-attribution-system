import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../services/api_service.dart';
import 'login_screen.dart';

class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key});

  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  final _api = ApiService();
  final _scannerController = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  bool _processing = false;
  _LastResult? _lastResult;

  Future<void> _handleCode(String token) async {
    if (_processing) return;
    setState(() => _processing = true);
    try {
      final result = await _api.redeem(token);
      setState(() {
        _lastResult = _LastResult(
          success: result.success,
          message: result.success
              ? (result.isRepeatVisit ? 'Repeat visit redeemed' : 'New redemption')
              : (result.error ?? 'failed'),
        );
      });
    } catch (e) {
      setState(() {
        _lastResult = _LastResult(success: false, message: e.toString());
      });
    } finally {
      // Small cooldown before next scan accepted
      await Future.delayed(const Duration(seconds: 2));
      if (mounted) setState(() => _processing = false);
    }
  }

  Future<void> _signOut() async {
    await _api.signOut();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  @override
  void dispose() {
    _scannerController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scan QR'),
        backgroundColor: const Color(0xFFC65D3A),
        foregroundColor: Colors.white,
        actions: [
          IconButton(icon: const Icon(Icons.logout), onPressed: _signOut),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            flex: 3,
            child: Stack(
              children: [
                MobileScanner(
                  controller: _scannerController,
                  onDetect: (capture) {
                    final barcodes = capture.barcodes;
                    if (barcodes.isEmpty) return;
                    final code = barcodes.first.rawValue;
                    if (code != null && code.isNotEmpty) _handleCode(code);
                  },
                ),
                if (_processing)
                  Container(
                    color: Colors.black54,
                    child: const Center(
                      child: CircularProgressIndicator(color: Colors.white),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            flex: 1,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              color: _lastResult == null
                  ? Colors.grey.shade100
                  : _lastResult!.success
                      ? Colors.green.shade50
                      : Colors.red.shade50,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    _lastResult == null
                        ? Icons.qr_code_scanner
                        : _lastResult!.success
                            ? Icons.check_circle
                            : Icons.error,
                    size: 48,
                    color: _lastResult == null
                        ? Colors.grey
                        : _lastResult!.success
                            ? Colors.green
                            : Colors.red,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    _lastResult?.message ?? 'Point camera at a QR code',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w500),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LastResult {
  final bool success;
  final String message;
  _LastResult({required this.success, required this.message});
}
