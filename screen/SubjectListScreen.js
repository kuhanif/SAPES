// screen/SubjectListScreen.js
// Shows all subjects in a semester. Robust to imported docs (missing fields).
// Lets you add, edit, and delete subjects.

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

const toNum = (v) => (isNaN(Number(v)) ? 0 : Number(v));

export default function SubjectListScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const sid    = params?.sid;
  const semId  = params?.semId;
  const semLbl = params?.semLabel || semId;

  const [loading, setLoading] = useState(true);
  const [subs, setSubs] = useState([]);

  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: semLbl ? semLbl.toString().toUpperCase() : 'Subjects',
      headerRight: () => (
        <TouchableOpacity onPress={() => navigation.navigate('SubjectFormScreen', { sid, semId })}>
          <Text style={{ color: '#c4162a', fontWeight: '700' }}>+ Add</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, sid, semId, semLbl]);

  useEffect(() => {
    if (!sid || !semId) return;
    const ref = collection(db, 'students', sid, 'semesters', semId, 'subjects');
    const unsub = onSnapshot(ref, (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // client sort by code or name
      rows.sort((a, b) =>
        (a?.code || a?.name || a?.id || '').toString()
          .localeCompare((b?.code || b?.name || b?.id || '').toString())
      );
      setSubs(rows);
      setLoading(false);
    }, (err) => {
      console.log('subjects onSnapshot error:', err);
      setLoading(false);
    });
    return unsub;
  }, [sid, semId]);

  const editSubject = (sub) => {
    navigation.navigate('SubjectEditScreen', { sid, semId, subjId: sub.id });
  };

  const deleteSubject = async (sub) => {
    Alert.alert(
      'Delete subject?',
      `${sub?.code || sub?.name || 'Subject'}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'students', sid, 'semesters', semId, 'subjects', sub.id));
            } catch (e) {
              Alert.alert('Delete failed', e?.message ?? 'Please try again.');
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => {
    const code = item?.code || '';
    const name = item?.name || '';
    const ch   = toNum(item?.creditHours);
    const gp   = toNum(item?.gradePoint);

    return (
      <View style={styles.card}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {code}{code && name ? ' — ' : ''}{name}
          </Text>
          <Text style={styles.sub}>CH: {ch} · GP: {gp}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity onPress={() => editSubject(item)} style={styles.iconBtn}>
            <Ionicons name="create-outline" size={20} color="#374151" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => deleteSubject(item)} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color="#B91C1C" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator /></View>;

  return (
    <View style={styles.container}>
      {subs.length === 0 && (
        <Text style={{ color: '#6B7280', margin: 16 }}>
          No subjects yet.
        </Text>
      )}
      <FlatList
        data={subs}
        keyExtractor={(it) => it.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
      />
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
  title: { fontSize: 15, fontWeight: '700', color: '#111' },
  sub: { marginTop: 4, color: '#374151' },
  actions: { flexDirection: 'row', marginLeft: 8 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
});
