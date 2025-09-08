/**
 * Profile Screen Component
 * User profile management
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';

import { useAppStore } from '../store';

const ProfileScreen: React.FC = () => {
  const { accessibilityMode } = useAppStore();

  return (
    <ScrollView style={[
      styles.container,
      accessibilityMode.highContrastEnabled && styles.highContrastContainer
    ]}>
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          User Profiles
        </Text>
        
        <Text style={[
          styles.placeholderText,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Profile management functionality will be implemented in a future update.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  highContrastContainer: {
    backgroundColor: '#000000',
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
  },
  highContrastSection: {
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 16,
  },
  placeholderText: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  highContrastText: {
    color: '#ffffff',
  },
});

export default ProfileScreen;