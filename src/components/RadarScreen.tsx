import RadarMap from '../components/radar-map';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const categories = [
  ['Shows', 'casas de shows'], ['Clubes', 'clubes de música eletrônica'],
  ['Vinil', 'lojas de discos de vinil'], ['Ao vivo', 'bares com música ao vivo'],
] as const;
const embedKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
const initialCity = 'São Paulo, SP';

export default function RadarScreen() {
  const [region, setRegion] = useState(initialCity);
  const [category, setCategory] = useState(0);
  const [query, setQuery] = useState(categories[0][1] + ' em ' + initialCity);
  const [error, setError] = useState('');
  const embedded = Platform.OS === 'web' && !!embedKey;
  const encoded = encodeURIComponent(query);
  function openMaps(term: string) {
    setError('');
    Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(term))
      .catch(() => setError('Não foi possível abrir o Google Maps. Verifique a conexão.'));
  }
  function search() {
    const city = region.trim();
    if (city.length < 2) return setError('Informe um bairro ou uma cidade.');
    const term = categories[category][1] + ' em ' + city;
    setError('');
    setQuery(term);
    if (!embedded) openMaps(term);
  }
  return (
    <SafeAreaView style={s.page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <Text style={s.brand}>WAVIA</Text>
        <Text style={s.heading}>Radar</Text>
        <RadarMap category={categories[category][1]} />
        <Text style={s.subtitle}>Buscar por bairro ou cidade</Text>
        <TextInput accessibilityLabel="Bairro ou cidade" style={s.input} value={region}
          onChangeText={setRegion} maxLength={100} placeholder="Bairro ou cidade"
          placeholderTextColor="#c9bee3" returnKeyType="search" onSubmitEditing={search} />
        <View style={s.row}>
          {categories.map(([label], index) => (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: category === index }}
              onPress={() => setCategory(index)} style={[s.option, category === index && s.selected]}>
              <Text style={s.label}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={search} style={s.action}>
          <Text style={s.label}>{embedded ? 'Atualizar mapa' : 'Buscar no Google Maps'}</Text>
        </Pressable>
        {!!error && <Text accessibilityLiveRegion="polite" style={s.subtitle}>{error}</Text>}
        {Platform.OS === 'web' && embedKey ? (
          <View style={s.map}>
            <iframe title={'Mapa de ' + query} width="100%" height="100%" style={{ border: 0 }}
              referrerPolicy="no-referrer-when-downgrade" allowFullScreen
              src={'https://www.google.com/maps/embed/v1/search?key=' + encodeURIComponent(embedKey) + '&q=' + encoded + '&language=pt-BR'} />
          </View>
        ) : null}
        {embedded && <Pressable accessibilityRole="link" onPress={() => openMaps(query)} style={s.option}>
          <Text style={s.label}>Abrir no Google Maps</Text>
        </Pressable>}
        <Text style={s.note}>A busca envia o tipo de lugar e a região ao Google Maps. Selecione um local no mapa para traçar a rota.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#1b0c36' },
  body: { padding: 22, paddingBottom: 130, gap: 16, width: '100%', maxWidth: 760, alignSelf: 'center' },
  brand: { color: '#ffce57', fontWeight: '800', letterSpacing: 3 },
  heading: { fontWeight: '800', fontSize: 34, color: 'white' },
  subtitle: { color: '#efe6ff', fontSize: 18 },
  input: { color: 'white', backgroundColor: '#32204e', borderColor: '#8975a3', borderWidth: 1,
    padding: 16, borderRadius: 18, fontSize: 17 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { backgroundColor: '#402d5e', minHeight: 46, paddingHorizontal: 12, borderRadius: 24,
    flexGrow: 1, justifyContent: 'center' },
  selected: { backgroundColor: '#8129c6' },
  action: { backgroundColor: '#ba186f', minHeight: 52, borderRadius: 28, justifyContent: 'center' },
  label: { textAlign: 'center', fontWeight: '700', color: 'white', fontSize: 15 },
  map: { height: 410, borderRadius: 22, overflow: 'hidden' },
  note: { color: '#cfc3eb', fontSize: 15, lineHeight: 22 },
});
