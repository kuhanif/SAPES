// screen/AddStudentScreen.js
import React, { useLayoutEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

export default function AddStudentScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const editing = !!params?.studentId;

  const [studentId, setStudentId] = useState(params?.studentId || '');
  const [name, setName] = useState(params?.name || '');
  const [email, setEmail] = useState(params?.email || '');
  const [phone, setPhone] = useState(params?.phone || '');
  const [program, setProgram] = useState(params?.program || '');
  const [intake, setIntake] = useState(params?.intake || '');
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: editing ? 'Edit Student' : 'Add Student' });
  }, [navigation, editing]);

  const save = async () => {
    const sid = studentId.trim().toUpperCase();
    if (!sid) return Alert.alert('Validation', 'Student ID is required.');
    if (!name.trim()) return Alert.alert('Validation', 'Name is required.');

    try {
      setSaving(true);
      // Upsert by **doc id = sid** and MERGE
      await setDoc(
        doc(db, 'students', sid),
        {
          studentId: sid,
          name: name.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          program: program.trim() || null,
          intake: intake.trim().toUpperCase() || null,
          updatedAt: serverTimestamp(),
          ...(editing ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true }
      );

      Alert.alert('Saved', 'Student profile updated.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to save student.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{editing ? 'Edit' : 'Add'} Student</Text>
      <Text style={styles.label}>Student ID *</Text>
      <TextInput
        style={[styles.input, editing && { backgroundColor: '#f3f4f6' }]}
        placeholder="e.g. S001"
        value={studentId}
        onChangeText={setStudentId}
        editable={!editing}
        autoCapitalize="characters"
      />

      <Text style={styles.label}>Full Name *</Text>
      <TextInput style={styles.input} placeholder="Student Name" value={name} onChangeText={setName} />

      <Text style={styles.label}>Program</Text>
      <TextInput style={styles.input} placeholder="e.g. CS" value={program} onChangeText={setProgram} />

      <Text style={styles.label}>Intake</Text>
      <TextInput style={styles.input} placeholder="e.g. MAY2025" value={intake} onChangeText={setIntake} autoCapitalize="characters" />

      <Text style={styles.label}>Email</Text>
      <TextInput style={styles.input} placeholder="name@student.edu" value={email} onChangeText={setEmail} autoCapitalize="none" />

      <Text style={styles.label}>Phone</Text>
      <TextInput style={styles.input} placeholder="0123456789" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <TouchableOpacity style={[styles.button, saving && { opacity: 0.7 }]} onPress={save} disabled={saving}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12, color: '#111' },
  label: { marginTop: 12, fontWeight: '700', color: '#333' },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 12, marginTop: 6 },
  button: { marginTop: 20, backgroundColor: '#c4162a', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
