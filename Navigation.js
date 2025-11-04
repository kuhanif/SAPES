// Navigation.js
// Drawer + role routing. Uses a global nav ref to reset to Auth cleanly after logout.

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, Text, Image, Alert, TouchableOpacity } from 'react-native';
import {
  NavigationContainer,
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItem,
} from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebaseConfig';

// ---------- Auth ----------
import LoginScreen from './screen/LoginScreen';
import SignUpScreen from './screen/SignUpScreen';
import ResetPasswordScreen from './screen/ResetPasswordScreen';

// ---------- Dashboards ----------
import HopDashboard from './screen/HopDashboard';
import CounselorDashboard from './screen/CounselorDashboard';

// ---------- Shared ----------
import ProfileScreen from './screen/ProfileScreen';

// ---------- HOP features ----------
import StudentManageScreen from './screen/StudentManageScreen';
import AddStudentScreen from './screen/AddStudentScreen';
import BulkDataImportScreen from './screen/BulkDataImportScreen';
import GenerateResultScreen from './screen/GenerateResultScreen';

// GPA flow
import GPAStudentPicker from './screen/GPAStudentPicker';
import SemesterScreen from './screen/SemesterScreen';
import SubjectListScreen from './screen/SubjectListScreen';
import SubjectEditScreen from './screen/SubjectEditScreen';
import SubjectFormScreen from './screen/SubjectFormScreen';

// CGPA flow
import CGPAStudentPicker from './screen/CGPAStudentPicker';
import CGPASummaryScreen from './screen/CGPASummaryScreen';

// ---------- Counselor tools ----------
import CounselorPerformanceList from './screen/CounselorPerformanceList';
import CounselorPerformanceDetail from './screen/CounselorPerformanceDetail';

const RootStack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();
const HopStack = createNativeStackNavigator();
const CounselorStack = createNativeStackNavigator();
const Auth = createNativeStackNavigator();

const ROLES = { HOP: 'HOP', COUNSELOR: 'COUNSELOR' };

// Global navigation ref so we can reset to Auth from anywhere
const navRef = createNavigationContainerRef();

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator />
    </View>
  );
}

/** Reusable hamburger */
const headerHamburger = (navigation) => () => (
  <TouchableOpacity onPress={() => navigation.openDrawer()} style={{ paddingHorizontal: 12 }}>
    <Ionicons name="menu" size={24} />
  </TouchableOpacity>
);

/** ---------------- HOP inner stack ---------------- */
function HopStackScreen({ navigation }) {
  return (
    <HopStack.Navigator
      screenOptions={{
        headerShown: true,
        headerLeft: headerHamburger(navigation),
      }}
    >
      <HopStack.Screen name="HopDashboard" component={HopDashboard} options={{ title: 'Home' }} />

      {/* Student management */}
      <HopStack.Screen name="StudentManage" component={StudentManageScreen} options={{ title: 'Manage Students' }} />
      <HopStack.Screen name="AddStudent" component={AddStudentScreen} options={{ title: 'Add / Edit Student' }} />

      {/* GPA */}
      <HopStack.Screen name="GPAStudentPicker" component={GPAStudentPicker} options={{ title: 'GPA Performance' }} />
      <HopStack.Screen name="SemesterScreen" component={SemesterScreen} options={{ title: 'GPA' }} />
      <HopStack.Screen name="SubjectListScreen" component={SubjectListScreen} options={{ title: 'Subjects' }} />
      <HopStack.Screen name="SubjectFormScreen" component={SubjectFormScreen} options={{ title: 'Add Subject' }} />
      <HopStack.Screen name="SubjectEditScreen" component={SubjectEditScreen} options={{ title: 'Edit Subject' }} />

      {/* CGPA */}
      <HopStack.Screen name="CGPAStudentPicker" component={CGPAStudentPicker} options={{ title: 'CGPA Performance' }} />
      <HopStack.Screen name="CGPASummaryScreen" component={CGPASummaryScreen} options={{ title: 'CGPA' }} />

      {/* Tools */}
      <HopStack.Screen name="BulkDataImport" component={BulkDataImportScreen} options={{ title: 'Bulk Data Import' }} />
      <HopStack.Screen name="GenerateResult" component={GenerateResultScreen} options={{ title: 'Generate Result' }} />

      {/* Profile */}
      <HopStack.Screen name="HopProfile" component={ProfileScreen} options={{ title: 'Edit Profile' }} />
    </HopStack.Navigator>
  );
}

/** ---------------- Counselor inner stack ---------------- */
function CounselorStackScreen({ navigation }) {
  return (
    <CounselorStack.Navigator
      screenOptions={{
        headerShown: true,
        headerLeft: headerHamburger(navigation),
      }}
    >
      <CounselorStack.Screen name="CounselorDashboard" component={CounselorDashboard} options={{ title: 'Home' }} />
      <CounselorStack.Screen
        name="CounselorPerformanceList"
        component={CounselorPerformanceList}
        options={{ title: 'Student Performance' }}
      />
      <CounselorStack.Screen
        name="CounselorPerformanceDetail"
        component={CounselorPerformanceDetail}
        options={{ title: 'Performance Detail' }}
      />

      {/* Read‑only drill‑down if you use them here */}
      <CounselorStack.Screen name="GPAStudentPicker" component={GPAStudentPicker} options={{ title: 'GPA Performance' }} />
      <CounselorStack.Screen name="SemesterScreen" component={SemesterScreen} options={{ title: 'GPA' }} />
      <CounselorStack.Screen name="SubjectListScreen" component={SubjectListScreen} options={{ title: 'Subjects' }} />
      <CounselorStack.Screen name="CGPAStudentPicker" component={CGPAStudentPicker} options={{ title: 'CGPA Performance' }} />
      <CounselorStack.Screen name="CGPASummaryScreen" component={CGPASummaryScreen} options={{ title: 'CGPA' }} />
      <CounselorStack.Screen name="CounselorProfile" component={ProfileScreen} options={{ title: 'Edit Profile' }} />
    </CounselorStack.Navigator>
  );
}

/** ---------------- Drawer content (shared) ---------------- */
function DrawerContent({ navigation, role }) {
  const user = auth.currentUser;

  const go = (screenName, params) => navigation.navigate('Area', { screen: screenName, params });

  const doLogout = async () => {
    try {
      await signOut(auth);
      // Reset the ROOT stack to Auth using the global ref (works from anywhere)
      if (navRef.isReady()) {
        navRef.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{ name: 'Auth' }],
          })
        );
      }
    } catch (e) {
      Alert.alert('Logout failed', e?.message || 'Please try again.');
    }
  };

  return (
    <DrawerContentScrollView contentContainerStyle={{ flex: 1, paddingVertical: 12 }}>
      <View style={{ alignItems: 'center', marginBottom: 12, paddingHorizontal: 12 }}>
        {user?.photoURL ? (
          <Image source={{ uri: user.photoURL }} style={{ width: 72, height: 72, borderRadius: 36, marginBottom: 8 }} />
        ) : (
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#c4162a', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <Ionicons name="person" size={36} color="#fff" />
          </View>
        )}
        <Text style={{ fontWeight: '700' }}>{user?.displayName || 'UNIMY Staff'}</Text>
        {!!user?.email && <Text style={{ color: '#6b7280', fontSize: 12 }}>{user.email}</Text>}
      </View>

      <DrawerItem
        label="Home"
        icon={({ color, size }) => <Ionicons name="home" size={size} color={color} />}
        onPress={() => go(role === ROLES.HOP ? 'HopDashboard' : 'CounselorDashboard')}
      />

      {role === ROLES.HOP ? (
        <>
          <DrawerItem label="Manage Students" icon={({ color, size }) => <Ionicons name="people" size={size} color={color} />} onPress={() => go('StudentManage')} />
          <DrawerItem label="Bulk Data Import" icon={({ color, size }) => <Ionicons name="cloud-upload" size={size} color={color} />} onPress={() => go('BulkDataImport')} />
          <DrawerItem label="GPA Performance" icon={({ color, size }) => <Ionicons name="trending-up" size={size} color={color} />} onPress={() => go('GPAStudentPicker')} />
          <DrawerItem label="CGPA Performance" icon={({ color, size }) => <Ionicons name="bar-chart" size={size} color={color} />} onPress={() => go('CGPAStudentPicker')} />
          <DrawerItem label="Generate Result" icon={({ color, size }) => <Ionicons name="analytics" size={size} color={color} />} onPress={() => go('GenerateResult')} />
          <DrawerItem label="Profile" icon={({ color, size }) => <Ionicons name="person" size={size} color={color} />} onPress={() => go('HopProfile')} />
        </>
      ) : (
        <>
          <DrawerItem
            label="Student Performance"
            icon={({ color, size }) => <Ionicons name="trending-up" size={size} color={color} />}
            onPress={() => go('CounselorPerformanceList')}
          />
          <DrawerItem
            label="Profile"
            icon={({ color, size }) => <Ionicons name="person" size={size} color={color} />}
            onPress={() => go('CounselorProfile')}
          />
        </>
      )}

      <View style={{ flex: 1 }} />
      <DrawerItem
        label="Logout"
        icon={({ color, size }) => <Ionicons name="log-out-outline" size={size} color={color} />}
        onPress={doLogout}
      />
    </DrawerContentScrollView>
  );
}

/** ---------------- Drawers ---------------- */
function HopDrawer() {
  return (
    <Drawer.Navigator
      screenOptions={{ headerShown: false, drawerActiveTintColor: '#c4162a', drawerInactiveTintColor: '#4b5563' }}
      drawerContent={(p) => <DrawerContent {...p} role={ROLES.HOP} />}
    >
      <Drawer.Screen name="Area" component={HopStackScreen} options={{ drawerItemStyle: { display: 'none' } }} />
    </Drawer.Navigator>
  );
}

function CounselorDrawer() {
  return (
    <Drawer.Navigator
      screenOptions={{ headerShown: false, drawerActiveTintColor: '#c4162a', drawerInactiveTintColor: '#4b5563' }}
      drawerContent={(p) => <DrawerContent {...p} role={ROLES.COUNSELOR} />}
    >
      <Drawer.Screen name="Area" component={CounselorStackScreen} options={{ drawerItemStyle: { display: 'none' } }} />
    </Drawer.Navigator>
  );
}

/** ---------------- Auth stack ---------------- */
function AuthStack() {
  return (
    <Auth.Navigator>
      <Auth.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Auth.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Sign Up' }} />
      <Auth.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Reset Password' }} />
    </Auth.Navigator>
  );
}

/** ---------------- Root router (auth + role) ---------------- */
export default function AppNavigation() {
  const [authReady, setAuthReady] = useState(false);
  const [roleReady, setRoleReady] = useState(false);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) { setRole(null); setRoleReady(true); return; }

      setRoleReady(false);
      try {
        const snap = await getDoc(doc(db, 'users', u.uid));
        const r = (snap.data()?.role || '').toString().trim().toUpperCase();
        setRole(r === 'HEAD' ? ROLES.HOP : r);
      } catch (e) {
        console.log('Role fetch error:', e);
        setRole(null);
      } finally {
        setRoleReady(true);
      }
    });
    return unsub;
  }, []);

  if (!authReady || (user && !roleReady)) return <Loading />;

  return (
    <NavigationContainer ref={navRef}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <RootStack.Screen name="Auth" component={AuthStack} />
        ) : role === ROLES.COUNSELOR ? (
          <RootStack.Screen name="CounselorArea" component={CounselorDrawer} />
        ) : (
          <RootStack.Screen name="HopArea" component={HopDrawer} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
