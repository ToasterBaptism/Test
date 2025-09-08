/**
 * Settings Screen Component
 * Configuration screen for user preferences and accessibility options
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  Slider,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAppStore } from '../store';
import { settingsService } from '../services/SettingsService';
import { accessibilityOrchestrator } from '../services/AccessibilityOrchestrator';
import { createLogger } from '../services/LoggerService';

const logger = createLogger('SettingsScreen');

const SettingsScreen: React.FC = () => {
  const { accessibilityMode } = useAppStore();
  const [settings, setSettings] = useState(settingsService.getSettings());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // Load current settings
    const currentSettings = settingsService.getSettings();
    setSettings(currentSettings);
  }, []);

  /**
   * Update a setting value
   */
  const updateSetting = async (key: string, value: any): Promise<void> => {
    try {
      const newSettings = { ...settings, [key]: value };
      setSettings(newSettings);
      
      // Save settings
      setIsSaving(true);
      const result = await settingsService.updateSettings({ [key]: value });
      
      if (!result.success) {
        Alert.alert('Error', 'Failed to save settings');
        return;
      }
      
      // Update orchestrator if needed
      await accessibilityOrchestrator.updateSettings({ [key]: value });
      
    } catch (error) {
      logger.error('Error updating setting', error as Error);
      Alert.alert('Error', 'Failed to update setting');
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Reset settings to defaults
   */
  const resetSettings = (): void => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all settings to their default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await settingsService.resetToDefaults();
              const defaultSettings = settingsService.getSettings();
              setSettings(defaultSettings);
              Alert.alert('Success', 'Settings have been reset to defaults');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset settings');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={[
      styles.container,
      accessibilityMode.highContrastEnabled && styles.highContrastContainer
    ]}>
      {/* Accessibility Settings */}
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Accessibility
        </Text>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              High Contrast Mode
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Improves visibility with high contrast colors
            </Text>
          </View>
          <Switch
            value={settings.accessibilityMode.highContrastEnabled}
            onValueChange={(value) => updateSetting('accessibilityMode', {
              ...settings.accessibilityMode,
              highContrastEnabled: value
            })}
            accessibilityLabel="Toggle high contrast mode"
          />
        </View>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Voice Feedback
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Provides audio feedback for game events
            </Text>
          </View>
          <Switch
            value={settings.accessibilityMode.voiceFeedbackEnabled}
            onValueChange={(value) => updateSetting('accessibilityMode', {
              ...settings.accessibilityMode,
              voiceFeedbackEnabled: value
            })}
            accessibilityLabel="Toggle voice feedback"
          />
        </View>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Haptic Feedback
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Provides vibration feedback for important events
            </Text>
          </View>
          <Switch
            value={settings.accessibilityMode.hapticFeedbackEnabled}
            onValueChange={(value) => updateSetting('accessibilityMode', {
              ...settings.accessibilityMode,
              hapticFeedbackEnabled: value
            })}
            accessibilityLabel="Toggle haptic feedback"
          />
        </View>
      </View>

      {/* AI Processing Settings */}
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          AI Processing
        </Text>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Detection Threshold: {Math.round(settings.detectionThreshold * 100)}%
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Minimum confidence required for ball detection
            </Text>
          </View>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={0.3}
          maximumValue={0.9}
          value={settings.detectionThreshold}
          onValueChange={(value) => updateSetting('detectionThreshold', value)}
          step={0.05}
          minimumTrackTintColor="#007AFF"
          maximumTrackTintColor="#E5E5EA"
          thumbTintColor="#007AFF"
          accessibilityLabel="Detection threshold slider"
        />
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Frame Rate: {settings.frameRate} FPS
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Higher frame rates provide smoother tracking but use more battery
            </Text>
          </View>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={15}
          maximumValue={30}
          value={settings.frameRate}
          onValueChange={(value) => updateSetting('frameRate', Math.round(value))}
          step={5}
          minimumTrackTintColor="#007AFF"
          maximumTrackTintColor="#E5E5EA"
          thumbTintColor="#007AFF"
          accessibilityLabel="Frame rate slider"
        />
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Processing Quality
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Current: {settings.processingQuality}
            </Text>
          </View>
        </View>
        
        <View style={styles.qualityButtons}>
          {['low', 'medium', 'high'].map((quality) => (
            <TouchableOpacity
              key={quality}
              style={[
                styles.qualityButton,
                settings.processingQuality === quality && styles.selectedQualityButton,
                accessibilityMode.highContrastEnabled && styles.highContrastButton
              ]}
              onPress={() => updateSetting('processingQuality', quality)}
              accessibilityLabel={`Set processing quality to ${quality}`}
            >
              <Text style={[
                styles.qualityButtonText,
                settings.processingQuality === quality && styles.selectedQualityButtonText,
                accessibilityMode.highContrastEnabled && styles.highContrastText
              ]}>
                {quality.charAt(0).toUpperCase() + quality.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Input Settings */}
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Input Control
        </Text>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Input Delay: {settings.inputDelay}ms
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Delay between input decisions to prevent spam
            </Text>
          </View>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={50}
          maximumValue={500}
          value={settings.inputDelay}
          onValueChange={(value) => updateSetting('inputDelay', Math.round(value))}
          step={25}
          minimumTrackTintColor="#007AFF"
          maximumTrackTintColor="#E5E5EA"
          thumbTintColor="#007AFF"
          accessibilityLabel="Input delay slider"
        />
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Auto Jump
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Automatically jump when ball is approaching
            </Text>
          </View>
          <Switch
            value={settings.autoJump}
            onValueChange={(value) => updateSetting('autoJump', value)}
            accessibilityLabel="Toggle auto jump"
          />
        </View>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Auto Boost
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Automatically use boost when needed
            </Text>
          </View>
          <Switch
            value={settings.autoBoost}
            onValueChange={(value) => updateSetting('autoBoost', value)}
            accessibilityLabel="Toggle auto boost"
          />
        </View>
      </View>

      {/* Debug Settings */}
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <Text style={[
          styles.sectionTitle,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Debug & Development
        </Text>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Show Debug Overlay
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Display technical information on screen
            </Text>
          </View>
          <Switch
            value={settings.debugMode}
            onValueChange={(value) => updateSetting('debugMode', value)}
            accessibilityLabel="Toggle debug overlay"
          />
        </View>
        
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={[
              styles.settingLabel,
              accessibilityMode.highContrastEnabled && styles.highContrastText
            ]}>
              Verbose Logging
            </Text>
            <Text style={[
              styles.settingDescription,
              accessibilityMode.highContrastEnabled && styles.highContrastSubtext
            ]}>
              Enable detailed logging for troubleshooting
            </Text>
          </View>
          <Switch
            value={settings.verboseLogging}
            onValueChange={(value) => updateSetting('verboseLogging', value)}
            accessibilityLabel="Toggle verbose logging"
          />
        </View>
      </View>

      {/* Reset Button */}
      <View style={[
        styles.section,
        accessibilityMode.highContrastEnabled && styles.highContrastSection
      ]}>
        <TouchableOpacity
          style={[
            styles.resetButton,
            accessibilityMode.highContrastEnabled && styles.highContrastButton
          ]}
          onPress={resetSettings}
          disabled={isSaving}
          accessibilityLabel="Reset all settings to defaults"
          accessibilityHint="This will restore all settings to their original values"
        >
          <Icon name="restore" size={20} color="#ff6b6b" />
          <Text style={styles.resetButtonText}>Reset to Defaults</Text>
        </TouchableOpacity>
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333333',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: '#666666',
  },
  slider: {
    width: '100%',
    height: 40,
    marginBottom: 16,
  },
  qualityButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  qualityButton: {
    flex: 1,
    padding: 12,
    marginHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    alignItems: 'center',
  },
  selectedQualityButton: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  highContrastButton: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  qualityButtonText: {
    fontSize: 14,
    color: '#333333',
  },
  selectedQualityButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#fff5f5',
    borderWidth: 1,
    borderColor: '#ff6b6b',
  },
  resetButtonText: {
    fontSize: 16,
    color: '#ff6b6b',
    fontWeight: '500',
    marginLeft: 8,
  },
  highContrastText: {
    color: '#ffffff',
  },
  highContrastSubtext: {
    color: '#cccccc',
  },
});

export default SettingsScreen;