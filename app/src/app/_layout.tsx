import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND, INK, T, useTheme } from '../components/ui';
import { Welcome } from '../components/Welcome';
import { dismiss, start, useStore } from '../lib/store';
import { configured } from '../lib/supabase';

void SplashScreen.preventAutoHideAsync();

function Notice() {
  const { notice } = useStore(), inset = useSafeAreaInsets();
  if (!notice) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ position: 'absolute', bottom: inset.bottom + 18, left: 16, right: 16, alignItems: 'center', pointerEvents: 'box-none' }}>
      <View style={{ backgroundColor: BRAND, borderRadius: 16, minHeight: 52, paddingLeft: 18, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 520 }}>
        <T color={INK} style={{ flexShrink: 1, paddingVertical: 8 }}>{notice.text}</T>
        <Pressable accessibilityRole="button" style={{ padding: 12 }} onPress={() => { const f = notice.undo; dismiss(); f?.(); }}><T w={600} color={INK} style={{ textDecorationLine: 'underline' }}>{notice.undo ? 'Annuler' : 'OK'}</T></Pressable>
      </View>
    </View>
  );
}

export default function Layout() {
  const [fonts, fontError] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold });
  const { ready, hasProfile } = useStore(), t = useTheme();
  const loaded = ready && (fonts || !!fontError);
  useEffect(() => { void start(); }, []);
  useEffect(() => { if (loaded) void SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style={hasProfile ? 'auto' : 'dark'} />
      {!configured ? <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: t.bg }}><T>L’application n’est pas encore reliée à son serveur (fichier .env manquant).</T></View>
        : hasProfile ? <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} /> : <Welcome />}
      <Notice />
    </SafeAreaProvider>
  );
}
