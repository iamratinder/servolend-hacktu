import 'package:flutter/material.dart';
import 'package:servolend_ai/components/my_drawer.dart';
import 'package:servolend_ai/components/my_textfield.dart';
import 'package:servolend_ai/helpers/fetch.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  Map<String, dynamic>? profile;
  bool isEditing = false;
  bool isSaving = false;
  final TextEditingController fullNameController = TextEditingController();
  final TextEditingController emailController = TextEditingController();
  final TextEditingController phoneController = TextEditingController();
  final TextEditingController addressController = TextEditingController();
  final TextEditingController occupationController = TextEditingController();
  final TextEditingController employerController = TextEditingController();
  final TextEditingController incomeController = TextEditingController();
  final TextEditingController creditScoreController = TextEditingController();

  @override
  void initState() {
    super.initState();
    retrieveData();
  }

  Future<void> retrieveData() async {
    final response = await fetch("user/profile", {}, "GET");
    if (!mounted) return;
    if (response == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text("Could not load your profile."),
          action: SnackBarAction(label: "Retry", onPressed: retrieveData),
        ),
      );
      return;
    }
    _showProfile(response);
  }

  void _showProfile(Map<String, dynamic> response) {
    setState(() {
      profile = response;
      isEditing = false;
    });
    fullNameController.text = response['name']?.toString() ?? "";
    emailController.text = response['email']?.toString() ?? "";
    creditScoreController.text = response['creditScore']?.toString() ?? "";
    phoneController.text = response['phone']?.toString() ?? "";
    addressController.text = response['address']?.toString() ?? "";
    occupationController.text = response['occupation']?.toString() ?? "";
    employerController.text = response['employerName']?.toString() ?? "";
    incomeController.text = response['monthlyIncome']?.toString() ?? "";
  }

  Future<void> saveNewData() async {
    setState(() => isSaving = true);
    final response = await fetch(
      "user/profile",
      {
        "name": fullNameController.text,
        "phone": phoneController.text,
        "address": addressController.text,
        "occupation": occupationController.text,
        "employerName": employerController.text,
        "monthlyIncome": incomeController.text,
        "creditScore": creditScoreController.text,
        "preferredLanguage": "English",
        "communicationPreferences": [],
      },
      "PUT",
    );
    if (!mounted) return;
    setState(() => isSaving = false);
    if (response == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text("Could not save your profile. Try again.")),
      );
      return;
    }
    _showProfile(response);
  }

  @override
  Widget build(BuildContext context) {
    final incomplete = profile?['profileStatus'] != "complete";
    final picture = profile?['picture'];
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          "Servolend.ai",
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w500),
        ),
        centerTitle: true,
        backgroundColor: const Color(0xFF2c5cf2),
      ),
      body: Center(
        child: SingleChildScrollView(
          physics: BouncingScrollPhysics(),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              const SizedBox(height: 40),
              if (picture is String && picture.isNotEmpty)
                CircleAvatar(
                  backgroundImage: NetworkImage(picture),
                  radius: 70,
                ),
              const SizedBox(height: 20),
              if (profile != null)
                Text(
                  "Welcome ${profile!['name'] ?? ""}!",
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    color: Colors.blueAccent,
                  ),
                ),
              const SizedBox(height: 20),
              if (profile != null && profile!.isNotEmpty)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: incomplete ? Color(0xFFfdf9c8) : Color(0xFFe2fbe8),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    (incomplete ? "Profile Incomplete" : "Profile Complete"),
                    style: TextStyle(
                      color: incomplete ? Color(0xFFc68a08) : Color(0xFF3ea34b),
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.all(16.0),
                child: Container(
                  padding: const EdgeInsets.all(16.0),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.grey.withAlpha((0.2 * 255).toInt()),
                        spreadRadius: 2,
                        blurRadius: 5,
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            "Personal Information",
                            style: TextStyle(
                                fontSize: 20, fontWeight: FontWeight.bold),
                          ),
                          IconButton(
                            icon: Icon(isEditing ? Icons.check : Icons.edit),
                            onPressed: profile == null || isSaving
                                ? null
                                : isEditing
                                    ? saveNewData
                                    : () => setState(() => isEditing = true),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      ListView(
                        shrinkWrap: true,
                        physics: NeverScrollableScrollPhysics(),
                        children: [
                          MyTextfield(
                            hintText: "Full Name",
                            enabled: false,
                            controller: fullNameController,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Email Address",
                            enabled: false,
                            controller: emailController,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Phone Number",
                            controller: phoneController,
                            enabled: isEditing,
                            inputType: TextInputType.phone,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Address",
                            controller: addressController,
                            enabled: isEditing,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Occupation",
                            controller: occupationController,
                            enabled: isEditing,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Employer Name",
                            controller: employerController,
                            enabled: isEditing,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Monthly Income",
                            inputType: TextInputType.number,
                            enabled: isEditing,
                            controller: incomeController,
                            onChanged: (v) {},
                          ),
                          MyTextfield(
                            hintText: "Credit Score",
                            inputType: TextInputType.number,
                            enabled: isEditing,
                            controller: creditScoreController,
                            onChanged: (v) {},
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      drawer: MyDrawer(),
    );
  }
}
