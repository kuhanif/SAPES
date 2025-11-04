// screen/SignUpScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

const RED = '#c4162a';

export default function SignUpScreen({ navigation }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('COUNSELOR'); // only COUNSELOR or HOP
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [cpw, setCpw] = useState('');
  const [busy, setBusy] = useState(false);
  const [hide, setHide] = useState(true);
  const [hide2, setHide2] = useState(true);

  const signUp = async () => {
    if (!email.trim() || !pw || !cpw) return Alert.alert('Validation', 'Fill in all fields.');
    if (pw !== cpw) return Alert.alert('Validation', 'Passwords do not match.');
    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pw);
      if (name) await updateProfile(cred.user, { displayName: name });

      await setDoc(doc(db, 'users', cred.user.uid), {
        name: name || null,
        email: cred.user.email,
        role, // "COUNSELOR" or "HOP"
        createdAt: serverTimestamp(),
      });

      Alert.alert('Account created', 'You can log in now.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Sign up failed', e?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Create account</Text>
      <Text style={styles.sub}>Choose your role and get started</Text>

      <Field label="Full name" icon="person">
        <TextInput style={styles.input} placeholder="e.g. Ku Hanif" value={name} onChangeText={setName} />
      </Field>

      <Field label="Email" icon="mail">
        <TextInput
          style={styles.input}
          placeholder="name@unimy.edu.my"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </Field>

      <Field label="Password" icon="lock-closed" trailing={
        <TouchableOpacity onPress={() => setHide(v => !v)}><Ionicons name={hide ? 'eye' : 'eye-off'} size={18} color="#6b7280" /></TouchableOpacity>
      }>
        <TextInput style={styles.input} placeholder="••••••••" value={pw} onChangeText={setPw} secureTextEntry={hide} />
      </Field>

      <Field label="Confirm password" icon="lock-closed" trailing={
        <TouchableOpacity onPress={() => setHide2(v => !v)}><Ionicons name={hide2 ? 'eye' : 'eye-off'} size={18} color="#6b7280" /></TouchableOpacity>
      }>
        <TextInput style={styles.input} placeholder="••••••••" value={cpw} onChangeText={setCpw} secureTextEntry={hide2} />
      </Field>

      {/* Role selector – only COUNSELOR and HOP */}
      <Text style={[styles.label, { marginTop: 12 }]}>Role</Text>
      <View style={styles.roleRow}>
        {['COUNSELOR', 'HOP'].map(r => (
          <TouchableOpacity key={r}
            style={[styles.pill, role === r && styles.pillOn]}
            onPress={() => setRole(r)}
          >
            <Text style={[styles.pillText, role === r && styles.pillTextOn]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={[styles.btn, busy && { opacity: 0.7 }]} onPress={signUp} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create Account</Text>}
      </TouchableOpacity>
    </View>
  );
}

function Field({ label, icon, children, trailing }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <Ionicons name={icon} size={18} color="#6b7280" />
        {children}
        {trailing}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff', padding: 24, paddingTop: 30 },
  title: { fontSize: 22, fontWeight: '800', color: '#111' },
  sub: { color: '#6b7280', marginTop: 4 },

  label: { fontWeight: '700', color: '#111', marginBottom: 6 },
  inputRow: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  input: { flex: 1, paddingVertical: 0, color: '#111' },

  roleRow: { flexDirection: 'row', gap: 8 },
  pill: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  pillOn: { backgroundColor: '#111', borderColor: '#111' },
  pillText: { color: '#111', fontWeight: '700', fontSize: 12 },
  pillTextOn: { color: '#fff' },

  btn: { backgroundColor: RED, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 18 },
  btnText: { color: '#fff', fontWeight: '800' },
});
