// screen/CounselorPerformanceDetail.js
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Linking, TouchableOpacity, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { doc, getDoc, collection, getDocs, orderBy, query, limit } from 'firebase/firestore';

export default function CounselorPerformanceDetail() {
  const { params } = useRoute();
  const sid = params?.sid;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [semesters, setSemesters] = useState([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const sDoc = await getDoc(doc(db, 'students', sid));
        if (!sDoc.exists()) { setStudent(null); return; }
        const s = { id: sDoc.id, ...sDoc.data() };

        if (s.uid) {
          try {
            const u = await getDoc(doc(db, 'users', s.uid));
            if (u.exists()) {
              const ud = u.data();
              s.name = s.name || ud.name || s.name;
              s.email = s.email || ud.email || s.email;
              s.phone = s.phone || ud.phone || s.phone;
            }
          } catch {}
        }
        setStudent(s);

        const semQ = query(collection(db, 'students', sid, 'semesters'), orderBy('createdAt', 'desc'));
        const semSnap = await getDocs(semQ);
        const sems = [];
        for (const d of semSnap.docs) {
          const data = { id: d.id, ...d.data() };
          const subjQ = query(collection(db, 'students', sid, 'semesters', d.id, 'subjects'), limit(3));
          const subjSnap = await getDocs(subjQ);
          data.subjects = subjSnap.docs.map(sj => ({ id: sj.id, ...sj.data() }));
          sems.push(data);
        }
        setSemesters(sems);
      } finally {
        setLoading(false);
      }
    })();
  }, [sid]);

  if (loading) return <View style={styles.center}><ActivityIndicator/></View>;
  if (!student) return <View style={styles.center}><Text>Student not found.</Text></View>;

  const call = () => student.phone && Linking.openURL(`tel:${student.phone}`);
  const email = () => student.email && Linking.openURL(`mailto:${student.email}`);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.name}>{student.name || 'Unnamed'}</Text>
        <Text style={styles.meta}>Email: {student.email || '-'}</Text>
        <Text style={styles.meta}>Phone: {student.phone || '-'}</Text>

        <View style={styles.actions}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#2563eb' }]} onPress={email} disabled={!student.email}>
            <Ionicons name="mail" size={16} color="#fff" />
            <Text style={styles.actionText}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#10b981' }]} onPress={call} disabled={!student.phone}>
            <Ionicons name="call" size={16} color="#fff" />
            <Text style={styles.actionText}>Call</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Semesters</Text>
      <FlatList
        data={semesters}
        keyExtractor={(i) => i.id}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 20 }}
        renderItem={({ item }) => (
          <View style={styles.semCard}>
            <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center' }}>
              <Text style={styles.semTitle}>{item.name || item.id}</Text>
              <Text style={styles.semGPA}>GPA: {(item.gpa ?? 0).toFixed(2)}</Text>
            </View>
            <Text style={styles.semMeta}>Credits: {item.totalCredits ?? 0}</Text>
            {item.subjects?.length ? (
              <View style={{ marginTop: 8 }}>
                {item.subjects.map((sj) => (
                  <Text key={sj.id} style={styles.subjLine}>
                    • {sj.code || 'SUBJ'} — {sj.name || 'Subject'} ({sj.creditHours ?? 0} ch): {sj.totalScore ?? 0}%
                  </Text>
                ))}
              </View>
            ) : (
              <Text style={styles.semMeta}>No subjects snapshot.</Text>
            )}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No semesters found.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#fff', padding:16 },
  center: { flex:1, alignItems:'center', justifyContent:'center' },

  card: { backgroundColor:'#f9fafb', borderRadius:12, padding:14 },
  name: { fontSize:18, fontWeight:'800', color:'#111' },
  meta: { color:'#6b7280', marginTop: 2 },
  actions: { flexDirection:'row', gap:10, marginTop: 12 },
  actionBtn: { flexDirection:'row', alignItems:'center', gap:6, paddingVertical:10, paddingHorizontal:14, borderRadius:10 },
  actionText: { color:'#fff', fontWeight:'700' },

  sectionTitle: { fontWeight:'800', color:'#111', marginTop:16 },

  semCard: { backgroundColor:'#fff', borderRadius:12, padding:12, borderWidth:1, borderColor:'#eee' },
  semTitle: { fontWeight:'700', color:'#111' },
  semGPA: { fontWeight:'800', color:'#111' },
  semMeta: { color:'#6b7280', marginTop: 4, fontSize:12 },
  subjLine: { color:'#111', marginTop: 4, fontSize: 13 },

  empty: { textAlign:'center', color:'#6b7280', marginTop: 30 },
});
