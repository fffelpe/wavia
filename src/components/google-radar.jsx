import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

const start = { latitude: -23.55052, longitude: -46.63331, latitudeDelta: 0.12, longitudeDelta: 0.12 };
const night = [
  { elementType: 'geometry', stylers: [{ color: '#170e36' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#d4caf3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#170e36' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#443277' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#9e3188' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#227dc5' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#063974' }] },
];

export default function GoogleRadar({ category }) {
  const [point, setPoint] = useState(null);
  const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const enabled = expoGo ? Platform.OS === 'android' : Constants.expoConfig?.extra?.radarGoogle?.[Platform.OS];
  if (!enabled) return null;
  function launch(route) {
    if (!point) return;
    const position = point.latitude.toFixed(5) + ',' + point.longitude.toFixed(5);
    const path = route ? 'dir/?api=1&destination=' + encodeURIComponent(position)
      : 'search/?api=1&query=' + encodeURIComponent(category + ' perto de ' + position);
    Linking.openURL('https://www.google.com/maps/' + path)
      .catch(() => Alert.alert('Não foi possível abrir o Google Maps.'));
  }
  return (
    <View style={s.panel}>
      <View style={s.frame}>
        <MapView provider={PROVIDER_GOOGLE} style={StyleSheet.absoluteFillObject}
          initialRegion={start} customMapStyle={night} showsUserLocation={false}
          showsMyLocationButton={false} toolbarEnabled={false} zoomControlEnabled
          onLongPress={event => setPoint(event.nativeEvent.coordinate)}
          onPoiClick={event => setPoint(event.nativeEvent.coordinate)}>
          {point && <Marker coordinate={point} pinColor="#ff319a" title="Ponto escolhido" />}
        </MapView>
      </View>
      <Text style={s.note}>{point ? 'Buscar ' + category + ' perto do ponto escolhido no Google Maps'
        : 'Toque e segure no mapa para marcar um ponto ou toque em um estabelecimento.'}</Text>
      {point && <View style={s.row}>
        <Pressable accessibilityRole="button" style={[s.button, s.primary]} onPress={() => launch(false)}>
          <Text style={s.label}>Buscar aqui</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.button} onPress={() => launch(true)}>
          <Text style={s.label}>Rota</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.button} onPress={() => setPoint(null)}>
          <Text style={s.label}>Limpar</Text>
        </Pressable>
      </View>}
    </View>
  );
}
const s = StyleSheet.create({
  panel: { gap: 10 }, frame: { height: 340, backgroundColor: '#201038' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  button: { flexGrow: 1, minHeight: 48, paddingHorizontal: 12, borderRadius: 24,
    justifyContent: 'center', backgroundColor: '#403062' },
  primary: { backgroundColor: '#8528cd' },
  label: { textAlign: 'center', color: 'white', fontWeight: '700' },
  note: { color: '#e0d6f6', fontSize: 15, lineHeight: 21 },
});
