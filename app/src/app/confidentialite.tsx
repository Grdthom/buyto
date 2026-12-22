import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrivacyText } from '../components/PrivacyText';
import { IconBtn, T, useTheme } from '../components/ui';

export default function Privacy() {
  const t = useTheme(), inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ width: '100%', maxWidth: 680, alignSelf: 'center', padding: 18, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 40 }}>
      <View style={{ marginLeft: -10 }}><IconBtn name="back" label="Retour" color={t.ink} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
      <T role="header" size={34} w={600}>Vos données</T>
      <PrivacyText />
    </ScrollView>
  );
}
