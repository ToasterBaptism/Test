/**
 * Home Screen Component
 * Main screen for controlling accessibility assistance
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAppStore } from '../store';
import { accessibilityOrchestrator } from '../services/AccessibilityOrchestrator';
import { createLogger } from '../services/LoggerService';

const logger = createLogger('HomeScreen');

const HomeScreen: React.FC = () => {
  const navigation = useNavigation();
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  
  const {
    isInitialized,
    connectionStatus,
    isCapturing,
    isAIModelLoaded,
    currentFrame,
    trajectoryPrediction,
    gameState,
    performanceMetrics,
    accessibilityMode,
  } = useAppStore();

  const isConnected = connectionStatus === 'connected';
  const isActive = isConnected && isCapturing;

  useEffect(() => {
    // Update screen reader announcements when status changes
    if (isActive) {
      // Announce when assistance becomes active
      setTimeout(() => {
        // This would trigger a screen reader announcement
        logger.info('Accessibility assistance is now active');
      }, 500);
    }
  }, [isActive]);

  /**
   * Start accessibility assistance
   */
  const handleStart = async (): Promise<void> => {
    try {
      setIsStarting(true);
      logger.info('Starting accessibility assistance from UI');
      
      const result = await accessibilityOrchestrator.start();
      
      if (!result.success) {
        Alert.alert(
          'Failed to Start',
          result.message || 'Could not start accessibility assistance',
          [{ text: 'OK' }]
        );
      }
      
    } catch (error) {
      logger.error('Error starting assistance', error as Error);
      Alert.alert(
        'Error',
        'An error occurred while starting assistance',
        [{ text: 'OK' }]
      );
    } finally {
      setIsStarting(false);
    }
  };

  /**
   * Stop accessibility assistance
   */
  const handleStop = async (): Promise<void> => {
    try {
      setIsStopping(true);
      logger.info('Stopping accessibility assistance from UI');
      
      const result = await accessibilityOrchestrator.stop();
      
      if (!result.success) {
        Alert.alert(
          'Failed to Stop',
          result.message || 'Could not stop accessibility assistance',
          [{ text: 'OK' }]
        );
      }
      
    } catch (error) {
      logger.error('Error stopping assistance', error as Error);
      Alert.alert(
        'Error',
        'An error occurred while stopping assistance',
        [{ text: 'OK' }]
      );
    } finally {
      setIsStopping(false);
    }
  };

  /**
   * Navigate to permissions screen
   */
  const handlePermissions = (): void => {
    navigation.navigate('Permissions' as never);
  };

  /**
   * Navigate to settings screen
   */
  const handleSettings = (): void => {
    navigation.navigate('Settings' as never);
  };

  /**
   * Navigate to debug screen
   */
  const handleDebug = (): void => {
    navigation.navigate('Debug' as never);
  };

  /**
   * Get status color based on current state
   */
  const getStatusColor = (): string => {
    if (!isInitialized) return '#ff6b6b';
    if (isActive) return '#51cf66';
    if (isConnected) return '#ffd43b';
    return '#868e96';
  };

  /**
   * Get status text
   */
  const getStatusText = (): string => {
    if (!isInitialized) return 'Not Initialized';
    if (isActive) return 'Active - Providing Assistance';
    if (isConnected) return 'Connected - Ready';
    return 'Disconnected';
  };

  return (
    <ScrollView style={[
      styles.container,
      accessibilityMode.highContrastEnabled && styles.highContrastContainer
    ]}>
      {/* Status Section */}
      <View style={[
        styles.statusSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <View style={styles.statusHeader}>
          <View style={[styles.statusIndicator, { backgroundColor: getStatusColor() }]} />
          <Text style={[
            styles.statusText,
            accessibilityMode.highContrastEnabled && styles.highContrastText
          ]}>
            {getStatusText()}
          </Text>
        </View>
        
        {isActive && (
          <Text style={[
            styles.statusSubtext,
            accessibilityMode.highContrastEnabled && styles.highContrastSubtext
          ]}>
            AI is analyzing the game and providing input assistance
          </Text>
        )}
      </View>

      {/* Main Controls */}
      <View style={[
        styles.controlsSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Assistance Control
        </Text>
        
        <TouchableOpacity
          style={[
            styles.primaryButton,
            isActive ? styles.stopButton : styles.startButton,
            (isStarting || isStopping) && styles.disabledButton,
            accessibilityMode.highContrastEnabled && styles.highContrastButton
          ]}
          onPress={isActive ? handleStop : handleStart}
          disabled={isStarting || isStopping || !isInitialized}
          accessibilityLabel={isActive ? 'Stop accessibility assistance' : 'Start accessibility assistance'}
          accessibilityHint={isActive ? 'Stops AI assistance for the game' : 'Starts AI assistance for the game'}
        >
          {(isStarting || isStopping) ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Icon 
              name={isActive ? 'stop' : 'play-arrow'} 
              size={24} 
              color="#ffffff" 
            />
          )}
          <Text style={styles.buttonText}>
            {isStarting ? 'Starting...' : isStopping ? 'Stopping...' : isActive ? 'Stop Assistance' : 'Start Assistance'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* System Status */}
      <View style={[
        styles.systemSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          System Status
        </Text>
        
        <View style={styles.statusGrid}>
          <View style={styles.statusItem}>
            <Icon 
              name={isAIModelLoaded ? 'check-circle' : 'error'} 
              size={20} 
              color={isAIModelLoaded ? '#51cf66' : '#ff6b6b'} 
            />
            <Text style={[
              styles.statusItemText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              AI Model: {isAIModelLoaded ? 'Loaded' : 'Not Loaded'}
            </Text>
          </View>
          
          <View style={styles.statusItem}>
            <Icon 
              name={isCapturing ? 'videocam' : 'videocam-off'} 
              size={20} 
              color={isCapturing ? '#51cf66' : '#868e96'} 
            />
            <Text style={[
              styles.statusItemText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Screen Capture: {isCapturing ? 'Active' : 'Inactive'}
            </Text>
          </View>
          
          <View style={styles.statusItem}>
            <Icon 
              name={gameState.phase === 'gameplay' ? 'sports-esports' : 'pause'} 
              size={20} 
              color={gameState.phase === 'gameplay' ? '#51cf66' : '#868e96'} 
            />
            <Text style={[
              styles.statusItemText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Game: {gameState.phase || 'Unknown'}
            </Text>
          </View>
          
          <View style={styles.statusItem}>
            <Icon 
              name="memory" 
              size={20} 
              color={performanceMetrics.cpuUsage > 70 ? '#ff6b6b' : '#51cf66'} 
            />
            <Text style={[
              styles.statusItemText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              CPU: {Math.round(performanceMetrics.cpuUsage)}%
            </Text>
          </View>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={[
        styles.actionsSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Quick Actions
        </Text>
        
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              accessibilityMode.highContrastEnabled && styles.highContrastButton
            ]}
            onPress={handlePermissions}
            accessibilityLabel="Setup permissions"
            accessibilityHint="Configure required permissions for the app"
          >
            <Icon name="security" size={24} color="#007AFF" />
            <Text style={[
              styles.actionButtonText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Permissions
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.actionButton,
              accessibilityMode.highContrastEnabled && styles.highContrastButton
            ]}
            onPress={handleSettings}
            accessibilityLabel="Open settings"
            accessibilityHint="Configure app settings and preferences"
          >
            <Icon name="settings" size={24} color="#007AFF" />
            <Text style={[
              styles.actionButtonText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Settings
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.actionButton,
              accessibilityMode.highContrastEnabled && styles.highContrastButton
            ]}
            onPress={handleDebug}
            accessibilityLabel="View debug information"
            accessibilityHint="View technical information and diagnostics"
          >
            <Icon name="bug-report" size={24} color="#007AFF" />
            <Text style={[
              styles.actionButtonText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Debug
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Ball Detection Info */}
      {trajectoryPrediction && (
        <View style={[
          styles.detectionSection,
          accessibilityMode.highContrastEnabled && styles.highContrastSection
        ]}>
          <Text style={[
            styles.sectionTitle,
            accessibilityMode.highContrastEnabled && styles.highContrastText
          ]}>
            Ball Detection
          </Text>
          
          <Text style={[
            styles.detectionText,
            accessibilityMode.highContrastEnabled && styles.highContrastText
          ]}>
            Confidence: {Math.round(trajectoryPrediction.confidence * 100)}%
          </Text>
          
          {trajectoryPrediction.timeToTarget && (
            <Text style={[
              styles.detectionText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Time to Target: {trajectoryPrediction.timeToTarget.toFixed(1)}s
            </Text>
          )}
          
          {trajectoryPrediction.impactPoint && (
            <Text style={[
              styles.detectionText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Impact Point: ({Math.round(trajectoryPrediction.impactPoint.x)}, {Math.round(trajectoryPrediction.impactPoint.y)})
            </Text>
          )}
        </View>
      )}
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
  statusSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  highContrastSection: {
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  statusText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
  },
  statusSubtext: {
    fontSize: 14,
    color: '#666666',
    marginTop: 4,
  },
  controlsSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  systemSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionsSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  detectionSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    marginBottom: 32,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 16,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
    elevation: 2,
  },
  startButton: {
    backgroundColor: '#51cf66',
  },
  stopButton: {
    backgroundColor: '#ff6b6b',
  },
  disabledButton: {
    backgroundColor: '#868e96',
  },
  highContrastButton: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '48%',
    marginBottom: 12,
  },
  statusItemText: {
    fontSize: 14,
    color: '#333333',
    marginLeft: 8,
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  actionButton: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    minWidth: 80,
  },
  actionButtonText: {
    fontSize: 12,
    color: '#333333',
    marginTop: 4,
    textAlign: 'center',
  },
  detectionText: {
    fontSize: 14,
    color: '#333333',
    marginBottom: 4,
  },
  highContrastText: {
    color: '#ffffff',
  },
  highContrastSubtext: {
    color: '#cccccc',
  },
});

export default HomeScreen;