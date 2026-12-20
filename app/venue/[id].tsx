import { useLocalSearchParams } from 'expo-router';

import { VenueScreen } from '@/features/venue/screens/VenueScreen';

export default function VenueRoute() {
  // xceed: the Xceed night to show (from the event strip or the map), else tonight's.
  const { id, xceed } = useLocalSearchParams<{ id: string; xceed?: string }>();
  return <VenueScreen venueId={id} xceedId={xceed} />;
}
