// screen/StudentManageScreen.js
import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, FlatList,
  TouchableOpacity, Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import {
  collection, onSnapshot, deleteDoc, doc
} from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';

const prettyName = (s) =>
  (s?.fullName || s?.name || s?.studentId || '').toString();

export default function StudentManageScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);

  // live listener – no orderBy (no index needed)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'students'), (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // safe client-side sort
      rows.sort((a, b) => prettyName(a).localeCompare(prettyName(b)));
      setStudents(rows);
      setLoading(false);
    }, (err) => {
      console.log('students onSnapshot error:', err);
      setLoading(false);
    });
    return unsub;
  }, []);

  const onEdit = (sid) => {
    // your AddStudentScreen already supports edit via params.sid
    navigation.navigate('AddStudent', { sid });
  };

  const onDelete = async (sid, name) => {
    Alert.alert(
      'Delete student?',
      `This will remove ${name} (root doc). Semester/subject subcollections (if any) will remain in Firestore as orphans.\n\nProceed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'students', sid));
            } catch (e) {
              Alert.alert('Delete failed', e?.message ?? 'Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => {
    const name = prettyName(item) || '(Unnamed)';
    const program = item?.program || '-';
    const email = item?.email || '';
    const sid = item?.studentId || item?.id;

    return (
      <TouchableOpacity style={styles.card} onPress={() => onEdit(item.id)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{name}</Text>
          <Text style={styles.sub}>
            {sid}{program ? `  •  ${program}` : ''}
          </Text>
          {!!email && <Text style={styles.subDim}>{email}</Text>}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity onPress={() => onEdit(item.id)} style={styles.iconBtn}>
            <Ionicons name="create-outline" size={20} color="#374151" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onDelete(item.id, name)} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color="#B91C1C" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={students}
        keyExtractor={(it) => it.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No students found.</Text>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => navigation.navigate('AddStudent')}
            >
              <Ionicons name="person-add" color="#fff" size={18} />
              <Text style={styles.addTxt}>Add Student</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={{ padding: 16 }}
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
  actions: { flexDirection: 'row', marginLeft: 10 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  empty: { alignItems: 'center', marginTop: 40, gap: 12 },
  emptyText: { color: '#6B7280' },
  addBtn: {
    flexDirection: 'row', gap: 8,
    backgroundColor: '#c4162a',
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 10
  },
  addTxt: { color: '#fff', fontWeight: '700' },
});
