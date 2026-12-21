import { Linking, Pressable, Text } from 'react-native';

export default function GoogleRadar({ category, city }) {
  if (!city?.trim()) return null;
  const query = encodeURIComponent([category, city, 'Brasil'].filter(Boolean).join(', '));
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + query)}>
      <Text style={{ color: '#ffd165', padding: 14 }}>Buscar no Google Maps</Text>
    </Pressable>
  );
}
