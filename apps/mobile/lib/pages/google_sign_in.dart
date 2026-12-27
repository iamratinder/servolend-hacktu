import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:servolend_ai/helpers/fetch.dart';

class GoogleSignInScreen extends StatefulWidget {
  const GoogleSignInScreen({super.key});

  @override
  State<GoogleSignInScreen> createState() => _GoogleSignInScreenState();
}

class _GoogleSignInScreenState extends State<GoogleSignInScreen>
    with SingleTickerProviderStateMixin {
  bool _signingIn = false;
  late AnimationController _controller;
  late Animation<Color?> _colorAnimation;

  @override
  void initState() {
    super.initState();
    getLoginState();

    _controller = AnimationController(
      duration: const Duration(seconds: 2),
      vsync: this,
    )..repeat(reverse: true);

    _colorAnimation = ColorTween(
      begin: Colors.blue[300],
      end: Colors.blue[900],
    ).animate(_controller);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> getLoginState() async {
    final response = await fetch("auth/status", {}, "GET");
    if (mounted && !_signingIn && response?['user'] is Map<String, dynamic>) {
      Navigator.pushNamedAndRemoveUntil(context, '/home', (_) => false);
    }
  }

  Future<void> signInWithGoogle() async {
    setState(() => _signingIn = true);
    try {
      final googleSignIn = GoogleSignIn(
        serverClientId:
            "1050145168673-pglcbe7c6but4tb4r2u2bdkflmp8km9i.apps.googleusercontent.com",
      );
      final googleUser = await googleSignIn.signIn();
      if (googleUser == null) return;
      final idToken = (await googleUser.authentication).idToken;
      if (idToken != null && idToken.isNotEmpty) {
        final response = await fetch("auth/google", {"credential": idToken}, "POST");
        if (!mounted) return;
        if (response?['user'] is Map<String, dynamic>) {
          Navigator.pushNamedAndRemoveUntil(context, '/home', (_) => false);
          return;
        }
      }
    } on Exception {
      // Provider errors can contain account data. Show only a generic message.
    } finally {
      if (mounted) setState(() => _signingIn = false);
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text("Sign-in failed. Please try again.")),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AnimatedBuilder(
        animation: _controller,
        builder: (context, child) {
          return Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  _colorAnimation.value!,
                  Colors.blue[100]!,
                ],
              ),
            ),
            child: child,
          );
        },
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const SizedBox(height: 48),
              const Text(
                'ServoLend.ai',
                style: TextStyle(
                  fontSize: 40,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 40),
              const Text(
                'For all your AI loan lending needs',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 48),
              Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 24, vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                    elevation: 1,
                  ),
                  onPressed: _signingIn ? null : signInWithGoogle,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.asset(
                        'assets/google_icon.png',
                        height: 24,
                      ),
                      const SizedBox(width: 12),
                      const Text(
                        'Continue with Google',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                          color: Colors.black,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
