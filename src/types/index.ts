/**
 * Core type definitions for Rocket League Sideswipe Access
 */

// ============================================================================
// Screen Capture Types
// ============================================================================

export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptureConfig {
  frameRate: number; // 15-30 FPS
  quality: 'low' | 'medium' | 'high';
  roi?: Rectangle; // Region of Interest
  enableDynamicROI: boolean;
}

export interface ImageFrame {
  data: Uint8Array;
  width: number;
  height: number;
  timestamp: number;
  format: 'RGB' | 'RGBA' | 'YUV';
}

// ============================================================================
// AI Processing Types
// ============================================================================

export interface DetectionResult {
  ballDetected: boolean;
  boundingBox?: Rectangle;
  confidence: number;
  timestamp: number;
  velocity?: Vector2D;
}

export interface Vector2D {
  x: number;
  y: number;
}

export interface TrajectoryPrediction {
  predictedPath: Vector2D[];
  confidence: number;
  timeToTarget?: number;
  impactPoint?: Vector2D;
  bouncePoints?: Vector2D[];
}

export interface PerformanceMetrics {
  inferenceTime: number; // milliseconds
  frameProcessingTime: number;
  memoryUsage: number; // MB
  cpuUsage: number; // percentage
  batteryImpact: 'low' | 'medium' | 'high';
}

// ============================================================================
// Input Simulation Types
// ============================================================================

export interface TouchAction {
  type: 'tap' | 'hold' | 'release';
  position: Vector2D;
  duration?: number; // for hold actions
  pressure?: number; // 0-1
}

export interface SwipeGesture {
  startPosition: Vector2D;
  endPosition: Vector2D;
  duration: number;
  velocity?: number;
}

export interface InputAction {
  id: string;
  type: 'touch' | 'swipe' | 'multi-touch';
  action: TouchAction | SwipeGesture;
  priority: 'low' | 'medium' | 'high' | 'critical';
  timestamp: number;
  delay?: number; // milliseconds to wait before execution
}

// ============================================================================
// Game State Types
// ============================================================================

export interface GameState {
  phase: 'menu' | 'loading' | 'gameplay' | 'pause' | 'end' | 'unknown';
  score: {
    player: number;
    opponent: number;
  };
  timeRemaining?: number; // seconds
  playerPosition?: Vector2D;
  ballPosition?: Vector2D;
  gameMode: 'casual' | 'ranked' | 'tournament' | 'training';
  isBoostAvailable: boolean;
  canJump: boolean;
  isOnGround: boolean;
}

// ============================================================================
// Settings Types
// ============================================================================

export interface UserSettings {
  // Performance settings
  frameRate: number;
  processingQuality: 'low' | 'medium' | 'high';
  batteryOptimization: boolean;
  
  // Accessibility settings
  enableVoiceFeedback: boolean;
  enableHapticFeedback: boolean;
  voiceSpeed: number; // 0.5 - 2.0
  highContrastMode: boolean;
  fontSize: 'small' | 'medium' | 'large' | 'extra-large';
  
  // Input settings
  inputSensitivity: number; // 0.1 - 2.0
  inputDelay: number; // milliseconds
  enableInputQueue: boolean;
  maxQueueSize: number;
  
  // AI settings
  detectionThreshold: number; // 0.1 - 1.0
  trajectoryPredictionEnabled: boolean;
  predictionLookahead: number; // seconds
  
  // Debug settings
  showDebugOverlay: boolean;
  logLevel: 'error' | 'warn' | 'info' | 'debug';
  enablePerformanceMonitoring: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  description?: string;
  settings: UserSettings;
  disabilityType: 'visual' | 'motor' | 'cognitive' | 'multiple' | 'none';
  customizations: {
    colorScheme?: 'default' | 'high-contrast' | 'dark' | 'light';
    navigationMode?: 'touch' | 'voice' | 'switch' | 'eye-tracking';
    feedbackPreferences: ('visual' | 'audio' | 'haptic')[];
  };
  createdAt: number;
  lastModified: number;
}

// ============================================================================
// Accessibility Types
// ============================================================================

export interface HapticPattern {
  type: 'success' | 'error' | 'warning' | 'info' | 'custom';
  pattern?: number[]; // vibration pattern in milliseconds
  intensity?: number; // 0-1
}

export interface VoiceAnnouncement {
  text: string;
  priority: 'low' | 'medium' | 'high' | 'interrupt';
  language?: string;
  speed?: number;
  pitch?: number;
}

export interface AccessibilityMode {
  screenReaderEnabled: boolean;
  voiceControlEnabled: boolean;
  switchControlEnabled: boolean;
  eyeTrackingEnabled: boolean;
  highContrastEnabled: boolean;
  magnificationEnabled: boolean;
  reducedMotionEnabled: boolean;
}

// ============================================================================
// Plugin Types
// ============================================================================

export interface PluginContext {
  settings: UserSettings;
  gameState: GameState;
  logger: ILogger;
  storage: IStorage;
}

export interface PluginResult {
  success: boolean;
  data?: any;
  error?: string;
  actions?: InputAction[];
}

export interface PluginMetadata {
  name: string;
  version: string;
  description: string;
  author: string;
  supportedGames: string[];
  requiredPermissions: string[];
  minAppVersion: string;
}

// ============================================================================
// Service Interfaces
// ============================================================================

export interface IScreenCaptureService {
  startCapture(config: CaptureConfig): Promise<Result<void>>;
  stopCapture(): Promise<Result<void>>;
  setROI(region: Rectangle): void;
  getCurrentFrame(): ImageFrame | null;
  isCapturing(): boolean;
  onFrameReady: (callback: (frame: ImageFrame) => void) => void;
  removeFrameCallback: (callback: (frame: ImageFrame) => void) => void;
}

export interface IAIProcessingService {
  loadModel(modelPath: string): Promise<Result<void>>;
  processFrame(frame: ImageFrame): Promise<Result<DetectionResult>>;
  predictTrajectory(detections: DetectionResult[]): Promise<Result<TrajectoryPrediction>>;
  getPerformanceMetrics(): PerformanceMetrics;
  isModelLoaded(): boolean;
  unloadModel(): Promise<void>;
}

export interface IInputSimulationService {
  initialize(): Promise<Result<void>>;
  simulateTouch(action: TouchAction): Promise<Result<void>>;
  simulateSwipe(gesture: SwipeGesture): Promise<Result<void>>;
  queueAction(action: InputAction): void;
  clearQueue(): void;
  getQueueSize(): number;
  isEnabled(): boolean;
}

export interface IGameStateService {
  getCurrentState(): GameState;
  updateState(newState: Partial<GameState>): void;
  resetState(): void;
  onStateChange: (callback: (state: GameState) => void) => void;
  removeStateChangeCallback: (callback: (state: GameState) => void) => void;
}

export interface ISettingsService {
  getSetting<T>(key: string): T | null;
  setSetting<T>(key: string, value: T): Promise<Result<void>>;
  getSettings(): UserSettings;
  updateSettings(settings: Partial<UserSettings>): Promise<Result<void>>;
  resetToDefaults(): Promise<Result<void>>;
  
  getProfile(profileId: string): UserProfile | null;
  saveProfile(profile: UserProfile): Promise<Result<void>>;
  deleteProfile(profileId: string): Promise<Result<void>>;
  getAllProfiles(): UserProfile[];
  setActiveProfile(profileId: string): Promise<Result<void>>;
  getActiveProfile(): UserProfile | null;
}

export interface IAccessibilityService {
  announceText(announcement: VoiceAnnouncement): void;
  provideHapticFeedback(pattern: HapticPattern): void;
  setHighContrastMode(enabled: boolean): void;
  setMagnificationEnabled(enabled: boolean): void;
  isScreenReaderActive(): boolean;
  getAccessibilityMode(): AccessibilityMode;
  updateAccessibilityMode(mode: Partial<AccessibilityMode>): void;
}

export interface IPluginManager {
  loadPlugin(pluginPath: string): Promise<Result<IGamePlugin>>;
  unloadPlugin(pluginName: string): Promise<Result<void>>;
  getLoadedPlugins(): IGamePlugin[];
  executePlugin(pluginName: string, data: any): Promise<Result<PluginResult>>;
  getPluginMetadata(pluginName: string): PluginMetadata | null;
}

export interface IGamePlugin {
  metadata: PluginMetadata;
  initialize(context: PluginContext): Promise<Result<void>>;
  processFrame(frame: ImageFrame): Promise<Result<PluginResult>>;
  handleGameStateChange(state: GameState): Promise<Result<void>>;
  cleanup(): Promise<Result<void>>;
}

// ============================================================================
// Utility Types
// ============================================================================

export interface Result<T, E = Error> {
  success: boolean;
  data?: T;
  error?: E;
  message?: string;
}

export interface ILogger {
  debug(message: string, ...args: any[]): void;
  info(message: string, ...args: any[]): void;
  warn(message: string, ...args: any[]): void;
  error(message: string, error?: Error, ...args: any[]): void;
}

export interface IStorage {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
  getAllKeys(): Promise<string[]>;
}

// ============================================================================
// Event Types
// ============================================================================

export interface AppEvent {
  type: string;
  timestamp: number;
  data?: any;
}

export interface FrameProcessedEvent extends AppEvent {
  type: 'frame_processed';
  data: {
    frame: ImageFrame;
    detectionResult: DetectionResult;
    processingTime: number;
  };
}

export interface InputActionEvent extends AppEvent {
  type: 'input_action';
  data: {
    action: InputAction;
    result: 'success' | 'failed' | 'queued';
  };
}

export interface GameStateChangeEvent extends AppEvent {
  type: 'game_state_change';
  data: {
    previousState: GameState;
    newState: GameState;
  };
}

export interface ErrorEvent extends AppEvent {
  type: 'error';
  data: {
    error: Error;
    context: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
  };
}

// ============================================================================
// Constants
// ============================================================================

export const DEFAULT_SETTINGS: UserSettings = {
  frameRate: 30,
  processingQuality: 'medium',
  batteryOptimization: true,
  enableVoiceFeedback: true,
  enableHapticFeedback: true,
  voiceSpeed: 1.0,
  highContrastMode: false,
  fontSize: 'medium',
  inputSensitivity: 1.0,
  inputDelay: 50,
  enableInputQueue: true,
  maxQueueSize: 10,
  detectionThreshold: 0.7,
  trajectoryPredictionEnabled: true,
  predictionLookahead: 2.0,
  showDebugOverlay: false,
  logLevel: 'info',
  enablePerformanceMonitoring: false,
};

export const SUPPORTED_GAMES = ['rocket-league-sideswipe'] as const;
export type SupportedGame = typeof SUPPORTED_GAMES[number];