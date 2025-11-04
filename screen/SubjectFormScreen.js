// Create a subject with FIXED weights (70% coursework split) + 30% final.
// Keyboard stays open while entering numbers (keyboardShouldPersistTaps).
import React, { useLayoutEffect, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { addDoc, collection, getDocs, doc, updateDoc, serverTimestamp } from 'firebase/firestore';

const toNum = (v) => isNaN(Number(v)) ? 0 : Number(v);

// 0–100 → GP (edit thresholds to your policy)
const toGradePoint = (score) => score >= 85 ? 4 : score >= 75 ? 3.5 : score >= 65 ? 3 : score >= 55 ? 2.5 : score >= 45 ? 2 : score >= 35 ? 1.5 : score >= 25 ? 1 : 0;

async function recomputeSemesterGPA(sid, semId) {
  const snap = await getDocs(collection(db, 'students', sid, 'semesters', semId, 'subjects'));
  let totalQ = 0, totalC = 0;
  snap.forEach(d => { const s = d.data(); const gp = toNum(s.gradePoint); const ch = toNum(s.creditHours); totalQ += gp*ch; totalC += ch; });
  const gpa = totalC ? Number((totalQ/totalC).toFixed(2)) : 0;
  await updateDoc(doc(db, 'students', sid, 'semesters', semId), { gpa, totalCredits: totalC, updatedAt: serverTimestamp() });
}

export default function SubjectFormScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const sid = params?.sid;
  const semId = params?.semId;

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [creditHours, setCreditHours] = useState('');
  const [saving, setSaving] = useState(false);

  // fixed weights: 70% coursework (30/20/10/10) + 30% final exam
  const weights = { assignment: 0.30, project: 0.20, quiz: 0.10, tutorials: 0.10, final: 0.30 };

  const [marks, setMarks] = useState({ assignment:'', project:'', quiz:'', tutorials:'', final:'' });

  useLayoutEffect(() => { navigation.setOptions({ headerShown: true, title: 'Add Subject' }); }, [navigation]);

  const save = async () => {
    const ch = toNum(creditHours);
    if (!code.trim() || !name.trim()) return Alert.alert('Validation', 'Code and Name are required.');
    if (!(ch > 0)) return Alert.alert('Validation', 'Credit Hours must be greater than 0.');

    const m = {
      assignment: toNum(marks.assignment),
      project: toNum(marks.project),
      quiz: toNum(marks.quiz),
      tutorials: toNum(marks.tutorials),
      final: toNum(marks.final),
    };
    for (const [k, v] of Object.entries(m)) if (v < 0 || v > 100) return Alert.alert('Validation', `${k} must be 0–100.`);

    const coursework = m.assignment*weights.assignment + m.project*weights.project + m.quiz*weights.quiz + m.tutorials*weights.tutorials;
    const totalScore = coursework + m.final*weights.final;
    const gradePoint = toGradePoint(totalScore);

    try {
      setSaving(true);
      await addDoc(collection(db, 'students', sid, 'semesters', semId, 'subjects'), {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        creditHours: ch,
        weights,
        scores: m,
        totalScore: Number(totalScore.toFixed(2)),
        gradePoint,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recomputeSemesterGPA(sid, semId);
      Alert.alert('Saved', 'Subject added.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to add subject.');
    } finally {
      setSaving(false);
    }
  };

  const Field = ({ label, value, onChangeText, keyboardType='default', placeholder='' }) => (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        blurOnSubmit={false}
      />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Subject (70% Coursework + 30% Final)</Text>

      <Field label="Code" value={code} onChangeText={setCode} placeholder="e.g. BCCS2073" />
      <Field label="Name" value={name} onChangeText={setName} placeholder="Human Computer Interaction" />
      <Field label="Credit Hours" value={creditHours} onChangeText={setCreditHours} keyboardType="numeric" placeholder="e.g. 3" />

      <Text style={styles.section}>Coursework (70%)</Text>
      <Text style={styles.hint}>Weights: Assignment 30%, Project 20%, Quiz 10%, Tutorials 10%</Text>
      <Field label="Assignment (0–100)" value={marks.assignment} onChangeText={(t)=>setMarks({...marks, assignment:t})} keyboardType="numeric" placeholder="e.g. 80" />
      <Field label="Project (0–100)" value={marks.project} onChangeText={(t)=>setMarks({...marks, project:t})} keyboardType="numeric" placeholder="e.g. 85" />
      <Field label="Quiz (0–100)" value={marks.quiz} onChangeText={(t)=>setMarks({...marks, quiz:t})} keyboardType="numeric" placeholder="e.g. 70" />
      <Field label="Tutorials (0–100)" value={marks.tutorials} onChangeText={(t)=>setMarks({...marks, tutorials:t})} keyboardType="numeric" placeholder="e.g. 90" />

      <Text style={[styles.section, { marginTop: 14 }]}>Final Exam (30%)</Text>
      <Field label="Final Exam (0–100)" value={marks.final} onChangeText={(t)=>setMarks({...marks, final:t})} keyboardType="numeric" placeholder="e.g. 75" />

      <TouchableOpacity style={[styles.button, saving && { opacity: 0.7 }]} onPress={save} disabled={saving}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save Subject</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:{ backgroundColor:'#fff', padding:20 },
  title:{ fontSize:18, fontWeight:'800', color:'#111', marginBottom:8 },
  section:{ fontSize:14, fontWeight:'800', color:'#111', marginTop:12 },
  hint:{ fontSize:11, color:'#6b7280', marginTop:4 },
  label:{ fontSize:13, fontWeight:'700', color:'#333' },
  input:{ borderWidth:1, borderColor:'#ccc', borderRadius:10, padding:12, marginTop:6 },
  button:{ marginTop:18, backgroundColor:'#c4162a', padding:14, borderRadius:10, alignItems:'center' },
  buttonText:{ color:'#fff', fontWeight:'700' },
});
