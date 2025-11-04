// screen/CounselorPerformanceList.js
// Read‑only list with search, at‑risk filter, sorting, CSV export.
// Now with robust name resolution across multiple possible field names.

import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, FlatList, TouchableOpacity, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { collection, getDocs, doc, getDoc, query, orderBy } from 'firebase/firestore';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

function riskLevel(gpa) {
  if (gpa >= 3.0) return { label: 'Low', color: '#10b981' };
  if (gpa >= 2.0) return { label: 'Medium', color: '#f59e0b' };
  return { label: 'High', color: '#ef4444' };
}

// Build a decent name from various possible fields
function resolveName(fromStudentDoc = {}, fromUserDoc = {}) {
  const s = fromStudentDoc || {};
  const u = fromUserDoc || {};

  // common keys we might encounter
  const candidates = [
    s.name, s.fullName, s.full_name, s.studentName, s.displayName,
    s.firstName && s.lastName ? `${s.firstName} ${s.lastName}` : undefined,
    u.name, u.fullName, u.displayName,
    u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : undefined,
  ].filter(Boolean);

  let name = (candidates[0] || '').toString().trim();

  // derive from email if still empty
  if (!name) {
    const email = (s.email || u.email || '').toString().trim();
    if (email.includes('@')) {
      const base = email.split('@')[0];
      if (base) {
        name = base
          .replace(/[._-]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        // Capitalize words
        name = name
          .split(' ')
          .map(w => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ');
      }
    }
  }

  return name || 'Unnamed';
}

export default function CounselorPerformanceList() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [qtext, setQtext] = useState('');
  const [atRiskOnly, setAtRiskOnly] = useState(false);
  const [sortBy, setSortBy] = useState('GPA_ASC'); // GPA_ASC | GPA_DESC | NAME

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const sSnap = await getDocs(collection(db, 'students'));
        const result = [];

        for (const sDoc of sSnap.docs) {
          const student = { id: sDoc.id, ...sDoc.data() };

          // latest semester GPA
          let latestGPA = 0;
          try {
            const semQ = query(collection(db, 'students', student.id, 'semesters'), orderBy('createdAt', 'desc'));
            const semSnap = await getDocs(semQ);
            const latest = semSnap.docs[0]?.data();
            latestGPA = Number(latest?.gpa ?? 0);
          } catch {}

          // optional user doc
          let userDoc = {};
          if (student.uid) {
            try {
              const u = await getDoc(doc(db, 'users', student.uid));
              if (u.exists()) userDoc = u.data() || {};
            } catch {}
          }

          const name = resolveName(student, userDoc);
          const email = (student.email || userDoc.email || '-').toString();
          const phone = (student.phone || userDoc.phone || '-').toString();

          result.push({
            id: student.id,
            name,
            email,
            phone,
            latestGPA: latestGPA || 0,
          });
        }

        setRows(result);
      } catch (e) {
        Alert.alert('Error', e?.message || 'Failed to load students');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredSorted = useMemo(() => {
    const t = qtext.trim().toLowerCase();
    let list = rows.filter(r => {
      if (atRiskOnly && (r.latestGPA ?? 0) >= 2.0) return false;
      if (!t) return true;
      return (
        r.name.toLowerCase().includes(t) ||
        r.email.toLowerCase().includes(t) ||
        r.phone.toLowerCase().includes(t)
      );
    });
    if (sortBy === 'GPA_ASC') list.sort((a, b) => (a.latestGPA ?? 0) - (b.latestGPA ?? 0));
    if (sortBy === 'GPA_DESC') list.sort((a, b) => (b.latestGPA ?? 0) - (a.latestGPA ?? 0));
    if (sortBy === 'NAME') list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [rows, qtext, atRiskOnly, sortBy]);

  const exportCSV = async () => {
    try {
      const header = ['Student ID', 'Name', 'Email', 'Phone', 'GPA', 'Risk'];
      const lines = [header.join(',')];
      filteredSorted.forEach(r => {
        const risk = riskLevel(r.latestGPA).label;
        const row = [
          r.id,
          `"${(r.name || '').replace(/"/g, '""')}"`,
          `"${(r.email || '').replace(/"/g, '""')}"`,
          `"${(r.phone || '').replace(/"/g, '""')}"`,
          (r.latestGPA ?? 0).toFixed(2),
          risk,
        ];
        lines.push(row.join(','));
      });
      const csv = lines.join('\n');
      const path = FileSystem.cacheDirectory + `performance_${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(path, { mimeType: 'text/csv', dialogTitle: 'Export Performance CSV' });
    } catch (e) {
      Alert.alert('Export failed', e?.message || 'Could not create CSV');
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator /></View>;

  return (
    <View style={styles.container}>
      {/* Top controls */}
      <View style={styles.toolbar}>
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color="#6b7280" />
          <TextInput
            style={styles.search}
            placeholder="Search name, email, phone…"
            value={qtext}
            onChangeText={setQtext}
            autoCapitalize="none"
          />
        </View>

        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[styles.toggle, atRiskOnly && styles.toggleOn]}
            onPress={() => setAtRiskOnly(v => !v)}
          >
            <Ionicons name="alert-circle" size={14} color={atRiskOnly ? '#fff' : '#111'} />
            <Text style={[styles.toggleText, atRiskOnly && { color: '#fff' }]}>At‑risk (GPA &lt; 2.0)</Text>
          </TouchableOpacity>

          <View style={styles.sortGroup}>
            <TouchableOpacity
              style={[styles.sortBtn, sortBy === 'GPA_ASC' && styles.sortOn]}
              onPress={() => setSortBy('GPA_ASC')}
            >
              <Text style={[styles.sortText, sortBy === 'GPA_ASC' && styles.sortTextOn]}>GPA ↑</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortBtn, sortBy === 'GPA_DESC' && styles.sortOn]}
              onPress={() => setSortBy('GPA_DESC')}
            >
              <Text style={[styles.sortText, sortBy === 'GPA_DESC' && styles.sortTextOn]}>GPA ↓</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sortBtn, sortBy === 'NAME' && styles.sortOn]}
              onPress={() => setSortBy('NAME')}
            >
              <Text style={[styles.sortText, sortBy === 'NAME' && styles.sortTextOn]}>Name</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.exportBtn} onPress={exportCSV}>
            <Ionicons name="download-outline" size={18} color="#fff" />
            <Text style={styles.exportText}>Export CSV</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      <FlatList
        data={filteredSorted}
        keyExtractor={(i) => i.id}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 12 }}
        renderItem={({ item }) => {
          const r = riskLevel(item.latestGPA || 0);
          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation.navigate('CounselorPerformanceDetail', { sid: item.id })}
            >
              <View style={[styles.badge, { backgroundColor: r.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  GPA: {item.latestGPA?.toFixed(2) ?? '0.00'}  •  Risk: {r.label}
                </Text>
                <Text style={styles.metaSmall}>{item.email}  •  {item.phone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No students found.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#fff', padding:16 },
  center: { flex:1, alignItems:'center', justifyContent:'center' },

  toolbar: { gap: 10 },
  searchRow: {
    flexDirection:'row', alignItems:'center',
    borderWidth:1, borderColor:'#e5e7eb', borderRadius:12, paddingHorizontal:10, paddingVertical:8,
  },
  search: { marginLeft:8, flex:1 },

  controlsRow: { flexDirection:'row', alignItems:'center', flexWrap:'wrap', gap:8 },

  toggle: {
    flexDirection:'row', alignItems:'center', gap:6,
    paddingVertical:8, paddingHorizontal:12, borderRadius:10,
    borderWidth:1, borderColor:'#e5e7eb',
  },
  toggleOn: { backgroundColor:'#c4162a', borderColor:'#c4162a' },
  toggleText: { color:'#111', fontWeight:'600', fontSize:12 },

  sortGroup: { flexDirection:'row', alignItems:'center', gap:6 },
  sortBtn: {
    paddingVertical:8, paddingHorizontal:12, borderRadius:10,
    borderWidth:1, borderColor:'#e5e7eb',
  },
  sortOn: { backgroundColor:'#111', borderColor:'#111' },
  sortText: { color:'#111', fontWeight:'600', fontSize:12 },
  sortTextOn: { color:'#fff' },

  exportBtn: {
    marginLeft: 'auto',
    flexDirection:'row', alignItems:'center', gap:6,
    backgroundColor:'#c4162a', paddingHorizontal:12, paddingVertical:10, borderRadius:10,
  },
  exportText: { color:'#fff', fontWeight:'700', fontSize:12 },

  row: { flexDirection:'row', alignItems:'center', backgroundColor:'#f9fafb', borderRadius:12, padding:14 },
  badge: { width:10, height:10, borderRadius:5, marginRight:10 },
  name: { fontWeight:'800', color:'#111' },
  meta: { color:'#111', marginTop:2 },
  metaSmall: { color:'#6b7280', marginTop:2, fontSize:12 },
  empty: { textAlign:'center', color:'#6b7280', marginTop: 40 },
});
