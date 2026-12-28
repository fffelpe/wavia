export type VenuePin = {
  id: string;
  title: string;
  venue?: string;
  placeId?: string;
  latitude: number;
  longitude: number;
};
export type RadarEventMapProps = {
  pins: VenuePin[];
  title?: string;
  note?: string;
  region: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
};
