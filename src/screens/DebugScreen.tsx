/**
 * Debug Screen Component
 * Technical information and diagnostics
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';

import { useAppStore } from '../store';

const DebugScreen: React.FC = () => {
  const { accessibilityMode, performanceMetrics, gameState } = useAppStore();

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
          Performance Metrics
        </Text>
        
        <Text style={[
          styles.debugText,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          CPU Usage: {Math.round(performanceMetrics.cpuUsage)}%{'\n'}
          Memory Usage: {Math.round(performanceMetrics.memoryUsage)}MB{'\n'}
          Inference Time: {Math.round(performanceMetrics.inferenceTime)}ms{'\n'}
          Battery Impact: {performanceMetrics.batteryImpact}
        </Text>
      </View>

      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Game State
        </Text>
        
        <Text style={[
          styles.debugText,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Phase: {gameState.phase}{'\n'}
          Score: {gameState.score.player} - {gameState.score.opponent}{'\n'}
          Can Jump: {gameState.canJump ? 'Yes' : 'No'}{'\n'}
          Boost Available: {gameState.isBoostAvailable ? 'Yes' : 'No'}{'\n'}
          On Ground: {gameState.isOnGround ? 'Yes' : 'No'}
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
  debugText: {
    fontSize: 14,
    color: '#333333',
    fontFamily: 'monospace',
  },
  highContrastText: {
    color: '#ffffff',
  },
});

export default DebugScreen;