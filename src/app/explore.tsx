rimport { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const endpoint = 'https://kbysbzsikykaqcbzocsy.supabase.co/functions/v1/musicbrainz';
// Public Supabase anon key. Never put a service key in this app.
const anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtieXNienNpa3lrYXFjYnpvY3N5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxODkwMTcsImV4cCI6MjExMjc2NTAxN30.BrOh55-szBGr0nGd-p4TQAHXaqav4Pm128dxb4XS-xY';
const modes = [['artist', 'Artistas'], ['release', 'Álbuns'], ['recording', 'Faixas']] as const;
type Kind = (typeof modes)[number][0];
type Item = {
  id: string; name?: string; title?: string; country?: string; date?: string;
  type?: string; disambiguation?: string; length?: number;
  'artist-credit'?: { name?: string; artist?: { name?: string }; joinphrase?: string }[];
};

function details(item: Item) {
  const credit = item['artist-credit']?.map(c => (c.name || c.artist?.name || '') + (c.joinphrase || '')).join('');
  const seconds = Math.round((item.length || 0) / 1000);
  const time = seconds ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '';
  return [credit, item.disambiguation, item.country, item.date, time].filter(Boolean).join(' · ');
}

export default function ExploreScreen() {
  const [kind, setKind] = useState<Kind>('artist');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function clearResults() {
    setItems([]);
    setMessage('');
  }
  async function search() {
    if (busy) return;
    clearResults();
    if (q.trim().length < 2) return setMessage('Digite pelo menos dois caracteres.');
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', signal: controller.signal,
        headers: { apikey: anon, Authorization: 'Bearer ' + anon, 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, q: q.trim() }),
      });
      if (response.status === 400) return setMessage('Confira o nome ou título digitado.');
      if (!response.ok) return setMessage('Serviço ocupado. Tente novamente em instantes.');
      const data = await response.json();
      if (!Array.isArray(data.items)) throw new Error('Invalid response');
      setItems(data.items);
      if (!data.items.length) setMessage('Nenhum resultado. Tente outro nome ou título.');
    } catch {
      setMessage('Não foi possível buscar. Verifique a conexão e tente novamente.');
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={s.page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <Text style={s.brand}>WAVIA</Text>
        <Text style={s.heading}>Busca musical</Text>
        <View style={s.row}>
          {modes.map(([value, label]) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === kind }}
              disabled={busy} onPress={() => { setKind(value); clearResults(); }}
              style={[s.pill, kind === value && s.selected]}>
              <Text style={s.label}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput accessibilityLabel="Nome ou título" style={s.input} value={q} editable={!busy}
          maxLength={100} autoCorrect={false} returnKeyType="search" onSubmitEditing={search}
          placeholder={kind === 'artist' ? 'Nome do artista' : kind === 'release' ? 'Título do álbum' : 'Título da faixa'}
          placeholderTextColor="#c5b7de" onChangeText={text => { setQ(text); clearResults(); }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Buscar" disabled={busy} onPress={search} style={s.search}>
          {busy ? <ActivityIndicator color="white" /> : <Text style={s.label}>Buscar</Text>}
        </Pressable>
        {!!message && <Text accessibilityLiveRegion="polite" style={s.detail}>{message}</Text>}
        {items.map(item => (
          <View key={item.id} style={s.card}>
            <Text style={s.title}>{item.name || item.title}</Text>
            {!!details(item) && <Text style={s.detail}>{details(item)}</Text>}
          </View>
        ))}
        <Text style={s.detail}>Dados musicais do MusicBrainz</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#1b0c36' },
  body: { padding: 22, paddingBottom: 130, gap: 14, width: '100%', maxWidth: 620, alignSelf: 'center' },
  brand: { color: '#ffce57', fontSize: 14, fontWeight: '800', letterSpacing: 3 },
  heading: { color: 'white', fontSize: 30, fontWeight: '800', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 6 },
  pill: { flex: 1, minHeight: 46, borderRadius: 24, backgroundColor: '#392752', justifyContent: 'center' },
  selected: { backgroundColor: '#8528cd' },
  label: { color: 'white', fontSize: 15, textAlign: 'center', fontWeight: '700' },
  input: { color: 'white', fontSize: 17, backgroundColor: '#30204b', padding: 16, borderRadius: 18, borderWidth: 1, borderColor: '#8063aa' },
  search: { backgroundColor: '#ba186f', minHeight: 50, borderRadius: 28, justifyContent: 'center' },
  card: { gap: 5, padding: 18, backgroundColor: '#392752', borderRadius: 20 },
  title: { color: 'white', fontSize: 18, fontWeight: '700' },
  detail: { color: '#d5c8ea', fontSize: 15, lineHeight: 21 },
});
