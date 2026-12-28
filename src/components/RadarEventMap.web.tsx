import { useState } from 'react';
import type { RadarEventMapProps } from './RadarEventMap.types';

const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();

export default function RadarEventMap({ pins, title = 'Eventos no mapa' }: RadarEventMapProps) {
  const [selected, select] = useState('');
  const [opened, open] = useState('');
  if (!apiKey || !pins.length) return null;

  // An index is not consent to send a different venue after a new search or sort.
  const options = pins.map(pin => ({
    value: JSON.stringify([pin.placeId, pin.latitude, pin.longitude]),
    label: pin.placeId ? pin.title : [pin.venue, pin.title].filter(Boolean).join(' · '),
    pin,
  }));
  const item = options.find(option => option.value === selected) ?? options[0];
  const { latitude, longitude, placeId } = item.pin;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const coords = latitude + ',' + longitude;
  const params = new URLSearchParams({ key: apiKey, language: 'pt-BR', zoom: '16' });
  if (placeId) params.set('q', 'place_id:' + placeId);
  else params.set('center', coords);
  const visible = opened === item.value;

  return (
    <section aria-label={title} style={{ color: 'white', background: '#392755', borderRadius: 18, padding: 14, display: 'grid', gap: 10, minWidth: 0 }}>
      <strong>{title}</strong>
      <select aria-label="Local público" value={item.value} style={{ minWidth: 0, width: '100%', fontSize: 16, padding: 10 }}
        onChange={event => { select(event.target.value); open(''); }}>
        {options.map(({ value, label }, i) => <option key={i} value={value}>{label}</option>)}
      </select>
      <span style={{ color: '#d4c8ee', fontSize: 14 }}>
        Ao abrir, o Google Maps recebe o local escolhido e seu endereço IP. O WAVIA não envia sua posição ao mapa.
      </span>
      <button type="button" aria-expanded={visible} style={{ padding: 12, borderRadius: 12, background: '#ffd165', color: '#20132f', fontWeight: 700, cursor: 'pointer' }}
        onClick={() => open(visible ? '' : item.value)}>
        {visible ? 'Fechar mapa' : 'Ver local no Google Maps'}
      </button>
      {visible && <iframe title={'Google Maps · ' + item.label}
        src={'https://www.google.com/maps/embed/v1/' + (placeId ? 'place' : 'view') + '?' + params.toString()}
        allow="geolocation 'none'; camera 'none'; microphone 'none'"
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ width: '100%', height: 300, border: 0, borderRadius: 12 }} />}
    </section>
  );
}
