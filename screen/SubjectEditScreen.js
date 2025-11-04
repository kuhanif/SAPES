// screen/SubjectEditScreen.js
// Edit MARKS ONLY for a subject. Weights are fixed (read from Firestore).
// After saving, updates subject.totalScore, subject.gradePoint and semester GPA.

import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import {
  doc, getDoc, updateDoc, getDocs, collection, serverTimestamp,
} from 'firebase/firestore';

const toNum = (v) => {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
};

// Map 0–100 to 0–4.0 (tweak thresholds to your grading policy)
function toGradePoint(score) {
  if (score >= 85) return 4.0;
  if (score >= 75) return 3.5;
  if (score >= 65) return 3.0;
  if (score >= 55) return 2.5;
  if (score >= 45) return 2.0;
  if (score >= 35) return 1.5;
  if (score >= 25) return 1.0;
  return 0;
}

// Recompute semester GPA = Σ(gradePoint*creditHours)/Σ(creditHours)
async function recomputeSemesterGPA(sid, semId) {
  const snap = await getDocs(collection(db, 'students', sid, 'semesters', semId, 'subjects'));
  let totalQ = 0;
  let totalC = 0;
  snap.forEach((d) => {
    const s = d.data();
    const gp = toNum(s.gradePoint);
    const ch = toNum(s.creditHours);
    totalQ += gp * ch;
    totalC += ch;
  });
  const gpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  await updateDoc(doc(db, 'students', sid, 'semesters', semId), {
    gpa,
    totalCredits: totalC,
    updatedAt: serverTimestamp(),
  });
  return gpa;
}

export default function SubjectEditScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();

  // expected params from SubjectListScreen / SemesterScreen
  const sid = params?.sid;
  const semId = params?.semId;
  const subjId = params?.subjId; // if undefined => you probably navigated here to create; but this screen is marks-only edit

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // subject basics
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [creditHours, setCreditHours] = useState('');

  // fixed weights (read-only)
  const [w, setW] = useState({ assignment: 0, quiz: 0, midterm: 0, final: 0, attendance: 0 });

  // editable marks
  const [m, setM] = useState({ assignment: '', quiz: '', midterm: '', final: '', attendance: '' });

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'Edit Marks',
    });
  }, [navigation]);

  // load subject
  useEffect(() => {
    (async () => {
      try {
        const ref = doc(db, 'students', sid, 'semesters', semId, 'subjects', subjId);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          Alert.alert('Not found', 'Subject not found.');
          navigation.goBack();
          return;
        }
        const d = snap.data();
        setCode(d.code || '');
        setName(d.name || '');
        setCreditHours(String(d.creditHours ?? ''));

        const weights = {
          assignment: toNum(d.weights?.assignment),
          quiz: toNum(d.weights?.quiz),
          midterm: toNum(d.weights?.midterm),
          final: toNum(d.weights?.final),
          attendance: toNum(d.weights?.attendance),
        };
        setW(weights);

        const marks = {
          assignment: d.scores?.assignment?.toString?.() ?? '',
          quiz: d.scores?.quiz?.toString?.() ?? '',
          midterm: d.scores?.midterm?.toString?.() ?? '',
          final: d.scores?.final?.toString?.() ?? '',
          attendance: d.scores?.attendance?.toString?.() ?? '',
        };
        setM(marks);
      } catch (e) {
        Alert.alert('Error', e?.message ?? 'Failed to load subject.');
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    })();
  }, [sid, semId, subjId, navigation]);

  const saveMarks = async () => {
    // validate marks 0–100
    const mm = {
      assignment: toNum(m.assignment),
      quiz: toNum(m.quiz),
      midterm: toNum(m.midterm),
      final: toNum(m.final),
      attendance: toNum(m.attendance),
    };
    for (const [k, v] of Object.entries(mm)) {
      if (v < 0 || v > 100) {
        return Alert.alert('Validation', `${k} must be between 0 and 100.`);
      }
    }

    // compute weighted total (0–100) using fixed weights
    const totalScore =
      mm.assignment * w.assignment +
      mm.quiz * w.quiz +
      mm.midterm * w.midterm +
      mm.final * w.final +
      mm.attendance * w.attendance;

    const gradePoint = toGradePoint(totalScore);

    try {
      setSaving(true);
      // update only scores + derived fields
      await updateDoc(doc(db, 'students', sid, 'semesters', semId, 'subjects', subjId), {
        scores: mm,
        totalScore: Number(totalScore.toFixed(2)),
        gradePoint,
        updatedAt: serverTimestamp(),
      });

      await recomputeSemesterGPA(sid, semId);

      Alert.alert('Success', 'Marks updated.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to update marks.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{code} — {name}</Text>
      <Text style={styles.meta}>Credit Hours: {creditHours}</Text>

      {/* Show fixed weights (read-only) */}
      <Text style={styles.section}>Weights (read‑only)</Text>
      <View style={styles.rowWrap}>
        <Badge label="Assign" value={w.assignment} />
        <Badge label="Quiz" value={w.quiz} />
        <Badge label="Mid" value={w.midterm} />
        <Badge label="Final" value={w.final} />
        <Badge label="Attend" value={w.attendance} />
      </View>
      <Text style={styles.hint}>Total should be 1.00. To change weights, edit this subject’s setup screen (not marks).</Text>

      {/* Editable marks */}
      <Text style={[styles.section, { marginTop: 16 }]}>Marks (0–100)</Text>
      {[
        ['Assignment', 'assignment'],
        ['Quiz', 'quiz'],
        ['Midterm', 'midterm'],
        ['Final', 'final'],
        ['Attendance', 'attendance'],
      ].map(([label, key]) => (
        <View key={key} style={{ marginTop: 10 }}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={m[key]}
            onChangeText={(t) => setM((prev) => ({ ...prev, [key]: t }))}
            placeholder="e.g. 72"
          />
        </View>
      ))}

      <TouchableOpacity
        style={[styles.button, saving && { opacity: 0.7 }]}
        onPress={saveMarks}
        disabled={saving}
      >
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save Marks</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

function Badge({ label, value }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeTxt}>{label}</Text>
      <Text style={styles.badgeVal}>{Number(value).toFixed(2)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 18, fontWeight: '800', color: '#111' },
  meta: { fontSize: 12, color: '#666', marginTop: 4 },
  section: { fontSize: 14, fontWeight: '800', marginTop: 12, color: '#111' },
  hint: { fontSize: 11, color: '#6b7280', marginTop: 6 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },

  badge: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  badgeTxt: { fontSize: 11, color: '#6b7280' },
  badgeVal: { fontSize: 12, fontWeight: '800', color: '#111' },

  label: { fontSize: 13, fontWeight: '700', color: '#333' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 12, marginTop: 6 },

  button: { marginTop: 18, backgroundColor: '#c4162a', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
