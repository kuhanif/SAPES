// screen/HopDashboard.js
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

const Card = ({ icon, title, onPress }) => (
  <TouchableOpacity style={styles.card} onPress={onPress}>
    <View style={styles.iconWrap}>
      <Ionicons name={icon} size={28} color="#fff" />
    </View>
    <Text style={styles.cardTitle}>{title}</Text>
  </TouchableOpacity>
);

export default function HopDashboard() {
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>HOP Dashboard</Text>
      <Text style={styles.sub}>Manage Students & Performance</Text>

      <View style={styles.grid}>
        <Card icon="person-add" title="Add Student"
          onPress={() => navigation.navigate('AddStudent')} />
        <Card icon="people" title="Manage Students"
          onPress={() => navigation.navigate('StudentManage')} />
        <Card icon="trending-up" title="GPA Performance"
          onPress={() => navigation.navigate('GPAStudentPicker')} />
        <Card icon="bar-chart" title="CGPA Performance"
          onPress={() => navigation.navigate('CGPAStudentPicker')} />
        <Card icon="analytics" title="Generate Result"
          onPress={() => navigation.navigate('GenerateResult')} />
        {/* ✅ NEW importer */}
        <Card icon="cloud-upload" title="Bulk Data Import"
          onPress={() => navigation.navigate('BulkDataImport')} />
      </View>
    </View>
  );
}

const RED = '#c4162a';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 24 },
  title: { fontSize: 26, fontWeight: '900', color: RED, textAlign: 'center' },
  sub: { textAlign: 'center', color: '#6b7280', marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: {
    width: '48%',
    backgroundColor: RED,
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 12,
    marginBottom: 14,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  cardTitle: { color: '#fff', fontWeight: '800', textAlign: 'center' },
});
