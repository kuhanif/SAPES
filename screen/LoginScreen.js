// screen/LoginScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebaseConfig';

const RED = '#c4162a';

export default function LoginScreen() {
  const nav = useNavigation();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [hide, setHide] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const login = async () => {
    setErr('');
    if (!email.trim() || !pw) { setErr('Please enter your email and password.'); return; }
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pw);
      // role-aware redirect handled by Navigation.js
    } catch (e) {
      setErr(e?.message || 'Login failed');
    } finally { setBusy(false); }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.brand}>SAPES</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.sub}>Log in to track and support students</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <View style={styles.inputRow}>
            <Ionicons name="mail" size={18} color="#6b7280" />
            <TextInput
              style={styles.input}
              placeholder="name@unimy.edu.my"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.inputRow}>
            <Ionicons name="lock-closed" size={18} color="#6b7280" />
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              value={pw}
              onChangeText={setPw}
              secureTextEntry={hide}
            />
            <TouchableOpacity onPress={() => setHide(v => !v)}>
              <Ionicons name={hide ? 'eye' : 'eye-off'} size={18} color="#6b7280" />
            </TouchableOpacity>
          </View>
        </View>

        {!!err && <Text style={styles.err}>{err}</Text>}

        <TouchableOpacity style={[styles.btn, busy && { opacity: 0.7 }]} onPress={login} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Login</Text>}
        </TouchableOpacity>

        <View style={styles.links}>
          <TouchableOpacity onPress={() => nav.navigate('SignUp')}>
            <Text style={styles.link}>Create account</Text>
          </TouchableOpacity>
          <Text style={styles.dot}>•</Text>
          <TouchableOpacity onPress={() => nav.navigate('ResetPassword')}>
            <Text style={styles.link}>Forgot password?</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff', padding: 24, justifyContent: 'center' }, // centered vertically
  card: {
    borderWidth: 1, borderColor: '#eee', borderRadius: 16, padding: 20,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 2, backgroundColor: '#fff',
  },
  brand: { color: RED, fontWeight: '900', fontSize: 24, letterSpacing: 2, marginBottom: 8, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: '#111', textAlign: 'center' },
  sub: { color: '#6b7280', marginTop: 4, marginBottom: 18, textAlign: 'center' },

  field: { marginTop: 12 },
  label: { fontWeight: '700', color: '#111', marginBottom: 6 },
  inputRow: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  input: { flex: 1, paddingVertical: 0, color: '#111' },
  err: { color: '#dc2626', marginTop: 10, textAlign: 'center' },

  btn: { backgroundColor: RED, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 18 },
  btnText: { color: '#fff', fontWeight: '800' },

  links: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 14 },
  link: { color: RED, fontWeight: '700' },
  dot: { color: '#9ca3af' },
});
