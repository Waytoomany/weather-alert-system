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

const SecuritySetupScreen = ({ navigation, route, onComplete }: any) => {
  const { colors } = useTheme();
  const { username } = route.params;
  const [question, setQuestion] = useState('What was the name of your first pet?');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const securityQuestions = [
    'What was the name of your first pet?',
    'What city were you born in?',
    'What was the name of your first school?',
    'What street did you grow up on?',
  ];

  const handleSubmit = async () => {
    if (!answer.trim()) {
      Alert.alert('Error', 'Please provide an answer to the security question');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/setup-security-questions', {
        username,
        question,
        answer: answer.trim(),
      });

      if (response.data?.ok) {
        Alert.alert('Success', 'Security question set successfully!', [
          { text: 'OK', onPress: () => onComplete(username) }
        ]);
      } else {
        Alert.alert('Error', response.data?.message || 'Failed to set security question');
      }
    } catch (error: any) {
      console.error('Security setup error:', error);
      Alert.alert('Error', error?.response?.data?.message || 'Server error');
    } finally {
      setLoading(false);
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
            <Text style={[styles.title, { color: colors.text }]}>Security Setup</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Please set a security question for password recovery. This is required on your first login.
            </Text>
          </View>

          <View style={[styles.form, { backgroundColor: colors.surface }]}>
            <Text style={[styles.label, { color: colors.text }]}>Choose a Question</Text>
            {securityQuestions.map((q) => (
              <TouchableOpacity
                key={q}
                style={[
                  styles.questionOption,
                  { borderColor: colors.border },
                  question === q && { backgroundColor: colors.primary + '20', borderColor: colors.primary }
                ]}
                onPress={() => setQuestion(q)}
              >
                <Text style={[styles.questionText, { color: colors.text }, question === q && { color: colors.primary, fontWeight: '600' }]}>
                  {q}
                </Text>
              </TouchableOpacity>
            ))}

            <Text style={[styles.label, { color: colors.text, marginTop: 20 }]}>Your Answer</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
              placeholder="Type your answer here"
              placeholderTextColor={colors.textSecondary}
              value={answer}
              onChangeText={setAnswer}
              autoCapitalize="none"
              editable={!loading}
            />

            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Complete Setup</Text>
              )}
            </TouchableOpacity>
          </View>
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
    padding: 24,
  },
  header: {
    marginBottom: 32,
    marginTop: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  form: {
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  questionOption: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 8,
  },
  questionText: {
    fontSize: 14,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 24,
  },
  button: {
    height: 54,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default SecuritySetupScreen;
