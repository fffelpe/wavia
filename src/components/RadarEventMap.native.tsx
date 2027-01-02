import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import type { RadarEventMapProps } from './RadarEventMap.types';

export default function RadarEventMap(props: RadarEventMapProps) {
  const enabled = Constants.expoConfig?.extra?.radarGoogle?.[Platform.OS] === true;
  if (!enabled || !props.pins.length) return null;
  // Changed public locations require a new decision; sorting does not invalidate consent.
  const signature=JSON.stringify(props.pins.map(p=>[p.id,p.latitude,p.longitude]).sort());
  return <OptionalMap key={signature} {...props}/>;
}
function OptionalMap({ pins, region, title = 'Eventos no mapa', note = 'Locais públicos dos eventos encontrados.' }: RadarEventMapProps) {
  const [open,setOpen]=useState(false);
  return (
    <View style={s.card}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.note}>{note}</Text>
      <Text style={s.note}>Ao abrir, o Google Maps recebe os locais públicos e seu IP. Não enviamos sua posição ao mapa.</Text>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} style={s.button}>
        <Text style={s.buttonText}>{open?'Fechar mapa':'Ativar mapa interativo'}</Text>
      </Pressable>
      {open&&<MapView
        provider={PROVIDER_GOOGLE}
        style={s.map}
        initialRegion={region}
        showsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        accessibilityLabel={title}
      >
        {pins.map((pin, index) => (
          <Marker key={pin.id + ':' + index} coordinate={{
            latitude: pin.latitude, longitude: pin.longitude,
          }} title={pin.title} description={pin.venue} />
        ))}
      </MapView>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 8, padding: 12, borderRadius: 18, backgroundColor: '#392755' },
  title: { color: 'white', fontWeight: '700', fontSize: 18 },
  note: { color: '#d4c8ee', fontSize: 14 },
  map: { width: '100%', height: 300, borderRadius: 12 },
  button:{backgroundColor:'#ffd165',borderRadius:12,padding:12},
  buttonText:{color:'#20132f',fontWeight:'700',textAlign:'center'},
});
