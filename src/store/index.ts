/**
 * Global state management using Zustand
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  GameState,
  UserSettings,
  UserProfile,
  DetectionResult,
  TrajectoryPrediction,
  CaptureConfig,
  AccessibilityMode,
  PerformanceMetrics,
  DEFAULT_SETTINGS,
} from '../types';

// ============================================================================
// App State Interface
// ============================================================================

export interface AppState {
  // Screen capture state
  isCapturing: boolean;
  captureConfig: CaptureConfig;
  currentFrame: any | null; // ImageFrame
  
  // AI processing state
  detectionResults: DetectionResult[];
  trajectoryPrediction: TrajectoryPrediction | null;
  aiModelLoaded: boolean;
  performanceMetrics: PerformanceMetrics | null;
  
  // Game state
  currentGameState: GameState;
  
  // Settings and profiles
  userSettings: UserSettings;
  currentProfile: UserProfile | null;
  availableProfiles: UserProfile[];
  
  // UI state
  debugOverlayVisible: boolean;
  accessibilityMode: AccessibilityMode;
  isInitialized: boolean;
  
  // Error and status
  lastError: Error | null;
  connectionStatus: 'connected' | 'disconnected' | 'connecting';
  
  // Actions
  setCapturing: (capturing: boolean) => void;
  setCaptureConfig: (config: CaptureConfig) => void;
  setCurrentFrame: (frame: any) => void;
  
  addDetectionResult: (result: DetectionResult) => void;
  setTrajectoryPrediction: (prediction: TrajectoryPrediction | null) => void;
  setAIModelLoaded: (loaded: boolean) => void;
  setPerformanceMetrics: (metrics: PerformanceMetrics) => void;
  
  updateGameState: (state: Partial<GameState>) => void;
  resetGameState: () => void;
  
  updateSettings: (settings: Partial<UserSettings>) => void;
  resetSettings: () => void;
  setCurrentProfile: (profile: UserProfile | null) => void;
  addProfile: (profile: UserProfile) => void;
  removeProfile: (profileId: string) => void;
  updateProfile: (profileId: string, updates: Partial<UserProfile>) => void;
  
  setDebugOverlayVisible: (visible: boolean) => void;
  updateAccessibilityMode: (mode: Partial<AccessibilityMode>) => void;
  
  setError: (error: Error | null) => void;
  setConnectionStatus: (status: 'connected' | 'disconnected' | 'connecting') => void;
  setInitialized: (initialized: boolean) => void;
  
  // Utility actions
  clearDetectionHistory: () => void;
  getRecentDetections: (count?: number) => DetectionResult[];
}

// ============================================================================
// Initial State
// ============================================================================

const initialGameState: GameState = {
  phase: 'unknown',
  score: { player: 0, opponent: 0 },
  gameMode: 'casual',
  isBoostAvailable: false,
  canJump: true,
  isOnGround: true,
};

const initialCaptureConfig: CaptureConfig = {
  frameRate: 30,
  quality: 'medium',
  enableDynamicROI: true,
};

const initialAccessibilityMode: AccessibilityMode = {
  screenReaderEnabled: false,
  voiceControlEnabled: false,
  switchControlEnabled: false,
  eyeTrackingEnabled: false,
  highContrastEnabled: false,
  magnificationEnabled: false,
  reducedMotionEnabled: false,
};

// ============================================================================
// Store Creation
// ============================================================================

export const useAppStore = create<AppState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    isCapturing: false,
    captureConfig: initialCaptureConfig,
    currentFrame: null,
    
    detectionResults: [],
    trajectoryPrediction: null,
    aiModelLoaded: false,
    performanceMetrics: null,
    
    currentGameState: initialGameState,
    
    userSettings: DEFAULT_SETTINGS,
    currentProfile: null,
    availableProfiles: [],
    
    debugOverlayVisible: false,
    accessibilityMode: initialAccessibilityMode,
    isInitialized: false,
    
    lastError: null,
    connectionStatus: 'disconnected',
    
    // Screen capture actions
    setCapturing: (capturing: boolean) => {
      set({ isCapturing: capturing });
    },
    
    setCaptureConfig: (config: CaptureConfig) => {
      set({ captureConfig: config });
    },
    
    setCurrentFrame: (frame: any) => {
      set({ currentFrame: frame });
    },
    
    // AI processing actions
    addDetectionResult: (result: DetectionResult) => {
      set((state) => {
        const newResults = [...state.detectionResults, result];
        // Keep only the last 100 detection results to prevent memory issues
        if (newResults.length > 100) {
          newResults.splice(0, newResults.length - 100);
        }
        return { detectionResults: newResults };
      });
    },
    
    setTrajectoryPrediction: (prediction: TrajectoryPrediction | null) => {
      set({ trajectoryPrediction: prediction });
    },
    
    setAIModelLoaded: (loaded: boolean) => {
      set({ aiModelLoaded: loaded });
    },
    
    setPerformanceMetrics: (metrics: PerformanceMetrics) => {
      set({ performanceMetrics: metrics });
    },
    
    // Game state actions
    updateGameState: (newState: Partial<GameState>) => {
      set((state) => ({
        currentGameState: { ...state.currentGameState, ...newState },
      }));
    },
    
    resetGameState: () => {
      set({ currentGameState: initialGameState });
    },
    
    // Settings actions
    updateSettings: (newSettings: Partial<UserSettings>) => {
      set((state) => ({
        userSettings: { ...state.userSettings, ...newSettings },
      }));
    },
    
    resetSettings: () => {
      set({ userSettings: DEFAULT_SETTINGS });
    },
    
    setCurrentProfile: (profile: UserProfile | null) => {
      set({ currentProfile: profile });
      if (profile) {
        set({ userSettings: profile.settings });
      }
    },
    
    addProfile: (profile: UserProfile) => {
      set((state) => ({
        availableProfiles: [...state.availableProfiles, profile],
      }));
    },
    
    removeProfile: (profileId: string) => {
      set((state) => ({
        availableProfiles: state.availableProfiles.filter(p => p.id !== profileId),
        currentProfile: state.currentProfile?.id === profileId ? null : state.currentProfile,
      }));
    },
    
    updateProfile: (profileId: string, updates: Partial<UserProfile>) => {
      set((state) => {
        const updatedProfiles = state.availableProfiles.map(profile =>
          profile.id === profileId
            ? { ...profile, ...updates, lastModified: Date.now() }
            : profile
        );
        
        const updatedCurrentProfile = state.currentProfile?.id === profileId
          ? { ...state.currentProfile, ...updates, lastModified: Date.now() }
          : state.currentProfile;
        
        return {
          availableProfiles: updatedProfiles,
          currentProfile: updatedCurrentProfile,
        };
      });
    },
    
    // UI actions
    setDebugOverlayVisible: (visible: boolean) => {
      set({ debugOverlayVisible: visible });
    },
    
    updateAccessibilityMode: (mode: Partial<AccessibilityMode>) => {
      set((state) => ({
        accessibilityMode: { ...state.accessibilityMode, ...mode },
      }));
    },
    
    // Error and status actions
    setError: (error: Error | null) => {
      set({ lastError: error });
    },
    
    setConnectionStatus: (status: 'connected' | 'disconnected' | 'connecting') => {
      set({ connectionStatus: status });
    },
    
    setInitialized: (initialized: boolean) => {
      set({ isInitialized: initialized });
    },
    
    // Utility actions
    clearDetectionHistory: () => {
      set({ detectionResults: [] });
    },
    
    getRecentDetections: (count: number = 10) => {
      const { detectionResults } = get();
      return detectionResults.slice(-count);
    },
  }))
);

// ============================================================================
// Selectors
// ============================================================================

// Performance-optimized selectors
export const useIsCapturing = () => useAppStore(state => state.isCapturing);
export const useGameState = () => useAppStore(state => state.currentGameState);
export const useUserSettings = () => useAppStore(state => state.userSettings);
export const useCurrentProfile = () => useAppStore(state => state.currentProfile);
export const useDetectionResults = () => useAppStore(state => state.detectionResults);
export const useTrajectoryPrediction = () => useAppStore(state => state.trajectoryPrediction);
export const useDebugOverlayVisible = () => useAppStore(state => state.debugOverlayVisible);
export const useAccessibilityMode = () => useAppStore(state => state.accessibilityMode);
export const usePerformanceMetrics = () => useAppStore(state => state.performanceMetrics);
export const useConnectionStatus = () => useAppStore(state => state.connectionStatus);
export const useLastError = () => useAppStore(state => state.lastError);

// Computed selectors
export const useIsAIReady = () => useAppStore(state => state.aiModelLoaded && state.isCapturing);
export const useHasRecentDetections = () => useAppStore(state => 
  state.detectionResults.length > 0 && 
  Date.now() - state.detectionResults[state.detectionResults.length - 1].timestamp < 5000
);

// ============================================================================
// Store Subscriptions and Middleware
// ============================================================================

// Subscribe to settings changes to persist them
useAppStore.subscribe(
  (state) => state.userSettings,
  (settings) => {
    // Persist settings to AsyncStorage
    // This will be implemented in the settings service
    console.log('Settings changed:', settings);
  }
);

// Subscribe to profile changes
useAppStore.subscribe(
  (state) => state.currentProfile,
  (profile) => {
    console.log('Current profile changed:', profile?.name);
  }
);

// Subscribe to game state changes for logging
useAppStore.subscribe(
  (state) => state.currentGameState,
  (gameState, previousGameState) => {
    if (gameState.phase !== previousGameState?.phase) {
      console.log('Game phase changed:', previousGameState?.phase, '->', gameState.phase);
    }
  }
);

// Subscribe to errors for logging
useAppStore.subscribe(
  (state) => state.lastError,
  (error) => {
    if (error) {
      console.error('App error:', error);
    }
  }
);

export default useAppStore;