// App.js
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import AppNavigation from './Navigation';

// keep native splash until the first render is ready
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // preload fonts/assets here if you want
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const onLayout = useCallback(async () => {
    if (ready) {
      await SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) return null; // native splash remains until we’re ready

  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      <StatusBar style="dark" />
      <AppNavigation />
    </View>
  );
}
