// screen/SemesterScreen.js
// Lists semesters for a student (sid). No orderBy required.
// Lets you open a semester (subjects) and delete a semester (root doc only).

import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, FlatList,
  TouchableOpacity, Alert
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import {
  collection, onSnapshot, deleteDoc, doc
} from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';

export default function SemesterScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const sid = params?.sid;
  const studentName = params?.name || '';

  const [loading, setLoading] = useState(true);
  const [sems, setSems] = useState([]);

  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'GPA',
      headerRight: () => (
        <TouchableOpacity onPress={() => navigation.navigate('SubjectFormScreen', { sid, semId: '__NEW__' })}>
          <Text style={{ color: '#c4162a', fontWeight: '700' }}>+ Add</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, sid]);

  useEffect(() => {
    if (!sid) return;
    const ref = collection(db, 'students', sid, 'semesters');
    const unsub = onSnapshot(ref, (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // stable client sort: newest first using updatedAt/createdAt text or timestamp; fall back to id
      rows.sort((a, b) => {
        const aT = a?.updatedAt?.seconds || a?.createdAt?.seconds || 0;
        const bT = b?.updatedAt?.seconds || b?.createdAt?.seconds || 0;
        if (bT !== aT) return bT - aT;
        return (b?.id || '').localeCompare(a?.id || '');
      });
      setSems(rows);
      setLoading(false);
    }, (err) => {
      console.log('semesters onSnapshot error:', err);
      setLoading(false);
    });
    return unsub;
  }, [sid]);

  const openSemester = (semId, semLabel) => {
    navigation.navigate('SubjectListScreen', { sid, semId, semLabel, studentName });
  };

  const deleteSemester = async (semId, label) => {
    Alert.alert(
      'Delete semester?',
      `Remove semester "${label}". Subjects will remain as orphans unless you remove them manually.\n\nProceed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'students', sid, 'semesters', semId));
            } catch (e) {
              Alert.alert('Delete failed', e?.message ?? 'Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => {
    const label = item?.label || item?.name || item?.id || 'Semester';
    const gpa = Number(item?.gpa ?? 0);
    const ch  = Number(item?.totalCredits ?? 0);

    return (
      <TouchableOpacity style={styles.card} onPress={() => openSemester(item.id, label)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{label.toString().toUpperCase()}</Text>
          <Text style={styles.sub}>GPA: {gpa} · CH: {ch}</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity onPress={() => openSemester(item.id, label)} style={styles.iconBtn}>
            <Ionicons name="chevron-forward" size={20} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => deleteSemester(item.id, label)} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color="#B91C1C" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator /></View>;
  }

  return (
    <View style={styles.container}>
      {sems.length === 0 && (
        <Text style={{ color: '#6B7280', margin: 16 }}>
          No semesters. Tap “+ Add”.
        </Text>
      )}
      <FlatList
        data={sems}
        keyExtractor={(it) => it.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
      />

      <TouchableOpacity
        style={styles.bottomBtn}
        onPress={() => navigation.navigate('CGPASummaryScreen', { sid, name: studentName })}
      >
        <Text style={styles.bottomTxt}>View CGPA Summary</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, backgroundColor: '#fff',
    borderRadius: 12, borderWidth: 1, borderColor: '#eee',
    marginBottom: 12,
  },
  title: { fontSize: 16, fontWeight: '800', color: '#111' },
  sub: { marginTop: 4, color: '#374151' },
  actions: { flexDirection: 'row', marginLeft: 8 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  bottomBtn: {
    margin: 16, backgroundColor: '#c4162a',
    padding: 14, borderRadius: 10, alignItems: 'center'
  },
  bottomTxt: { color: '#fff', fontWeight: '700' },
});
