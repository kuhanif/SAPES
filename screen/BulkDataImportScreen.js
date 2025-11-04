// screen/BulkDataImportScreen.js
import React, { useLayoutEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { addDoc, collection, doc, getDocs, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const toNum = (v) => {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
};

const GP = (score) => {
  if (score >= 85) return 4.0;
  if (score >= 75) return 3.5;
  if (score >= 65) return 3.0;
  if (score >= 55) return 2.5;
  if (score >= 45) return 2.0;
  if (score >= 35) return 1.5;
  if (score >= 25) return 1.0;
  return 0;
};

const sanitizeSemId = (s) => (s || '').toString().trim().toUpperCase().replace(/\s+/g, '');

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
  await setDoc(
    doc(db, 'students', sid, 'semesters', semId),
    { gpa, totalCredits: totalC, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return gpa;
}

async function recomputeCGPA(sid) {
  const semSnap = await getDocs(collection(db, 'students', sid, 'semesters'));
  let totalQ = 0;
  let totalC = 0;
  semSnap.forEach((d) => {
    const s = d.data();
    const gpa = toNum(s.gpa);
    const ch = toNum(s.totalCredits);
    totalQ += gpa * ch;
    totalC += ch;
  });
  const cgpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  await setDoc(
    doc(db, 'students', sid),
    { cgpa, totalCredits: totalC, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return cgpa;
}

export default function BulkDataImportScreen() {
  const navigation = useNavigation();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Bulk Data Import' });
  }, [navigation]);

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', '*/*'] });
    if (res.canceled) return;
    setFile(res.assets?.[0] || null);
  };

  const importNow = async () => {
    if (!file) return Alert.alert('Pick a file first');

    try {
      setBusy(true);
      const content = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
      const workbook = XLSX.read(content, { type: 'base64' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { raw: true });

      // Counters
      let studentsUp = 0;
      let subjectsUp = 0;
      let semestersUp = 0;
      let cgpaUp = 0;

      for (const r of rows) {
        // Expected columns (any extra are ignored):
        // studentId, name, email, phone, program, intake,
        // semester, subjectCode, subjectName, creditHours,
        // assignment, project, quiz, tutorials, final
        const sid = (r.studentId || '').toString().trim().toUpperCase();
        if (!sid) continue;

        // 1) Upsert student (doc id = studentId)
        await setDoc(
          doc(db, 'students', sid),
          {
            studentId: sid,
            name: (r.name || r.fullName || 'Unnamed').toString().trim(),
            email: (r.email || null) ? String(r.email).trim() : null,
            phone: (r.phone || null) ? String(r.phone).trim() : null,
            program: (r.program || null) ? String(r.program).trim() : null,
            intake: (r.intake || null) ? String(r.intake).toUpperCase().trim() : null,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        studentsUp++;

        // 2) Semester (deterministic ID)
        const semId = sanitizeSemId(r.semester || 'UNKNOWN');
        await setDoc(
          doc(db, 'students', sid, 'semesters', semId),
          { updatedAt: serverTimestamp(), createdAt: serverTimestamp() },
          { merge: true }
        );

        // 3) Subject
        const code = (r.subjectCode || '').toString().trim().toUpperCase();
        const name = (r.subjectName || '').toString().trim();
        const ch = toNum(r.creditHours);

        // fixed weights: 70% coursework (30+20+10+10) + 30% final
        const w = { assignment: 0.3, project: 0.2, quiz: 0.1, tutorials: 0.1, final: 0.3 };
        const scores = {
          assignment: toNum(r.assignment),
          project: toNum(r.project),
          quiz: toNum(r.quiz),
          tutorials: toNum(r.tutorials),
          final: toNum(r.final),
        };
        const coursework = scores.assignment * w.assignment + scores.project * w.project + scores.quiz * w.quiz + scores.tutorials * w.tutorials;
        const totalScore = Number((coursework + scores.final * w.final).toFixed(2));
        const gradePoint = GP(totalScore);

        // Use code as deterministic subject id if present; else auto-id
        const subjectsCol = collection(db, 'students', sid, 'semesters', semId, 'subjects');
        if (code) {
          await setDoc(
            doc(subjectsCol, code),
            {
              code,
              name,
              creditHours: ch,
              weights: w,
              scores,
              totalScore,
              gradePoint,
              updatedAt: serverTimestamp(),
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
        } else {
          await addDoc(subjectsCol, {
            code: null,
            name,
            creditHours: ch,
            weights: w,
            scores,
            totalScore,
            gradePoint,
            updatedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
        }
        subjectsUp++;

        // 4) Recompute per semester (GPA) and whole student (CGPA)
        await recomputeSemesterGPA(sid, semId);
        semestersUp++;
        await recomputeCGPA(sid);
        cgpaUp++;
      }

      setSummary({
        rows: rows.length,
        studentsUp,
        subjectsUp,
        semestersUp,
        cgpaUp,
        failed: 0,
      });

      Alert.alert('Import complete', `Rows: ${rows.length}\nStudents: ${studentsUp}\nSubjects: ${subjectsUp}\nSemesters: ${semestersUp}\nCGPA updated: ${cgpaUp}\nFailed: 0`);
    } catch (e) {
      console.error(e);
      Alert.alert('Import failed', e?.message ?? 'Please check the template and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Bulk Data Import</Text>

      <TouchableOpacity style={styles.pick} onPress={pick}>
        <Text style={styles.pickText}>{file ? `Picked: ${file.name}` : 'Pick Excel/CSV file'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.button, busy && { opacity: 0.7 }]} onPress={importNow} disabled={busy || !file}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Import & Update</Text>}
      </TouchableOpacity>

      {summary && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Summary</Text>
          <Text>Rows: {summary.rows}</Text>
          <Text>Students upserted: {summary.studentsUp}</Text>
          <Text>Subjects upserted: {summary.subjectsUp}</Text>
          <Text>Semesters updated: {summary.semestersUp}</Text>
          <Text>CGPA updated: {summary.cgpaUp}</Text>
          <Text>Failed: {summary.failed}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12, color: '#111' },
  pick: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 14, marginBottom: 14 },
  pickText: { color: '#111' },
  button: { backgroundColor: '#c4162a', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
  card: { marginTop: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 16, backgroundColor: '#fafafa' },
  cardTitle: { fontWeight: '800', marginBottom: 8 },
});
