import type { ErrorBoundaryProps } from 'expo-router';
import { Button, Text, View } from 'react-native';

export function ScreenError({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
      <Text>Couldn’t display this screen.</Text>
      <Button title="Try again" onPress={() => { void retry(); }} />
    </View>
  );
}
