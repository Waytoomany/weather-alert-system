import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Switch,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { THEME } from '../config';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';
import { authService } from '../services/authService';

const SettingsScreen = ({ navigation, username, onLogout, setUsername }: any) => {
  const { theme, colors, toggleTheme, isDarkMode } = useTheme();
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [securityQuestionsSet, setSecurityQuestionsSet] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await api.get(`/user/account?username=${encodeURIComponent(username)}`);
        if (response.data?.username) {
          setEmail(response.data.email || '');
          setFirstName(response.data.firstName || '');
          setLastName(response.data.lastName || '');
          setPhoneNumber(response.data.phoneNumber || '');
          setQuestion(response.data.securityQuestion || '');
          setSecurityQuestionsSet(response.data.securityQuestionsSet || false);
        }
      } catch (err) {
        console.error('Failed to load account info:', err);
      }
    };
    void loadSettings();
  }, [username]);

  const handleToggleTheme = () => {
    toggleTheme();
  };


  const handleUpdateAccount = async () => {
    setLoading(true);
    try {
      const response = await api.post('/user/account/update', {
        username: username,
        email: email,
        firstName: firstName,
        lastName: lastName,
        phoneNumber: phoneNumber,
        password: password,
        question: question,
        answer: answer,
      });

      if (response.data?.ok) {
        Alert.alert('Success', 'Account updated successfully');
        setEditing(false);
        setPassword('');
        setAnswer('');
        if (question && answer) setSecurityQuestionsSet(true);
      } else {
        Alert.alert('Error', response.data?.message || 'Update failed');
      }
    } catch (err: any) {
      console.error('Update error:', err);
      Alert.alert('Error', err?.response?.data?.message || 'Server error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: onLogout },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.backButtonText, { color: colors.secondary }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.secondary }]}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Account Info</Text>
            <TouchableOpacity onPress={() => setEditing(!editing)}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>{editing ? 'Cancel' : 'Edit'}</Text>
            </TouchableOpacity>
          </View>

          {editing ? (
            <View style={styles.editingForm}>
              <Text style={[styles.label, { color: colors.text }]}>Username (Locked)</Text>
              <TextInput
                style={[styles.input, { color: colors.textSecondary, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#eee' }]}
                value={username}
                editable={false}
              />

              <Text style={[styles.label, { color: colors.text }]}>First Name</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First Name"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>Last Name</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last Name"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>Email</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="Email Address"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>Phone Number</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                keyboardType="phone-pad"
                placeholder="Phone Number"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>New Password (Optional)</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Leave blank to keep current"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>Security Question</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={question}
                onChangeText={setQuestion}
                placeholder="e.g., First pet's name"
                placeholderTextColor={colors.textSecondary}
              />

              <Text style={[styles.label, { color: colors.text }]}>Answer</Text>
              <TextInput
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: isDarkMode ? colors.background : '#f9f9f9' }]}
                value={answer}
                onChangeText={setAnswer}
                placeholder="Security answer"
                placeholderTextColor={colors.textSecondary}
              />

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: colors.primary }]}
                onPress={handleUpdateAccount}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Changes</Text>}
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Username</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>{username}</Text>
              </View>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Name</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>
                  {firstName || lastName ? `${firstName} ${lastName}`.trim() : 'Not Set'}
                </Text>
              </View>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Email</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>{email || 'Not Set'}</Text>
              </View>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Phone</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>{phoneNumber || 'Not Set'}</Text>
              </View>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Security Questions</Text>
                <Text style={[styles.settingValue, { color: securityQuestionsSet ? colors.success : colors.danger }]}>
                  {securityQuestionsSet ? '✓ Set' : '✗ Not Set'}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>App Preferences</Text>
          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
            <Switch
              value={isDarkMode}
              onValueChange={handleToggleTheme}
              trackColor={{ false: '#d1d1d1', true: colors.primary }}
              thumbColor={isDarkMode ? '#fff' : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Account Action</Text>
          <TouchableOpacity 
            style={[styles.logoutButton, { backgroundColor: isDarkMode ? '#442726' : '#fff1f0' }]} 
            onPress={handleLogout}
          >
            <Text style={[styles.logoutButtonText, { color: isDarkMode ? '#ff9b90' : colors.danger }]}>Log Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.versionText, { color: colors.textSecondary }]}>Version 1.2.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  backButton: {
    padding: 5,
    width: 40,
  },
  backButtonText: {
    fontSize: 24,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    borderRadius: 16,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingValue: {
    fontSize: 16,
  },
  editingForm: {
    marginTop: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 5,
  },
  saveButton: {
    marginTop: 20,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  logoutButton: {
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 5,
  },
  logoutButtonText: {
    fontWeight: '700',
    fontSize: 16,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 10,
    marginBottom: 30,
  },
});

export default SettingsScreen;
