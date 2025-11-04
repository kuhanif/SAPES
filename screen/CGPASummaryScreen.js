// screen/CGPASummaryScreen.js
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, FlatList, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { collection, getDocs, doc, updateDoc, serverTimestamp } from 'firebase/firestore';

function calcSemesterFromSubjects(subjects = []) {
  let totalQ = 0, totalC = 0;
  subjects.forEach((s) => { totalQ += (Number(s.gradePoint||0) * Number(s.creditHours||0)); totalC += Number(s.creditHours||0); });
  const gpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  return { gpa, totalCredits: totalC };
}
function calcCGPA(semSummaries = []) {
  let totalQ = 0, totalC = 0;
  semSummaries.forEach((s) => { totalQ += Number(s.gpa||0) * Number(s.totalCredits||0); totalC += Number(s.totalCredits||0); });
  const cgpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  return { cgpa, totalCredits: totalC };
}

export default function CGPASummaryScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const sid = params?.sid;
  const fullName = params?.fullName;

  const [loading, setLoading] = useState(true);
  const [semesters, setSemesters] = useState([]);

  // Add a header button → jump to GPA manager (SemesterScreen)
  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: fullName ? `${fullName} — CGPA` : 'CGPA',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.navigate('SemesterScreen', { sid, fullName })}
          style={{ paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ color: '#c4162a', fontWeight: '700' }}>Manage GPA</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, sid, fullName]);

  // load semesters + subjects
  useEffect(() => {
    (async () => {
      try {
        const semSnap = await getDocs(collection(db, 'students', sid, 'semesters'));
        const rows = [];
        for (const semDoc of semSnap.docs) {
          const semId = semDoc.id;
          const semData = semDoc.data();
          const subjSnap = await getDocs(collection(db, 'students', sid, 'semesters', semId, 'subjects'));
          const subjects = subjSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const { gpa, totalCredits } = calcSemesterFromSubjects(subjects);
          rows.push({ id: semId, title: semData.title || semId, gpa, totalCredits, subjects });
        }
        setSemesters(rows);
      } catch (e) {
        Alert.alert('Error', e?.message ?? 'Failed to load CGPA data');
      } finally {
        setLoading(false);
      }
    })();
  }, [sid]);

  const { cgpa, totalCredits } = useMemo(() => calcCGPA(semesters), [semesters]);

  const persistToStudent = async () => {
    try {
      await updateDoc(doc(db, 'students', sid), {
        cgpa,
        cgpaCredits: totalCredits,
        updatedAt: serverTimestamp(),
      });
      Alert.alert('Saved', 'CGPA updated on student profile.');
    } catch (e) {
      Alert.alert('Error', e?.message ?? 'Failed to save CGPA.');
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator /></View>;

  // Empty state CTA → takes you to SemesterScreen where you can +Add semester
  const EmptySemesters = () => (
    <View style={{ marginTop: 12 }}>
      <Text style={styles.meta}>No semesters found.</Text>
      <TouchableOpacity
        style={[styles.button, { marginTop: 10 }]}
        onPress={() => navigation.navigate('SemesterScreen', { sid, fullName })}
      >
        <Text style={styles.buttonText}>Add a Semester</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Summary header */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Overall CGPA</Text>
        <Text style={styles.cgpaValue}>{cgpa}</Text>
        <Text style={styles.meta}>Total Credits: {totalCredits}</Text>

        <TouchableOpacity style={styles.saveBtn} onPress={persistToStudent}>
          <Text style={styles.saveTxt}>Save to Student Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Semester breakdown */}
      <Text style={styles.sectionTitle}>Semesters</Text>
      {semesters.length === 0 ? (
        <EmptySemesters />
      ) : (
        <FlatList
          data={[...semesters].sort((a,b)=>a.title>b.title?1:-1)}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={styles.semCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.semTitle}>{item.title}</Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('SubjectListScreen', { sid, semId: item.id, title: item.title })}
                >
                  <Text style={{ color:'#c4162a', fontWeight:'700' }}>Open</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.meta}>GPA: {item.gpa} | Credits: {item.totalCredits}</Text>
              <View style={{ marginTop: 8 }}>
                {item.subjects.map((s) => (
                  <View key={s.id} style={styles.subjRow}>
                    <Text style={styles.subjName}>{s.code} — {s.name}</Text>
                    <Text style={styles.subjMeta}>CH: {s.creditHours ?? 0} | GP: {s.gradePoint ?? 0}</Text>
                  </View>
                ))}
                {item.subjects.length === 0 && <Text style={styles.meta}>No subjects.</Text>}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center:{flex:1,alignItems:'center',justifyContent:'center'},
  container:{flex:1,padding:20,backgroundColor:'#fff'},
  summaryCard:{backgroundColor:'#fff',borderWidth:1,borderColor:'#eee',borderRadius:12,padding:16,marginBottom:16},
  summaryTitle:{fontSize:14,fontWeight:'700',color:'#444'},
  cgpaValue:{fontSize:32,fontWeight:'800',color:'#111', marginTop:6},
  meta:{fontSize:12,color:'#666', marginTop:4},
  saveBtn:{marginTop:12, backgroundColor:'#c4162a', padding:12, borderRadius:10, alignItems:'center'},
  saveTxt:{color:'#fff', fontWeight:'700'},
  sectionTitle:{fontSize:18,fontWeight:'800', marginTop:10, marginBottom:8},
  semCard:{backgroundColor:'#fff', borderWidth:1, borderColor:'#eee', borderRadius:12, padding:14},
  semTitle:{fontSize:16,fontWeight:'700', color:'#111'},
  subjRow:{marginTop:6},
  subjName:{fontSize:13, fontWeight:'600', color:'#111'},
  subjMeta:{fontSize:12, color:'#666', marginTop:2},
  button:{ backgroundColor:'#c4162a', padding:12, borderRadius:10, alignItems:'center' },
  buttonText:{ color:'#fff', fontWeight:'700' },
});
