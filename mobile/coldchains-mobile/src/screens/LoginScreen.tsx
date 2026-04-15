import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../services/api';
import { authService } from '../services/authService';
import { THEME } from '../config';

const LoginScreen = ({ onLogin }: any) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password) {
      Alert.alert('Error', 'Please enter both username and password');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/login', {
        username: trimmedUsername,
        password,
      });

      console.log('Login response:', response.data);

      if (response.data?.ok) {
        const role = String(response.data.role || '').toLowerCase();

        if (role === 'driver') {
          const token = response.data.token;
          if (!token) {
            console.error('No token in response:', response.data);
            Alert.alert('Login Failed', 'No authentication token received from server');
            setLoading(false);
            return;
          }
          const loggedInUsername = response.data.username || trimmedUsername;
          await authService.setToken(token);
          await authService.setUsername(loggedInUsername);
          onLogin(loggedInUsername);
        } else {
          Alert.alert('Access Denied', 'Only drivers can access this app');
        }
      } else {
        Alert.alert('Login Failed', response.data?.message || 'Invalid credentials');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        response: error?.response?.data
      });

      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        Alert.alert('Connection Timeout', 'Could not reach the server. Check that:\n1. Backend is running\n2. You are on the same WiFi network\n3. IP address is correct');
      } else if (error.code === 'ERR_NETWORK' || !error.response) {
        Alert.alert('Network Error', 'Cannot connect to server. Make sure backend is running and you are on the same network.');
      } else {
        const serverMessage = error?.response?.data?.message;
        Alert.alert('Error', serverMessage || 'Could not connect to the server');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.inner}
        >
          <View style={styles.logoContainer}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoIconText}>CC</Text>
            </View>
            <Text style={styles.title}>ColdChains</Text>
            <Text style={styles.subtitle}>Logistics & Weather Monitoring</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Username</Text>
            <TextInput
                style={styles.input}
                placeholder="Enter your username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                editable={!loading}
                placeholderTextColor="#999"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
                style={styles.input}
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                editable={!loading}
                placeholderTextColor="#999"
            />

            <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={loading}
            >
              {loading ? (
                  <ActivityIndicator color="#fff" />
              ) : (
                  <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>Driver Portal v1.2</Text>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    padding: THEME.spacing.xl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 50,
  },
  logoIcon: {
    width: 80,
    height: 80,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: THEME.spacing.md,
    shadowColor: THEME.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  logoIconText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: THEME.colors.secondary,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    marginTop: 5,
  },
  form: {
    width: '100%',
    backgroundColor: THEME.colors.surface,
    padding: THEME.spacing.lg,
    borderRadius: THEME.radius.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.text,
    marginBottom: 8,
  },
  input: {
    width: '100%',
    height: 50,
    backgroundColor: '#f9f9f9',
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md,
    marginBottom: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: '#eee',
    color: THEME.colors.text,
  },
  button: {
    width: '100%',
    height: 50,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  footer: {
    textAlign: 'center',
    marginTop: 40,
    color: THEME.colors.textSecondary,
    fontSize: 12,
  },
});

export default LoginScreen;