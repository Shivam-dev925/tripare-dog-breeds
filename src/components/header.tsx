// src/components/TripareHeader.tsx
import React from 'react';
import {
  View,
  Text,
  Image,
  SafeAreaView,
  StyleSheet,
  type ImageSourcePropType,
} from 'react-native';

interface TripareHeaderProps {
  logo?: ImageSourcePropType;
  title?: string;
  subtitle?: string;
}

export default function TripareHeader({
  logo,
  title = 'Tripare',
  subtitle = 'Dog Breed Explorer',
}: TripareHeaderProps) {
  return (
  
      <View style={styles.container}>
        <View style={styles.brandRow}>
          {logo ? (
            <Image
              source={logo}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Tripare logo"
            />
          ) : (
            <View style={styles.logoPlaceholder}>
              <Text style={styles.logoIcon}>🐾</Text>
            </View>
          )}

          {/* <View>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View> */}
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#FFFFFF',
  },
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 80,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
  },
  logoPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  logoIcon: {
    fontSize: 18,
  },
  // title: {
  //   fontSize: 18,
  //   fontWeight: '700',
  //   color: '#111827',
  // },
  // subtitle: {
  //   fontSize: 12,
  //   color: '#6B7280',
  //   marginTop: 1,
  // },
});
