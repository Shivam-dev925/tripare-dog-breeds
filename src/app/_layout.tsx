import { Stack } from 'expo-router';
import { CatalogProvider } from '../store/Catalog';

export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  return (
    <CatalogProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Dog breeds', headerShown: false }} />
        <Stack.Screen name="breeds/[id]" options={{ title: 'Breed details', headerBackTitle: 'Breeds' }} />
      </Stack>
    </CatalogProvider>
  );
}
