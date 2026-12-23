import { SafeAreaView } from 'react-native-safe-area-context';
import TripareHeader from './components/header';
import TripareHomeScreen from './components/TripareHomeScreen';

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <TripareHeader logo={require('../assets/tripare-ai-logo-header.webp')} />
      <TripareHomeScreen />
    </SafeAreaView>
  );
}
