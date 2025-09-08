/**
 * Settings service for managing user preferences and profiles
 * Uses AsyncStorage for persistent storage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ISettingsService,
  UserSettings,
  UserProfile,
  Result,
  DEFAULT_SETTINGS,
} from '../types';
import { createLogger } from './LoggerService';

const logger = createLogger('SettingsService');

export class SettingsService implements ISettingsService {
  private static readonly SETTINGS_KEY = '@RLSideswipeAccess:settings';
  private static readonly PROFILES_KEY = '@RLSideswipeAccess:profiles';
  private static readonly ACTIVE_PROFILE_KEY = '@RLSideswipeAccess:activeProfile';

  private currentSettings: UserSettings = DEFAULT_SETTINGS;
  private profiles: UserProfile[] = [];
  private activeProfile: UserProfile | null = null;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize the settings service
   */
  private async initialize(): Promise<void> {
    try {
      await this.loadSettings();
      await this.loadProfiles();
      await this.loadActiveProfile();
      logger.info('Settings service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize settings service', error as Error);
    }
  }

  /**
   * Get a specific setting value
   */
  getSetting<T>(key: string): T | null {
    try {
      const value = (this.currentSettings as any)[key];
      return value !== undefined ? value : null;
    } catch (error) {
      logger.error(`Failed to get setting: ${key}`, error as Error);
      return null;
    }
  }

  /**
   * Set a specific setting value
   */
  async setSetting<T>(key: string, value: T): Promise<Result<void>> {
    try {
      (this.currentSettings as any)[key] = value;
      await this.saveSettings();
      logger.debug(`Setting updated: ${key} = ${value}`);
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to set setting: ${key}`, err);
      return { success: false, error: err, message: `Failed to set setting: ${key}` };
    }
  }

  /**
   * Get all current settings
   */
  getSettings(): UserSettings {
    return { ...this.currentSettings };
  }

  /**
   * Update multiple settings at once
   */
  async updateSettings(settings: Partial<UserSettings>): Promise<Result<void>> {
    try {
      this.currentSettings = { ...this.currentSettings, ...settings };
      await this.saveSettings();
      logger.info('Settings updated successfully', { updatedKeys: Object.keys(settings) });
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to update settings', err);
      return { success: false, error: err, message: 'Failed to update settings' };
    }
  }

  /**
   * Reset settings to default values
   */
  async resetToDefaults(): Promise<Result<void>> {
    try {
      this.currentSettings = { ...DEFAULT_SETTINGS };
      await this.saveSettings();
      logger.info('Settings reset to defaults');
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to reset settings to defaults', err);
      return { success: false, error: err, message: 'Failed to reset settings' };
    }
  }

  /**
   * Get a profile by ID
   */
  getProfile(profileId: string): UserProfile | null {
    const profile = this.profiles.find(p => p.id === profileId);
    return profile ? { ...profile } : null;
  }

  /**
   * Save a profile
   */
  async saveProfile(profile: UserProfile): Promise<Result<void>> {
    try {
      const existingIndex = this.profiles.findIndex(p => p.id === profile.id);
      
      if (existingIndex >= 0) {
        // Update existing profile
        this.profiles[existingIndex] = { ...profile, lastModified: Date.now() };
        logger.info(`Profile updated: ${profile.name}`);
      } else {
        // Add new profile
        this.profiles.push({ ...profile, createdAt: Date.now(), lastModified: Date.now() });
        logger.info(`Profile created: ${profile.name}`);
      }

      await this.saveProfiles();
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to save profile: ${profile.name}`, err);
      return { success: false, error: err, message: 'Failed to save profile' };
    }
  }

  /**
   * Delete a profile
   */
  async deleteProfile(profileId: string): Promise<Result<void>> {
    try {
      const profileIndex = this.profiles.findIndex(p => p.id === profileId);
      
      if (profileIndex === -1) {
        return { success: false, message: 'Profile not found' };
      }

      const profileName = this.profiles[profileIndex].name;
      this.profiles.splice(profileIndex, 1);

      // If this was the active profile, clear it
      if (this.activeProfile?.id === profileId) {
        this.activeProfile = null;
        await AsyncStorage.removeItem(SettingsService.ACTIVE_PROFILE_KEY);
      }

      await this.saveProfiles();
      logger.info(`Profile deleted: ${profileName}`);
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to delete profile: ${profileId}`, err);
      return { success: false, error: err, message: 'Failed to delete profile' };
    }
  }

  /**
   * Get all profiles
   */
  getAllProfiles(): UserProfile[] {
    return this.profiles.map(p => ({ ...p }));
  }

  /**
   * Set the active profile
   */
  async setActiveProfile(profileId: string): Promise<Result<void>> {
    try {
      const profile = this.profiles.find(p => p.id === profileId);
      
      if (!profile) {
        return { success: false, message: 'Profile not found' };
      }

      this.activeProfile = { ...profile };
      this.currentSettings = { ...profile.settings };

      await AsyncStorage.setItem(SettingsService.ACTIVE_PROFILE_KEY, profileId);
      await this.saveSettings();

      logger.info(`Active profile set: ${profile.name}`);
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to set active profile: ${profileId}`, err);
      return { success: false, error: err, message: 'Failed to set active profile' };
    }
  }

  /**
   * Get the active profile
   */
  getActiveProfile(): UserProfile | null {
    return this.activeProfile ? { ...this.activeProfile } : null;
  }

  /**
   * Create a default profile for a user
   */
  createDefaultProfile(name: string, disabilityType: UserProfile['disabilityType']): UserProfile {
    const profileId = `profile_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Customize default settings based on disability type
    let customSettings = { ...DEFAULT_SETTINGS };
    
    switch (disabilityType) {
      case 'visual':
        customSettings = {
          ...customSettings,
          enableVoiceFeedback: true,
          enableHapticFeedback: true,
          voiceSpeed: 1.2,
          highContrastMode: true,
          fontSize: 'large',
          showDebugOverlay: false,
        };
        break;
      case 'motor':
        customSettings = {
          ...customSettings,
          inputSensitivity: 1.5,
          inputDelay: 100,
          enableInputQueue: true,
          maxQueueSize: 15,
        };
        break;
      case 'cognitive':
        customSettings = {
          ...customSettings,
          enableVoiceFeedback: true,
          voiceSpeed: 0.8,
          showDebugOverlay: true,
          processingQuality: 'low',
          frameRate: 20,
        };
        break;
    }

    return {
      id: profileId,
      name,
      description: `Default profile for ${disabilityType} accessibility`,
      settings: customSettings,
      disabilityType,
      customizations: {
        colorScheme: disabilityType === 'visual' ? 'high-contrast' : 'default',
        navigationMode: 'touch',
        feedbackPreferences: disabilityType === 'visual' ? ['audio', 'haptic'] : ['visual', 'audio'],
      },
      createdAt: Date.now(),
      lastModified: Date.now(),
    };
  }

  /**
   * Load settings from storage
   */
  private async loadSettings(): Promise<void> {
    try {
      const settingsJson = await AsyncStorage.getItem(SettingsService.SETTINGS_KEY);
      if (settingsJson) {
        const loadedSettings = JSON.parse(settingsJson);
        // Merge with defaults to ensure all properties exist
        this.currentSettings = { ...DEFAULT_SETTINGS, ...loadedSettings };
        logger.debug('Settings loaded from storage');
      } else {
        logger.debug('No saved settings found, using defaults');
      }
    } catch (error) {
      logger.error('Failed to load settings from storage', error as Error);
      this.currentSettings = DEFAULT_SETTINGS;
    }
  }

  /**
   * Save settings to storage
   */
  private async saveSettings(): Promise<void> {
    try {
      const settingsJson = JSON.stringify(this.currentSettings);
      await AsyncStorage.setItem(SettingsService.SETTINGS_KEY, settingsJson);
      logger.debug('Settings saved to storage');
    } catch (error) {
      logger.error('Failed to save settings to storage', error as Error);
      throw error;
    }
  }

  /**
   * Load profiles from storage
   */
  private async loadProfiles(): Promise<void> {
    try {
      const profilesJson = await AsyncStorage.getItem(SettingsService.PROFILES_KEY);
      if (profilesJson) {
        this.profiles = JSON.parse(profilesJson);
        logger.debug(`Loaded ${this.profiles.length} profiles from storage`);
      } else {
        logger.debug('No saved profiles found');
      }
    } catch (error) {
      logger.error('Failed to load profiles from storage', error as Error);
      this.profiles = [];
    }
  }

  /**
   * Save profiles to storage
   */
  private async saveProfiles(): Promise<void> {
    try {
      const profilesJson = JSON.stringify(this.profiles);
      await AsyncStorage.setItem(SettingsService.PROFILES_KEY, profilesJson);
      logger.debug('Profiles saved to storage');
    } catch (error) {
      logger.error('Failed to save profiles to storage', error as Error);
      throw error;
    }
  }

  /**
   * Load active profile from storage
   */
  private async loadActiveProfile(): Promise<void> {
    try {
      const activeProfileId = await AsyncStorage.getItem(SettingsService.ACTIVE_PROFILE_KEY);
      if (activeProfileId) {
        const profile = this.profiles.find(p => p.id === activeProfileId);
        if (profile) {
          this.activeProfile = { ...profile };
          this.currentSettings = { ...profile.settings };
          logger.debug(`Active profile loaded: ${profile.name}`);
        } else {
          logger.warn(`Active profile not found: ${activeProfileId}`);
          await AsyncStorage.removeItem(SettingsService.ACTIVE_PROFILE_KEY);
        }
      }
    } catch (error) {
      logger.error('Failed to load active profile from storage', error as Error);
    }
  }

  /**
   * Export all settings and profiles as JSON
   */
  async exportData(): Promise<string> {
    return JSON.stringify({
      settings: this.currentSettings,
      profiles: this.profiles,
      activeProfileId: this.activeProfile?.id || null,
      exportedAt: Date.now(),
    }, null, 2);
  }

  /**
   * Import settings and profiles from JSON
   */
  async importData(jsonData: string): Promise<Result<void>> {
    try {
      const data = JSON.parse(jsonData);
      
      if (data.settings) {
        this.currentSettings = { ...DEFAULT_SETTINGS, ...data.settings };
        await this.saveSettings();
      }
      
      if (data.profiles && Array.isArray(data.profiles)) {
        this.profiles = data.profiles;
        await this.saveProfiles();
      }
      
      if (data.activeProfileId) {
        const result = await this.setActiveProfile(data.activeProfileId);
        if (!result.success) {
          logger.warn('Failed to set active profile during import');
        }
      }
      
      logger.info('Data imported successfully');
      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to import data', err);
      return { success: false, error: err, message: 'Failed to import data' };
    }
  }
}

// Create singleton instance
export const settingsService = new SettingsService();
export default settingsService;