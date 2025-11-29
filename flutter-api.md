# Flutter App API Integration Guide

## Overview

This guide provides instructions for connecting a Flutter application to the Stock Inventory Management API server. The server provides a comprehensive REST API for managing products, transactions, users, and dashboard statistics.

## API Server Configuration

The backend server is built with Node.js/Express and PostgreSQL, deployed on Google Cloud Run. The API endpoints are accessible at the following base URL:

**Production URL:** `https://stock-backend-[PROJECT_NUMBER].REGION_ID.run.app`
**Health Check:** `/health`
**API Base Path:** `/api`

## Flutter HTTP Setup

### 1. Dependencies

Add the following dependencies to your `pubspec.yaml`:

```yaml
dependencies:
  flutter:
    sdk: flutter
  http: ^0.14.0 # For making HTTP requests
  flutter_secure_storage: ^9.0.0 # For secure token storage
  shared_preferences: ^2.2.2 # For storing user preferences
  json_annotation: ^4.8.1 # For JSON serialization
  logger: ^2.0.2 # For logging
```

### 2. API Service Class

Create an `api_service.dart` file to handle all API communications:

```dart
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class ApiService {
  static const String baseUrl = 'https://stock-backend-[PROJECT_NUMBER].REGION_ID.run.app'; // Replace with your actual URL
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  
  // Get authentication token from secure storage
  Future<String?> getAuthToken() async {
    return await _storage.read(key: 'auth_token');
  }
  
  // Set authentication token in secure storage
  Future<void> setAuthToken(String token) async {
    await _storage.write(key: 'auth_token', value: token);
  }
  
  // Remove authentication token
  Future<void> removeAuthToken() async {
    await _storage.delete(key: 'auth_token');
  }
  
  // Generic method to make HTTP requests
  Future<http.Response> makeRequest({
    required String endpoint,
    required String method,
    dynamic body,
    bool requiresAuth = true,
  }) async {
    var uri = Uri.parse('$baseUrl$endpoint');
    var headers = <String, String>{
      'Content-Type': 'application/json',
    };
    
    // Add authorization header if required
    if (requiresAuth) {
      String? token = await getAuthToken();
      if (token != null) {
        headers['Authorization'] = 'Bearer $token';
      }
    }
    
    http.Response response;
    
    switch (method.toUpperCase()) {
      case 'GET':
        response = await http.get(uri, headers: headers);
        break;
      case 'POST':
        response = await http.post(uri, headers: headers, body: jsonEncode(body));
        break;
      case 'PUT':
        response = await http.put(uri, headers: headers, body: jsonEncode(body));
        break;
      case 'DELETE':
        response = await http.delete(uri, headers: headers);
        break;
      default:
        throw Exception('Unsupported HTTP method: $method');
    }
    
    return response;
  }
  
  // Health check endpoint
  Future<bool> checkHealth() async {
    try {
      var response = await http.get(Uri.parse('$baseUrl/health'));
      return response.statusCode == 200;
    } catch (e) {
      print('Health check failed: $e');
      return false;
    }
  }
}
```

### 3. Data Models

Create model classes for the data structures used in the API:

#### Product Model (`models/product.dart`)

```dart
class Product {
  final int id;
  final String name;
  final String category;
  final double price;
  final int currentStock;
  final int minStock;
  final String description;
  final String? imageUrl;
  final int? createdBy;
  final DateTime createdAt;
  final DateTime updatedAt;

  Product({
    required this.id,
    required this.name,
    required this.category,
    required this.price,
    required this.currentStock,
    required this.minStock,
    required this.description,
    this.imageUrl,
    this.createdBy,
    required this.createdAt,
    required this.updatedAt,
  });

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      id: json['id'] ?? 0,
      name: json['name'] ?? '',
      category: json['category'] ?? '',
      price: (json['price'] ?? 0).toDouble(),
      currentStock: json['currentStock'] ?? json['current_stock'] ?? 0,
      minStock: json['minStock'] ?? json['min_stock'] ?? 0,
      description: json['description'] ?? '',
      imageUrl: json['imageUrl'] ?? json['image_url'],
      createdBy: json['createdBy'] ?? json['created_by'],
      createdAt: DateTime.parse(json['createdAt'] ?? json['created_at'] ?? DateTime.now().toIso8601String()),
      updatedAt: DateTime.parse(json['updatedAt'] ?? json['updated_at'] ?? DateTime.now().toIso8601String()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'category': category,
      'price': price,
      'currentStock': currentStock,
      'minStock': minStock,
      'description': description,
      'imageUrl': imageUrl,
      'createdBy': createdBy,
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
    };
  }
}
```

#### Transaction Model (`models/transaction.dart`)

```dart
class StockTransaction {
  final int id;
  final int productId;
  final String productName;
  final String type;
  final int quantity;
  final String notes;
  final String userName;
  final DateTime date;
  final int balanceBefore;
  final int balanceAfter;
  final int? currentStock;
  final String? imageUrl;

  StockTransaction({
    required this.id,
    required this.productId,
    required this.productName,
    required this.type,
    required this.quantity,
    required this.notes,
    required this.userName,
    required this.date,
    required this.balanceBefore,
    required this.balanceAfter,
    this.currentStock,
    this.imageUrl,
  });

  factory StockTransaction.fromJson(Map<String, dynamic> json) {
    return StockTransaction(
      id: json['id'] ?? 0,
      productId: json['productId'] ?? json['product_id'] ?? 0,
      productName: json['productName'] ?? json['product_name'] ?? '',
      type: json['type'] ?? '',
      quantity: json['quantity'] ?? 0,
      notes: json['notes'] ?? '',
      userName: json['userName'] ?? json['user_name'] ?? '',
      date: DateTime.parse(json['date'] ?? DateTime.now().toIso8601String()),
      balanceBefore: json['balanceBefore'] ?? 0,
      balanceAfter: json['balanceAfter'] ?? 0,
      currentStock: json['currentStock'],
      imageUrl: json['imageUrl'] ?? json['image_url'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'productId': productId,
      'productName': productName,
      'type': type,
      'quantity': quantity,
      'notes': notes,
      'userName': userName,
      'date': date.toIso8601String(),
      'balanceBefore': balanceBefore,
      'balanceAfter': balanceAfter,
      'currentStock': currentStock,
      'imageUrl': imageUrl,
    };
  }
}
```

#### User Model (`models/user.dart`)

```dart
class User {
  final int id;
  final String name;
  final String email;
  final String role;
  final DateTime createdAt;

  User({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.createdAt,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'] ?? 0,
      name: json['name'] ?? '',
      email: json['email'] ?? '',
      role: json['role'] ?? '',
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      'role': role,
      'created_at': createdAt.toIso8601String(),
    };
  }
}
```

#### Authentication Response Model (`models/auth_response.dart`)

```dart
class AuthResponse {
  final String token;
  final User user;

  AuthResponse({
    required this.token,
    required this.user,
  });

  factory AuthResponse.fromJson(Map<String, dynamic> json) {
    return AuthResponse(
      token: json['token'] ?? '',
      user: User.fromJson(json['user'] ?? {}),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'token': token,
      'user': user.toJson(),
    };
  }
}
```

#### Dashboard Stats Model (`models/dashboard_stats.dart`)

```dart
class DashboardStats {
  final int totalProducts;
  final double totalStockValue;
  final int lowStockItems;
  final List<StockTransaction> recentTransactions;

  DashboardStats({
    required this.totalProducts,
    required this.totalStockValue,
    required this.lowStockItems,
    required this.recentTransactions,
  });

  factory DashboardStats.fromJson(Map<String, dynamic> json) {
    List<StockTransaction> transactions = [];
    if (json['recentTransactions'] != null) {
      transactions = List<StockTransaction>.from(
        json['recentTransactions'].map((x) => StockTransaction.fromJson(x)),
      );
    }

    return DashboardStats(
      totalProducts: json['totalProducts'] ?? 0,
      totalStockValue: (json['totalStockValue'] ?? 0).toDouble(),
      lowStockItems: json['lowStockItems'] ?? 0,
      recentTransactions: transactions,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalProducts': totalProducts,
      'totalStockValue': totalStockValue,
      'lowStockItems': lowStockItems,
      'recentTransactions': recentTransactions.map((x) => x.toJson()).toList(),
    };
  }
}
```

## Missing Models

#### Auth Service (`services/auth_service.dart`)

```dart
import 'package:flutter/foundation.dart';
import 'package:provider/provider.dart';
import 'api_service.dart';
import 'models/user.dart';

class AuthService extends ChangeNotifier {
  bool _isAuthenticated = false;
  bool _isLoading = true;
  User? _currentUser;

  bool get isAuthenticated => _isAuthenticated;
  bool get isLoading => _isLoading;
  User? get currentUser => _currentUser;

  AuthService() {
    checkAuthStatus();
  }

  Future<void> checkAuthStatus() async {
    try {
      final apiService = ApiService();
      final user = await apiService.getCurrentUser();
      _isAuthenticated = true;
      _currentUser = user;
    } catch (e) {
      _isAuthenticated = false;
      _currentUser = null;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> login(String username, String password) async {
    try {
      _isLoading = true;
      notifyListeners();

      final apiService = ApiService();
      final authResponse = await apiService.login(username, password);

      _isAuthenticated = true;
      _currentUser = authResponse.user;
      _isLoading = false;

      notifyListeners();
      return true;
    } catch (e) {
      _isLoading = false;
      notifyListeners();
      rethrow;
    }
  }

  Future<void> logout() async {
    try {
      final apiService = ApiService();
      await apiService.logout();

      _isAuthenticated = false;
      _currentUser = null;
      notifyListeners();
    } catch (e) {
      print('Logout error: $e');
    }
  }
}
```

#### Custom Widgets (`widgets/custom_widgets.dart`)

```dart
import 'package:flutter/material.dart';

class CustomCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final Color? color;
  final double borderRadius;
  final VoidCallback? onTap;

  const CustomCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color,
    this.borderRadius = 12,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 4,
      color: color ?? Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(borderRadius),
        child: InkWell(
          borderRadius: BorderRadius.circular(borderRadius),
          onTap: onTap,
          child: Padding(
            padding: padding,
            child: child,
          ),
        ),
      ),
    );
  }
}

class CustomButton extends StatelessWidget {
  final String text;
  final VoidCallback onPressed;
  final bool isLoading;
  final Color? backgroundColor;
  final Color? textColor;
  final double borderRadius;

  const CustomButton({
    super.key,
    required this.text,
    required this.onPressed,
    this.isLoading = false,
    this.backgroundColor,
    this.textColor,
    this.borderRadius = 12,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 50,
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: backgroundColor ?? Theme.of(context).primaryColor,
          foregroundColor: textColor ?? Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(borderRadius),
          ),
        ),
        child: isLoading
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  color: Colors.white,
                  strokeWidth: 2,
                ),
              )
            : Text(
                text,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                ),
              ),
      ),
    );
  }
}

class CustomTextField extends StatelessWidget {
  final String label;
  final String? hintText;
  final TextEditingController? controller;
  final bool obscureText;
  final Widget? prefixIcon;
  final Widget? suffixIcon;
  final String? Function(String?)? validator;

  const CustomTextField({
    super.key,
    required this.label,
    this.hintText,
    this.controller,
    this.obscureText = false,
    this.prefixIcon,
    this.suffixIcon,
    this.validator,
  });

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: controller,
      obscureText: obscureText,
      decoration: InputDecoration(
        labelText: label,
        hintText: hintText,
        prefixIcon: prefixIcon,
        suffixIcon: suffixIcon,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        filled: true,
        fillColor: Colors.grey[50],
      ),
      validator: validator,
    );
  }
}
```

#### Custom App Bar (`widgets/custom_app_bar.dart`)

```dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/auth_service.dart';

class CustomAppBar extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final List<Widget>? actions;

  const CustomAppBar({
    super.key,
    required this.title,
    this.actions,
  });

  @override
  Widget build(BuildContext context) {
    return AppBar(
      title: Text(title),
      backgroundColor: Theme.of(context).primaryColor,
      foregroundColor: Colors.white,
      elevation: 0,
      actions: actions,
    );
  }

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);
}

class CustomPopupMenuButton extends StatelessWidget {
  final AuthService? authService;

  const CustomPopupMenuButton({
    super.key,
    this.authService,
  });

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton(
      icon: const Icon(Icons.more_vert),
      onSelected: (value) {
        if (value == 'logout' && authService != null) {
          _confirmLogout(context, authService);
        }
      },
      itemBuilder: (context) => [
        const PopupMenuItem(
          value: 'logout',
          child: Row(
            children: [
              Icon(Icons.logout, size: 20),
              SizedBox(width: 8),
              Text('Logout'),
            ],
          ),
        ),
      ],
    );
  }

  void _confirmLogout(BuildContext context, AuthService authService) {
    showDialog(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          title: const Text('Confirm Logout'),
          content: const Text('Are you sure you want to logout?'),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(context).pop(); // Close dialog
              },
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () async {
                Navigator.of(context).pop(); // Close dialog
                await authService.logout();
                if (context.mounted) {
                  // Navigate back to login screen
                  Navigator.of(context).pushReplacementNamed('/login');
                }
              },
              style: TextButton.styleFrom(
                foregroundColor: Colors.red,
              ),
              child: const Text('Logout'),
            ),
          ],
        );
      },
    );
  }
}
```

### 4. API Service Implementation

Create specific methods for each API endpoint:

#### Product API Methods

```dart
// In ApiService class
Future<List<Product>> getProducts() async {
  try {
    var response = await makeRequest(
      endpoint: '/api/products',
      method: 'GET',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      List<dynamic> data = json.decode(response.body);
      return data.map((json) => Product.fromJson(json)).toList();
    } else {
      throw Exception('Failed to load products: ${response.statusCode}');
    }
  } catch (e) {
    print('Error fetching products: $e');
    rethrow;
  }
}

Future<Product> addProduct(Product product) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/products',
      method: 'POST',
      body: {
        'name': product.name,
        'category': product.category,
        'price': product.price,
        'currentStock': product.currentStock,
        'minStock': product.minStock,
        'description': product.description,
        'imageUrl': product.imageUrl,
        'createdBy': product.createdBy,
      },
      requiresAuth: true,
    );

    if (response.statusCode == 201) {
      return Product.fromJson(json.decode(response.body));
    } else {
      throw Exception('Failed to add product: ${response.statusCode}');
    }
  } catch (e) {
    print('Error adding product: $e');
    rethrow;
  }
}

Future<Product> updateProduct(Product product) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/products/${product.id}',
      method: 'PUT',
      body: {
        'name': product.name,
        'category': product.category,
        'minStock': product.minStock,
        'description': product.description,
        'imageUrl': product.imageUrl,
      },
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      return Product.fromJson(json.decode(response.body));
    } else {
      throw Exception('Failed to update product: ${response.statusCode}');
    }
  } catch (e) {
    print('Error updating product: $e');
    rethrow;
  }
}

Future<void> deleteProduct(int id) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/products/$id',
      method: 'DELETE',
      requiresAuth: true,
    );

    if (response.statusCode != 200) {
      throw Exception('Failed to delete product: ${response.statusCode}');
    }
  } catch (e) {
    print('Error deleting product: $e');
    rethrow;
  }
}
```

#### Transaction API Methods

```dart
// In ApiService class
Future<List<StockTransaction>> getTransactions() async {
  try {
    var response = await makeRequest(
      endpoint: '/api/transactions',
      method: 'GET',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      List<dynamic> data = json.decode(response.body);
      return data.map((json) => StockTransaction.fromJson(json)).toList();
    } else {
      throw Exception('Failed to load transactions: ${response.statusCode}');
    }
  } catch (e) {
    print('Error fetching transactions: $e');
    rethrow;
  }
}

Future<StockTransaction> processStockTransaction({
  required int productId,
  required String type,
  required int quantity,
  required String notes,
  required String userName,
}) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/transactions',
      method: 'POST',
      body: {
        'productId': productId,
        'type': type,
        'quantity': quantity,
        'notes': notes,
        'userName': userName,
      },
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      return StockTransaction.fromJson(json.decode(response.body));
    } else {
      throw Exception('Failed to process transaction: ${response.statusCode}');
    }
  } catch (e) {
    print('Error processing transaction: $e');
    rethrow;
  }
}
```

#### Dashboard API Methods

```dart
// In ApiService class
Future<DashboardStats> getDashboardStats() async {
  try {
    var response = await makeRequest(
      endpoint: '/api/stats',
      method: 'GET',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      return DashboardStats.fromJson(json.decode(response.body));
    } else {
      throw Exception('Failed to load dashboard stats: ${response.statusCode}');
    }
  } catch (e) {
    print('Error fetching dashboard stats: $e');
    rethrow;
  }
}
```

#### Authentication API Methods

```dart
// In ApiService class
Future<AuthResponse> login(String username, String password) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/login',
      method: 'POST',
      body: {
        'username': username,
        'password': password,
      },
      requiresAuth: false,
    );

    if (response.statusCode == 200) {
      var authResponse = AuthResponse.fromJson(json.decode(response.body));
      // Store the token for future requests
      await setAuthToken(authResponse.token);
      return authResponse;
    } else {
      var errorData = json.decode(response.body);
      throw Exception(errorData['error'] ?? 'Login failed');
    }
  } catch (e) {
    print('Login error: $e');
    rethrow;
  }
}

Future<User> getCurrentUser() async {
  try {
    var response = await makeRequest(
      endpoint: '/api/me',
      method: 'GET',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      return User.fromJson(json.decode(response.body));
    } else if (response.statusCode == 401) {
      // Token might have expired
      await removeAuthToken();
      throw Exception('Authentication token expired');
    } else {
      throw Exception('Failed to get current user: ${response.statusCode}');
    }
  } catch (e) {
    print('Get current user error: $e');
    rethrow;
  }
}

Future<void> logout() async {
  // Remove the stored token
  await removeAuthToken();
}
```

#### User Management API Methods

```dart
// In ApiService class
Future<List<User>> getUsers() async {
  try {
    var response = await makeRequest(
      endpoint: '/api/users',
      method: 'GET',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      List<dynamic> data = json.decode(response.body);
      return data.map((json) => User.fromJson(json)).toList();
    } else if (response.statusCode == 401 || response.statusCode == 403) {
      throw Exception('Authentication required. Admin access required.');
    } else {
      throw Exception('Failed to load users: ${response.statusCode}');
    }
  } catch (e) {
    print('Error fetching users: $e');
    rethrow;
  }
}

Future<User> addUser({
  required String name,
  required String email,
  required String password,
  String role = 'user',
}) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/users',
      method: 'POST',
      body: {
        'name': name,
        'email': email,
        'password': password,
        'role': role,
      },
      requiresAuth: true,
    );

    if (response.statusCode == 201) {
      return User.fromJson(json.decode(response.body));
    } else if (response.statusCode == 401 || response.statusCode == 403) {
      throw Exception('Permission denied. Admin access required.');
    } else {
      var errorData = json.decode(response.body);
      throw Exception(errorData['error'] ?? 'Failed to add user');
    }
  } catch (e) {
    print('Error adding user: $e');
    rethrow;
  }
}

Future<User> updateUser(User user) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/users/${user.id}',
      method: 'PUT',
      body: {
        'name': user.name,
        'email': user.email,
        'role': user.role,
      },
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      return User.fromJson(json.decode(response.body));
    } else if (response.statusCode == 401 || response.statusCode == 403) {
      throw Exception('Permission denied. Admin access required.');
    } else {
      var errorData = json.decode(response.body);
      throw Exception(errorData['error'] ?? 'Failed to update user');
    }
  } catch (e) {
    print('Error updating user: $e');
    rethrow;
  }
}

Future<void> deleteUser(int id) async {
  try {
    var response = await makeRequest(
      endpoint: '/api/users/$id',
      method: 'DELETE',
      requiresAuth: true,
    );

    if (response.statusCode == 200) {
      // Success
    } else if (response.statusCode == 401 || response.statusCode == 403) {
      throw Exception('Permission denied. Admin access required.');
    } else {
      var errorData = json.decode(response.body);
      throw Exception(errorData['error'] ?? 'Failed to delete user');
    }
  } catch (e) {
    print('Error deleting user: $e');
    rethrow;
  }
}
```

### 5. Using the API Service in Flutter

Here's an example of how to use the API service in your Flutter application:

```dart
import 'package:flutter/material.dart';
import 'api_service.dart';
import 'models/product.dart';

class ProductProvider with ChangeNotifier {
  final ApiService _apiService = ApiService();
  List<Product> _products = [];
  bool _isLoading = false;

  List<Product> get products => _products;
  bool get isLoading => _isLoading;

  Future<void> loadProducts() async {
    _isLoading = true;
    notifyListeners();
    
    try {
      _products = await _apiService.getProducts();
      _isLoading = false;
      notifyListeners();
    } catch (e) {
      _isLoading = false;
      notifyListeners();
      throw e;
    }
  }

  Future<void> addProduct(Product product) async {
    try {
      Product newProduct = await _apiService.addProduct(product);
      _products.insert(0, newProduct);
      notifyListeners();
    } catch (e) {
      throw e;
    }
  }

  Future<void> updateProduct(Product product) async {
    try {
      Product updatedProduct = await _apiService.updateProduct(product);
      int index = _products.indexWhere((p) => p.id == updatedProduct.id);
      if (index != -1) {
        _products[index] = updatedProduct;
        notifyListeners();
      }
    } catch (e) {
      throw e;
    }
  }

  Future<void> deleteProduct(int id) async {
    try {
      await _apiService.deleteProduct(id);
      _products.removeWhere((p) => p.id == id);
      notifyListeners();
    } catch (e) {
      throw e;
    }
  }
}
```

### 6. Error Handling and Best Practices

- Always handle errors appropriately and provide user feedback
- Use secure storage for sensitive information like authentication tokens
- Implement proper loading states in the UI
- Handle network connectivity issues gracefully
- Validate input data before sending requests
- Implement token refresh mechanisms for expired tokens

### 7. Environment Configuration

For different environments (development, staging, production), create a configuration class:

```dart
class AppConfig {
  static String get baseUrl {
    // You can use different URLs based on build flavor or environment
    String? envBaseUrl = const String.fromEnvironment('API_BASE_URL');
    if (envBaseUrl != null && envBaseUrl.isNotEmpty) {
      return envBaseUrl;
    }
    
    // Default to production URL
    return 'https://stock-backend-[PROJECT_NUMBER].REGION_ID.run.app';
  }
  
  static bool get isDebugMode {
    return const bool.fromEnvironment('DEBUG', defaultValue: false);
  }
}
```

## Common API Endpoints Summary

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/health` | GET | Server health check | No |
| `/api/products` | GET | Get all products | Yes |
| `/api/products` | POST | Add a new product | Yes |
| `/api/products/{id}` | PUT | Update a product | Yes |
| `/api/products/{id}` | DELETE | Delete a product | Yes |
| `/api/transactions` | GET | Get all stock transactions | Yes |
| `/api/transactions` | POST | Process a stock transaction | Yes |
| `/api/stats` | GET | Get dashboard statistics | Yes |
| `/api/login` | POST | Authenticate user | No |
| `/api/me` | GET | Get current user info | Yes |
| `/api/users` | GET | Get all users (admin) | Yes |
| `/api/users` | POST | Add a new user (admin) | Yes |
| `/api/users/{id}` | PUT | Update a user (admin) | Yes |
| `/api/users/{id}` | DELETE | Delete a user (admin) | Yes |

## Security Considerations

- Always use HTTPS for API communication
- Store authentication tokens securely using FlutterSecureStorage
- Implement proper error handling to avoid exposing sensitive information
- Validate all input on the client side before sending to the server
- Implement token refresh mechanisms for long-running applications