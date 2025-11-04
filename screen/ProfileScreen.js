// screen/ProfileScreen.js
// Profile page with basic info edit + Log out

import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { auth, db } from '../firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';

export default function ProfileScreen() {
  const user = auth.currentUser;
  const uid = user?.uid;

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // Load from /users/{uid}
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          const d = snap.data();
          setDisplayName(d.displayName ?? user?.displayName ?? '');
          setPhone(d.phone ?? '');
        } else {
          setDisplayName(user?.displayName ?? '');
        }
      } catch (e) {
        console.log('profile load error:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [uid, user]);

  const saveProfile = async () => {
    try {
      setSaving(true);
      // Update Firebase Auth profile (displayName)
      if (displayName && user) {
        await updateProfile(user, { displayName });
      }
      // Upsert into Firestore user doc
      await setDoc(
        doc(db, 'users', uid),
        { displayName: displayName || null, phone: phone || null, updatedAt: serverTimestamp() },
        { merge: true }
      );
      Alert.alert('Saved', 'Profile updated.');
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    try {
      await auth.signOut(); // Navigation.js will auto-show the Login stack
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to log out.');
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator /></View>;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>

      <Text style={styles.label}>Email</Text>
      <TextInput value={user?.email ?? ''} editable={false} style={[styles.input, { backgroundColor: '#f5f5f5' }]} />

      <Text style={styles.label}>Display Name</Text>
      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Your name" style={styles.input} />

      <Text style={styles.label}>Phone</Text>
      <TextInput value={phone} onChangeText={setPhone} placeholder="e.g. 0123456789" keyboardType="phone-pad" style={styles.input} />

      <TouchableOpacity style={styles.button} onPress={saveProfile} disabled={saving}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 12, marginTop: 6 },
  button: { marginTop: 20, backgroundColor: '#c4162a', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  logoutButton: { marginTop: 28, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#c4162a', alignItems: 'center' },
  logoutText: { color: '#c4162a', fontWeight: '700' },
});
