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
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { THEME } from '../config';

const ForgotPasswordScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const [step, setStep] = useState(1); // 1: Username, 2: Security Question, 3: Reset Password
  const [username, setUsername] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFetchQuestion = async () => {
    if (!username.trim()) {
      Alert.alert('Error', 'Please enter your username');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/forgot-password/question', { username: username.trim() });
      if (response.data?.ok) {
        setQuestion(response.data.question);
        setStep(2);
      } else {
        Alert.alert('Error', response.data?.message || 'Could not fetch security question');
      }
    } catch (error: any) {
      console.error('Fetch question error:', error);
      Alert.alert('Error', error?.response?.data?.message || 'Server error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAnswer = async () => {
    if (!answer.trim()) {
      Alert.alert('Error', 'Please answer the security question');
      return;
    }
    setStep(3);
  };

  const handleResetPassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in both password fields');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/forgot-password/reset', {
        username: username.trim(),
        answer: answer.trim(),
        newPassword,
      });

      if (response.data?.ok) {
        Alert.alert('Success', 'Your password has been reset successfully', [
          { text: 'OK', onPress: () => navigation.navigate('Login') }
        ]);
      } else {
        Alert.alert('Error', response.data?.message || 'Password reset failed');
      }
    } catch (error: any) {
      console.error('Reset password error:', error);
      Alert.alert('Error', error?.response?.data?.message || 'Server error');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.form}>
            <Text style={[styles.instruction, { color: colors.text }]}>
              Enter your username to find your account.
            </Text>
            <Text style={[styles.label, { color: colors.text }]}>Username</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
              placeholder="Username"
              placeholderTextColor={colors.textSecondary}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleFetchQuestion}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Next</Text>}
            </TouchableOpacity>
          </View>
        );
      case 2:
        return (
          <View style={styles.form}>
            <Text style={[styles.instruction, { color: colors.text }]}>
              Answer your security question.
            </Text>
            <View style={[styles.questionContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.questionLabel, { color: colors.textSecondary }]}>Security Question:</Text>
              <Text style={[styles.questionText, { color: colors.text }]}>{question}</Text>
            </View>
            <Text style={[styles.label, { color: colors.text }]}>Your Answer</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
              placeholder="Enter answer"
              placeholderTextColor={colors.textSecondary}
              value={answer}
              onChangeText={setAnswer}
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }]}
              onPress={handleVerifyAnswer}
            >
              <Text style={styles.buttonText}>Verify</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep(1)} style={styles.backLink}>
              <Text style={{ color: colors.primary }}>Back to start</Text>
            </TouchableOpacity>
          </View>
        );
      case 3:
        return (
          <View style={styles.form}>
            <Text style={[styles.instruction, { color: colors.text }]}>
              Create a new secure password.
            </Text>
            <Text style={[styles.label, { color: colors.text }]}>New Password</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
              placeholder="At least 6 characters"
              placeholderTextColor={colors.textSecondary}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              editable={!loading}
            />
            <Text style={[styles.label, { color: colors.text }]}>Confirm New Password</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
              placeholder="Repeat new password"
              placeholderTextColor={colors.textSecondary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleResetPassword}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Reset Password</Text>}
            </TouchableOpacity>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Text style={[styles.backButtonText, { color: colors.primary }]}>←</Text>
            </TouchableOpacity>
            <Text style={[styles.title, { color: colors.text }]}>Reset Password</Text>
          </View>

          {renderStep()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
    marginTop: 10,
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  backButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  instruction: {
    fontSize: 16,
    marginBottom: 20,
    lineHeight: 22,
  },
  form: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 15,
    marginBottom: 20,
    fontSize: 16,
  },
  button: {
    height: 55,
    borderRadius: THEME.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  questionContainer: {
    padding: 15,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    marginBottom: 20,
  },
  questionLabel: {
    fontSize: 12,
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  questionText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  backLink: {
    marginTop: 20,
    alignItems: 'center',
  },
});

export default ForgotPasswordScreen;
