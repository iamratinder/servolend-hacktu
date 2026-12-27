import 'package:flutter/material.dart';
import 'package:servolend_ai/helpers/fetch.dart';

class MyDrawer extends StatelessWidget {
  const MyDrawer({super.key});

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: Colors.grey.shade200,
      child: Column(
        children: <Widget>[
          DrawerHeader(
            decoration: BoxDecoration(
                // color: Colors.blue,
                ),
            child: Center(
              child: Text(
                'ServoLend Dashboard',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ),
          ListTile(
            leading: Icon(Icons.home),
            title: Text('Home'),
            onTap: () {
              Navigator.pushNamed(context, '/home');
            },
          ),
          ListTile(
            leading: Icon(Icons.attach_money),
            title: Text('Apply for Loan'),
            onTap: () {
              Navigator.pushNamed(context, '/apply_for_loan');
            },
          ),
          Spacer(),
          ListTile(
            leading: Icon(Icons.logout),
            title: Text('Logout'),
            onTap: () async {
              final response = await fetch("auth/logout", {}, "POST");
              if (!context.mounted) return;
              if (response == null) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text("Signed out on this device only.")),
                );
              }
              Navigator.pushNamedAndRemoveUntil(context, '/', (_) => false);
            },
          ),
        ],
      ),
    );
  }
}
