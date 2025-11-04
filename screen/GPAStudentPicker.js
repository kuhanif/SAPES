// screen/GPAStudentPicker.js
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function GPAStudentPicker() {
  const navigation = useNavigation();
  const route = useRoute();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'GPA Performance' });
  }, [navigation]);

  useEffect(() => {
    // No orderBy so we never miss docs with missing fields
    const unsub = onSnapshot(collection(db, 'students'), (snap) => {
      const arr = [];
      snap.forEach((d) => {
        const x = d.data();
        arr.push({
          id: d.id,
          studentId: x.studentId || d.id,
          name: x.name || x.fullName || 'Unnamed',
          email: x.email || '',
          phone: x.phone || '',
        });
      });
      setItems(arr);
      setLoading(false);
    });
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = [...items].sort((a, b) => a.name.localeCompare(b.name) || a.studentId.localeCompare(b.studentId));
    if (!q) return base;
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const openSemesters = (s) => {
    navigation.navigate('SemesterScreen', { sid: s.studentId, studentName: s.name });
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.card} onPress={() => openSemesters(item)}>
      <Text style={styles.name}>{item.name}</Text>
      <Text style={styles.small}>{item.studentId}</Text>
      {!!item.email && <Text style={styles.small}>{item.email}</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ padding: 16 }}>
        <TextInput
          style={styles.search}
          placeholder="Search name, id, email…"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          ListEmptyComponent={<Text style={{ textAlign: 'center', marginTop: 40, color: '#6b7280' }}>No students found.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12 },
  card: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 14, marginBottom: 12, backgroundColor: '#fff' },
  name: { fontWeight: '800', marginBottom: 2, color: '#111' },
  small: { color: '#6b7280', marginTop: 2 },
});
