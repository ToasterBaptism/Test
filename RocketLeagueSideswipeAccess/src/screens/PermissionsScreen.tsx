/**
 * Permissions Screen Component
 * Guide users through required permissions setup
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAppStore } from '../store';
import { ScreenCaptureModule, AccessibilityModule } from '../services/NativeModules';

const PermissionsScreen: React.FC = () => {
  const { accessibilityMode } = useAppStore();
  const [permissions, setPermissions] = useState({
    screenCapture: false,
    accessibility: false,
  });

  useEffect(() => {
    checkPermissions();
  }, []);

  /**
   * Check current permission status
   */
  const checkPermissions = async (): Promise<void> => {
    try {
      const accessibilityEnabled = await AccessibilityModule.isAccessibilityServiceEnabled();
      
      setPermissions({
        screenCapture: false, // We'll check this when user tries to start
        accessibility: accessibilityEnabled,
      });
    } catch (error) {
      console.error('Error checking permissions:', error);
    }
  };

  /**
   * Request screen capture permission
   */
  const requestScreenCapturePermission = async (): Promise<void> => {
    try {
      const granted = await ScreenCaptureModule.requestScreenCapturePermission();
      
      if (granted) {
        setPermissions(prev => ({ ...prev, screenCapture: true }));
        Alert.alert('Success', 'Screen capture permission granted');
      } else {
        Alert.alert('Permission Denied', 'Screen capture permission is required for the app to function');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request screen capture permission');
    }
  };

  /**
   * Open accessibility settings
   */
  const openAccessibilitySettings = async (): Promise<void> => {
    try {
      await AccessibilityModule.openAccessibilitySettings();
      
      Alert.alert(
        'Enable Accessibility Service',
        'Please find "RL Sideswipe Access" in the list and enable it. Then return to this app.',
        [
          {
            text: 'Done',
            onPress: () => {
              setTimeout(checkPermissions, 1000);
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to open accessibility settings');
    }
  };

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
          styles.title,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Required Permissions
        </Text>
        
        <Text style={[
          styles.description,
          accessibilityMode.highContrastEnabled && styles.highContrastSubtext
        ]}>
          This app requires specific permissions to provide accessibility assistance for Rocket League Sideswipe.
        </Text>
      </View>

      {/* Screen Capture Permission */}
      <View style={[
        styles.permissionSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <View style={styles.permissionHeader}>
          <Icon 
            name={permissions.screenCapture ? 'check-circle' : 'videocam'} 
            size={24} 
            color={permissions.screenCapture ? '#51cf66' : '#007AFF'} 
          />
          <Text style={[
            styles.permissionTitle,
            accessibilityMode.highContrastEnabled && styles.highContrastText
          ]}>
            Screen Capture
          </Text>
          {permissions.screenCapture && (
            <Text style={styles.statusGranted}>Granted</Text>
          )}
        </View>
        
        <Text style={[
          styles.permissionDescription,
          accessibilityMode.highContrastEnabled && styles.highContrastSubtext
        ]}>
          Allows the app to capture the game screen to analyze ball position and movement.
        </Text>
        
        {!permissions.screenCapture && (
          <TouchableOpacity
            style={[
              styles.permissionButton,
              accessibilityMode.highContrastEnabled && styles.highContrastButton
            ]}
            onPress={requestScreenCapturePermission}
            accessibilityLabel="Request screen capture permission"
          >
            <Text style={styles.buttonText}>Grant Permission</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Accessibility Service Permission */}
      <View style={[
        styles.permissionSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <View style={styles.permissionHeader}>
          <Icon 
            name={permissions.accessibility ? 'check-circle' : 'accessibility'} 
            size={24} 
            color={permissions.accessibility ? '#51cf66' : '#007AFF'} 
          />
          <Text style={[
            styles.permissionTitle,
            accessibilityMode.highContrastEnabled && styles.highContrastText
          ]}>
            Accessibility Service
          </Text>
          {permissions.accessibility && (
            <Text style={styles.statusGranted}>Enabled</Text>
          )}
        </View>
        
        <Text style={[
          styles.permissionDescription,
          accessibilityMode.highContrastEnabled && styles.highContrastSubtext
        ]}>
          Allows the app to simulate touch inputs to control the game on your behalf.
        </Text>
        
        {!permissions.accessibility && (
          <TouchableOpacity
            style={[
              styles.permissionButton,
              accessibilityMode.highContrastEnabled && styles.highContrastButton
            ]}
            onPress={openAccessibilitySettings}
            accessibilityLabel="Open accessibility settings"
          >
            <Text style={styles.buttonText}>Open Settings</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Status Summary */}
      <View style={[
        styles.statusSection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.statusTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Setup Status
        </Text>
        
        {permissions.screenCapture && permissions.accessibility ? (
          <View style={styles.statusComplete}>
            <Icon name="check-circle" size={32} color="#51cf66" />
            <Text style={[
              styles.statusCompleteText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              All permissions granted! You can now use the accessibility features.
            </Text>
          </View>
        ) : (
          <View style={styles.statusIncomplete}>
            <Icon name="warning" size={32} color="#ffd43b" />
            <Text style={[
              styles.statusIncompleteText,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Some permissions are missing. Please grant all required permissions to use the app.
            </Text>
          </View>
        )}
      </View>

      {/* Privacy Notice */}
      <View style={[
        styles.privacySection,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.privacyTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Privacy Notice
        </Text>
        
        <Text style={[
          styles.privacyText,
          accessibilityMode.highContrastEnabled && styles.highContrastSubtext
        ]}>
          This app processes all data locally on your device. No screen captures, game data, or personal information is transmitted to external servers. Your privacy is protected.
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: '#666666',
    lineHeight: 24,
  },
  permissionSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    marginLeft: 12,
    flex: 1,
  },
  statusGranted: {
    fontSize: 14,
    color: '#51cf66',
    fontWeight: 'bold',
  },
  permissionDescription: {
    fontSize: 14,
    color: '#666666',
    lineHeight: 20,
    marginBottom: 16,
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  highContrastButton: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  statusSection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 16,
  },
  statusComplete: {
    alignItems: 'center',
  },
  statusCompleteText: {
    fontSize: 16,
    color: '#333333',
    textAlign: 'center',
    marginTop: 12,
  },
  statusIncomplete: {
    alignItems: 'center',
  },
  statusIncompleteText: {
    fontSize: 16,
    color: '#333333',
    textAlign: 'center',
    marginTop: 12,
  },
  privacySection: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    marginBottom: 32,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
  },
  privacyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 12,
  },
  privacyText: {
    fontSize: 14,
    color: '#666666',
    lineHeight: 20,
  },
  highContrastText: {
    color: '#ffffff',
  },
  highContrastSubtext: {
    color: '#cccccc',
  },
});

export default PermissionsScreen;