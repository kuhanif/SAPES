// screen/GenerateResultScreen.js
// Choose dataset & features, run K-Means, recompute GPA/CGPA, and save cluster labels.

import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
  ScrollView, Switch, Alert,
} from 'react-native';
import {
  collection, getDocs, doc, updateDoc,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { zscoreNormalize, kmeans } from '../utils/kmeans';
import { recomputeAllStudents } from '../utils/recompute';

// Small UI chip
function Chip({ text, style }) {
  return (
    <View style={[styles.chip, style]}>
      <Text style={styles.chipText}>{text}</Text>
    </View>
  );
}

export default function GenerateResultScreen() {
  // data
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [programs, setPrograms] = useState([]);

  // filters
  const [selectedProgram, setSelectedProgram] = useState('ALL');
  const [K, setK] = useState(3);

  // features
  const [useCGPA, setUseCGPA] = useState(true);
  const [useLastSemGPA, setUseLastSemGPA] = useState(true);
  const [useQuiz, setUseQuiz] = useState(false);
  const [useMidterm, setUseMidterm] = useState(false);
  const [useFinal, setUseFinal] = useState(false);
  const [useAttendance, setUseAttendance] = useState(false);

  // actions
  const [fixing, setFixing] = useState(false);
  const [running, setRunning] = useState(false);
  const [savingClusters, setSavingClusters] = useState(false);

  // results
  const [assignments, setAssignments] = useState([]); // aligns with filtered order
  const [centers, setCenters] = useState([]);

  // Load students + derive features (last semester stats)
  useEffect(() => {
    (async () => {
      try {
        // ⛔️ No Firestore orderBy here (avoids index & missing-field issues)
        const stuSnap = await getDocs(collection(db, 'students'));
        const base = stuSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        // Sort safely in JS
        base.sort((a, b) => {
          const an = (a.nameLower || a.fullName || a.name || a.studentId || a.id || '').toString().toLowerCase();
          const bn = (b.nameLower || b.fullName || b.name || b.studentId || b.id || '').toString().toLowerCase();
          return an.localeCompare(bn);
        });

        const rows = [];
        const programSet = new Set(['ALL']);

        for (const s of base) {
          programSet.add(s.program || 'UNKNOWN');

          // defaults
          let lastSemGPA = 0;
          let avgQuiz = 0, avgMidterm = 0, avgFinal = 0, avgAttendance = 0;

          try {
            // pick latest semester by updatedAt (fallback createdAt)
            const semSnap = await getDocs(collection(db, 'students', s.id, 'semesters'));
            const sems = semSnap.docs.map((x) => ({ id: x.id, ...x.data() }));
            sems.sort(
              (a, b) =>
                (b?.updatedAt?.seconds || b?.createdAt?.seconds || 0) -
                (a?.updatedAt?.seconds || a?.createdAt?.seconds || 0)
            );
            const latest = sems[0];
            if (latest) {
              lastSemGPA = Number(latest.gpa ?? 0);
              const subjSnap = await getDocs(collection(db, 'students', s.id, 'semesters', latest.id, 'subjects'));
              const subs = subjSnap.docs.map((x) => ({ id: x.id, ...x.data() }));
              if (subs.length) {
                const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
                const Q = subs.map((x) => Number(x?.scores?.quiz ?? 0));
                const M = subs.map((x) => Number(x?.scores?.midterm ?? 0));
                const F = subs.map((x) => Number(x?.scores?.final ?? 0));
                const A = subs.map((x) => Number(x?.scores?.attendance ?? 0));
                avgQuiz = Number(mean(Q).toFixed(2));
                avgMidterm = Number(mean(M).toFixed(2));
                avgFinal = Number(mean(F).toFixed(2));
                avgAttendance = Number(mean(A).toFixed(2));
              }
            }
          } catch {
            // ignore per-student failures to keep UI flowing
          }

          rows.push({
            id: s.id,
            name: s.fullName || s.name || s.studentId || s.id,   // ✅ robust fallback
            program: s.program || 'UNKNOWN',
            cgpa: Number(s.cgpa ?? 0),
            lastSemGPA: Number(lastSemGPA ?? 0),
            avgQuiz, avgMidterm, avgFinal, avgAttendance,
          });
        }

        setStudents(rows);
        setPrograms(Array.from(programSet));
      } catch (e) {
        Alert.alert('Error', e?.message ?? 'Failed to load students');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Feature keys to use in k-means
  const featureKeys = useMemo(() => {
    const keys = [];
    if (useCGPA) keys.push('cgpa');
    if (useLastSemGPA) keys.push('lastSemGPA');
    if (useQuiz) keys.push('avgQuiz');
    if (useMidterm) keys.push('avgMidterm');
    if (useFinal) keys.push('avgFinal');
    if (useAttendance) keys.push('avgAttendance');
    return keys;
  }, [useCGPA, useLastSemGPA, useQuiz, useMidterm, useFinal, useAttendance]);

  // Program filter
  const filtered = useMemo(
    () => students.filter((s) => (selectedProgram === 'ALL' ? true : s.program === selectedProgram)),
    [students, selectedProgram]
  );

  // Cluster groups for display
  const clusters = useMemo(() => {
    if (!assignments.length || !filtered.length) return [];
    const out = Array.from({ length: centers.length }, () => []);
    for (let i = 0; i < assignments.length; i++) out[assignments[i]].push(filtered[i]);
    return out;
  }, [assignments, centers, filtered]);

  // Recompute GPAs/CGPAs for ALL students
  const fixAllGPA = async () => {
    try {
      setFixing(true);
      await recomputeAllStudents();
      Alert.alert('Done', 'Recomputed GPA/CGPA for all students.');
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to recompute GPAs.');
    } finally {
      setFixing(false);
    }
  };

  // Run K-Means
  const runClustering = async () => {
    if (filtered.length < K) return Alert.alert('Need more students', `At least ${K} in dataset.`);
    if (featureKeys.length === 0) return Alert.alert('Pick features', 'Select at least one feature.');
    setRunning(true);
    try {
      const { rows: norm } = zscoreNormalize(filtered, featureKeys);
      const { centers: C, assignments: A } = kmeans(norm, K, featureKeys, 100);
      setCenters(C);
      setAssignments(A);
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to run clustering.');
    } finally {
      setRunning(false);
    }
  };

  // Save cluster label back to each student in FILTERED dataset (0..K-1)
  const saveClusterLabels = async () => {
    if (!assignments.length || !filtered.length) return Alert.alert('Run clustering first');
    try {
      setSavingClusters(true);
      for (let i = 0; i < filtered.length; i++) {
        const s = filtered[i];
        await updateDoc(doc(db, 'students', s.id), { cluster: assignments[i], updatedAt: new Date() });
      }
      Alert.alert('Saved', 'Cluster labels saved to students.');
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to save clusters.');
    } finally {
      setSavingClusters(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator /></View>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Generate Result (K-Means)</Text>
      <Text style={styles.meta}>Students loaded: {students.length}</Text>

      {/* Dataset card */}
      <View style={styles.card}>
        <Text style={styles.section}>Dataset</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Program</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {programs.map((p) => (
              <TouchableOpacity
                key={p}
                style={[styles.tag, selectedProgram === p && styles.tagActive]}
                onPress={() => setSelectedProgram(p)}
              >
                <Text style={[styles.tagText, selectedProgram === p && styles.tagTextActive]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>K (clusters)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[2, 3, 4, 5].map((v) => (
              <TouchableOpacity key={v} style={[styles.kBtn, K === v && styles.kBtnActive]} onPress={() => setK(v)}>
                <Text style={[styles.kTxt, K === v && styles.kTxtActive]}>{v}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Features card */}
      <View style={styles.card}>
        <Text style={styles.section}>Features</Text>
        {[
          { key: 'CGPA', value: useCGPA, setter: setUseCGPA },
          { key: 'Last Semester GPA', value: useLastSemGPA, setter: setUseLastSemGPA },
          { key: 'Average Quiz', value: useQuiz, setter: setUseQuiz },
          { key: 'Average Midterm', value: useMidterm, setter: setUseMidterm },
          { key: 'Average Final', value: useFinal, setter: setUseFinal },
          { key: 'Average Attendance', value: useAttendance, setter: setUseAttendance },
        ].map((f) => (
          <View key={f.key} style={styles.row}>
            <Text style={styles.label}>{f.key}</Text>
            <Switch value={f.value} onValueChange={f.setter} />
          </View>
        ))}
      </View>

      {/* Actions */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <TouchableOpacity
          style={[styles.button, { flex: 1 }, fixing && { opacity: 0.7 }]}
          onPress={fixAllGPA}
          disabled={fixing}
        >
          {fixing ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Recompute GPAs</Text>}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, { flex: 1 }, savingClusters && { opacity: 0.7 }]}
          onPress={saveClusterLabels}
          disabled={savingClusters}
        >
          {savingClusters ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save Clusters</Text>}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={[styles.button, { marginTop: 12 }, running && { opacity: 0.7 }]} onPress={runClustering} disabled={running}>
        {running ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Run K-Means</Text>}
      </TouchableOpacity>

      {/* Results */}
      {centers.length > 0 && assignments.length > 0 && (
        <View style={{ marginTop: 16, gap: 12 }}>
          <Text style={styles.section}>Clusters</Text>

          {(() => {
            const groups = clusters;
            return groups.map((group, idx) => {
              const avg = (arr, key) =>
                arr.length ? (arr.reduce((a, r) => a + Number(r[key] ?? 0), 0) / arr.length).toFixed(2) : '0.00';
              return (
                <View key={idx} style={styles.clusterCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.clusterTitle}>Cluster {idx + 1}</Text>
                    <Chip text={`${group.length}`} />
                  </View>
                  <Text style={styles.metaSmall}>
                    Avg CGPA: {avg(group, 'cgpa')} · LastSem: {avg(group, 'lastSemGPA')} · Quiz: {avg(group, 'avgQuiz')} · Mid: {avg(group, 'avgMidterm')} · Final: {avg(group, 'avgFinal')} · Att: {avg(group, 'avgAttendance')}
                  </Text>

                  <View style={{ marginTop: 8, gap: 8 }}>
                    {group.map((s) => (
                      <View key={s.id} style={styles.studentRow}>
                        <Text style={styles.studentName}>{s.name}</Text>
                        <Chip text={s.program} style={{ backgroundColor: '#f0f0f0' }} />
                      </View>
                    ))}
                    {group.length === 0 && <Text style={styles.metaSmall}>No students in this cluster.</Text>}
                  </View>
                </View>
              );
            });
          })()}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '800' },
  meta: { fontSize: 12, color: '#666', marginTop: 4 },
  card: { marginTop: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee', borderRadius: 12, padding: 14 },
  section: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  label: { fontSize: 14, fontWeight: '600', color: '#333' },
  tag: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#ddd', marginRight: 8 },
  tagActive: { backgroundColor: '#c4162a', borderColor: '#c4162a' },
  tagText: { fontSize: 12, color: '#333' },
  tagTextActive: { color: '#fff' },
  kBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#ddd' },
  kBtnActive: { backgroundColor: '#c4162a', borderColor: '#c4162a' },
  kTxt: { fontSize: 12, color: '#333' },
  kTxtActive: { color: '#fff' },
  button: { backgroundColor: '#c4162a', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },

  chip: { backgroundColor: '#c4162a', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  clusterCard: { borderWidth: 1, borderColor: '#eee', borderRadius: 12, padding: 14 },
  clusterTitle: { fontSize: 16, fontWeight: '800', color: '#111' },
  metaSmall: { fontSize: 11, color: '#666', marginTop: 6 },

  studentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  studentName: { fontSize: 13, fontWeight: '600', color: '#111' },
});
