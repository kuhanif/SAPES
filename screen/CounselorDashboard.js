// screen/CounselorDashboard.js
// Clean, professional dashboard with live stats and quick actions (read‑only)

import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, SafeAreaView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { db } from '../firebaseConfig';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';

const RED = '#c4162a';

function Stat({ icon, label, value }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={18} color={RED} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Card({ icon, title, subtitle, onPress }) {
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <View style={styles.cardIconWrap}>
        <Ionicons name={icon} size={24} color="#fff" />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.cardSub}>{subtitle}</Text>}
    </TouchableOpacity>
  );
}

export default function CounselorDashboard() {
  const navigation = useNavigation();
  const [busy, setBusy] = useState(true);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    (async () => {
      setBusy(true);
      try {
        const sSnap = await getDocs(collection(db, 'students'));
        const list = [];
        for (const sDoc of sSnap.docs) {
          const sid = sDoc.id;
          const semQ = query(collection(db, 'students', sid, 'semesters'), orderBy('createdAt', 'desc'));
          const semSnap = await getDocs(semQ);
          const latest = semSnap.docs[0]?.data();
          list.push({ sid, gpa: Number(latest?.gpa ?? 0) });
        }
        setRows(list);
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  const stats = useMemo(() => {
    const total = rows.length;
    const atRisk = rows.filter(r => (r.gpa ?? 0) < 2.0).length;
    const avg = total ? (rows.reduce((a, b) => a + (b.gpa ?? 0), 0) / total) : 0;
    return { total, atRisk, avg: avg.toFixed(2) };
  }, [rows]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Counselor Dashboard</Text>
        <Text style={styles.heroSub}>Track performance & contact students</Text>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        {busy ? (
          <View style={{ flex: 1, alignItems: 'center', paddingVertical: 24 }}><ActivityIndicator /></View>
        ) : (
          <>
            <Stat icon="people" label="Students" value={stats.total} />
            <Stat icon="warning" label="At‑risk" value={stats.atRisk} />
            <Stat icon="stats-chart" label="Avg GPA" value={stats.avg} />
          </>
        )}
      </View>

      {/* Actions */}
      <View style={styles.grid}>
        <Card
          icon="analytics"
          title="Student Performance"
          subtitle="Search, filter, export"
          onPress={() => navigation.navigate('CounselorPerformanceList')}
        />
        <Card
          icon="alert-circle"
          title="At‑risk Focus"
          subtitle="GPA < 2.0"
          onPress={() => navigation.navigate('CounselorPerformanceList', { initialAtRisk: true, initialSortBy: 'GPA_ASC' })}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: RED,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    ...Platform.select({
      android: { elevation: 4 },
      ios: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
    }),
  },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.85)', marginTop: 4 },

  statsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, marginTop: 12 },
  stat: {
    flex: 1, backgroundColor: '#fff', padding: 12, borderRadius: 12,
    borderWidth: 1, borderColor: '#eee', alignItems: 'center',
  },
  statIcon: {
    width: 26, height: 26, borderRadius: 6, backgroundColor: 'rgba(196,22,42,0.08)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  statValue: { fontSize: 18, fontWeight: '800', color: '#111' },
  statLabel: { color: '#6b7280', marginTop: 2, fontSize: 12 },

  grid: {
    flexDirection: 'row', gap: 12, padding: 14, flexWrap: 'wrap',
  },
  card: {
    flexGrow: 1, flexBasis: '48%', backgroundColor: RED, borderRadius: 16, padding: 16,
    minHeight: 120, justifyContent: 'center',
    ...Platform.select({
      android: { elevation: 3 },
      ios: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
    }),
  },
  cardIconWrap: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  cardTitle: { color: '#fff', fontWeight: '800', fontSize: 16 },
  cardSub: { color: 'rgba(255,255,255,0.9)', marginTop: 2 },
});
