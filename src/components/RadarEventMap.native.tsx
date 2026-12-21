import Constants from 'expo-constants';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import type { RadarEventMapProps } from './RadarEventMap.types';

export default function RadarEventMap({ pins, region }: RadarEventMapProps) {
  const enabled = Constants.expoConfig?.extra?.radarGoogle?.[Platform.OS] === true;
  if (!enabled || !pins.length) return null;
  return (
    <View style={s.card}>
      <Text style={s.title}>Eventos no mapa</Text>
      <Text style={s.note}>Locais públicos dos eventos encontrados.</Text>
      <MapView
        key={pins.map(p => [p.id, p.latitude, p.longitude].join(':')).join('|')}
        provider={PROVIDER_GOOGLE}
        style={s.map}
        initialRegion={region}
        showsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        accessibilityLabel="Mapa dos locais de eventos"
      >
        {pins.map((pin, index) => (
          <Marker key={pin.id + ':' + index} coordinate={{
            latitude: pin.latitude, longitude: pin.longitude,
          }} title={pin.title} description={pin.venue} />
        ))}
      </MapView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 8, padding: 12, borderRadius: 18, backgroundColor: '#392755' },
  title: { color: 'white', fontWeight: '700', fontSize: 18 },
  note: { color: '#d4c8ee', fontSize: 14 },
  map: { width: '100%', height: 300, borderRadius: 12 },
});
