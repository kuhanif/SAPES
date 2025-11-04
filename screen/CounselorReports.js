// screen/CounselorReports.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function CounselorReports() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Reports</Text>
      <Text style={styles.note}>Coming soon: Export sessions, outcomes, and counselor activity.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#fff', padding:16 },
  title: { fontSize:18, fontWeight:'800', color:'#111' },
  note: { marginTop: 8, color:'#6b7280' },
});
