import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { auth } from '../firebaseConfig';
import { sendEmailVerification } from 'firebase/auth';
import { useNavigation } from '@react-navigation/native';

export default function VerifyEmailScreen() {
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation();

  const resendVerification = async () => {
    setLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      Alert.alert('Success', 'Verification email has been resent.');
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const checkVerification = () => {
    auth.currentUser.reload().then(() => {
      if (auth.currentUser.emailVerified) {
        Alert.alert('Verified', 'Email verified successfully.');
        navigation.replace('LoginScreen');
      } else {
        Alert.alert('Not Verified', 'Your email is still not verified.');
      }
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verify Your Email</Text>
      <Text style={styles.description}>
        A verification link has been sent to your email. Please check your inbox and verify your account.
      </Text>

      <TouchableOpacity style={styles.button} onPress={checkVerification}>
        <Text style={styles.buttonText}>I have verified</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.linkButton} onPress={resendVerification} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#c4162a" />
        ) : (
          <Text style={styles.linkText}>Resend Verification Email</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  description: {
    textAlign: 'center',
    fontSize: 16,
    marginBottom: 30,
  },
  button: {
    backgroundColor: '#c4162a',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
  },
  linkButton: {
    alignItems: 'center',
  },
  linkText: {
    color: '#c4162a',
    fontSize: 16,
    textDecorationLine: 'underline',
  },
});
