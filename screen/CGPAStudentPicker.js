// screen/CGPAStudentPicker.js
// Simple list of all students → CGPASummaryScreen.
// Robust to different field names (fullName | name | studentId).

import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, FlatList, TouchableOpacity
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { collection, onSnapshot } from 'firebase/firestore';

const labelOf = (s) =>
  (s?.fullName || s?.name || s?.studentId || '').toString();

export default function CGPAStudentPicker() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'students'), (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      rows.sort((a, b) => labelOf(a).localeCompare(labelOf(b)));
      setStudents(rows);
      setLoading(false);
    }, (err) => {
      console.log('cgpa picker onSnapshot error:', err);
      setLoading(false);
    });
    return unsub;
  }, []);

  const open = (s) => {
    navigation.navigate('CGPASummaryScreen', { sid: s.id, name: labelOf(s) });
  };

  const item = ({ item }) => (
    <TouchableOpacity style={styles.card} onPress={() => open(item)}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{labelOf(item) || '(Unnamed)'}</Text>
        <Text style={styles.sub}>
          Program: {item?.program || '-'}
        </Text>
        <Text style={styles.subDim}>CGPA: {Number(item?.cgpa ?? 0)}</Text>
      </View>
      <Text style={styles.chev}>›</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.center}><ActivityIndicator /></View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={students}
        keyExtractor={(it) => it.id}
        renderItem={item}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={{ color: '#6B7280' }}>No students found.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee',
    marginBottom: 12,
  },
  title: { fontSize: 16, fontWeight: '700', color: '#111' },
  sub: { marginTop: 4, color: '#374151' },
  subDim: { marginTop: 2, color: '#6B7280' },
  chev: { fontSize: 22, color: '#9CA3AF', paddingHorizontal: 6 },
});
