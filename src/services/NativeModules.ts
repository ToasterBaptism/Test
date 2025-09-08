/**
 * TypeScript interfaces for native Android modules
 */

import { NativeModules, NativeEventEmitter } from 'react-native';

// ============================================================================
// Screen Capture Module Interface
// ============================================================================

export interface ScreenCaptureConfig {
  frameRate?: number;
  quality?: 'low' | 'medium' | 'high';
}

export interface DisplayMetrics {
  width: number;
  height: number;
  density: number;
}

export interface FrameData {
  data: string; // Base64 encoded image data
  width: number;
  height: number;
  timestamp: number;
}

interface IScreenCaptureModule {
  requestScreenCapturePermission(): Promise<boolean>;
  startCapture(config: ScreenCaptureConfig): Promise<boolean>;
  stopCapture(): Promise<boolean>;
  setROI(x: number, y: number, width: number, height: number): Promise<boolean>;
  isCapturing(): Promise<boolean>;
  getDisplayMetrics(): Promise<DisplayMetrics>;
}

// ============================================================================
// Accessibility Module Interface
// ============================================================================

export interface InputActionData {
  id: string;
  type: 'tap' | 'swipe' | 'hold';
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  duration?: number;
  pressure?: number;
  priority?: 'low' | 'medium' | 'high' | 'critical';
}

export interface ServiceStatus {
  isEnabled: boolean;
  isGameActive: boolean;
  queueSize: number;
  gestureCount: number;
  lastGestureTime: number;
  isProcessingQueue: boolean;
}

export interface PerformanceMetrics {
  totalGestures: number;
  queueSize: number;
  timeSinceLastGesture: number;
  averageQueueProcessingTime: number;
  gesturesPerMinute: number;
}

export interface GameStateChangeEvent {
  isGameActive: boolean;
  gameState: string;
  timestamp: number;
}

interface IAccessibilityModule {
  isAccessibilityServiceEnabled(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;
  simulateTap(x: number, y: number, duration?: number): Promise<boolean>;
  simulateSwipe(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    duration?: number
  ): Promise<boolean>;
  simulateHold(x: number, y: number, duration?: number): Promise<boolean>;
  queueInputAction(actionData: InputActionData): Promise<boolean>;
  clearInputQueue(): Promise<boolean>;
  getServiceStatus(): Promise<ServiceStatus>;
  getPerformanceMetrics(): Promise<PerformanceMetrics>;
}

// ============================================================================
// Native Module Instances
// ============================================================================

export const ScreenCaptureModule: IScreenCaptureModule = NativeModules.ScreenCaptureModule;
export const AccessibilityModule: IAccessibilityModule = NativeModules.AccessibilityModule;

// ============================================================================
// Event Emitters
// ============================================================================

export const ScreenCaptureEventEmitter = new NativeEventEmitter(NativeModules.ScreenCaptureModule);
export const AccessibilityEventEmitter = new NativeEventEmitter(NativeModules.AccessibilityModule);

// ============================================================================
// Event Listeners
// ============================================================================

export type FrameReadyListener = (frameData: FrameData) => void;
export type GameStateChangeListener = (event: GameStateChangeEvent) => void;

export class NativeEventManager {
  private frameListeners: FrameReadyListener[] = [];
  private gameStateListeners: GameStateChangeListener[] = [];
  
  private frameSubscription: any = null;
  private gameStateSubscription: any = null;

  constructor() {
    this.setupEventListeners();
  }

  private setupEventListeners() {
    // Screen capture frame events
    this.frameSubscription = ScreenCaptureEventEmitter.addListener(
      'onFrameReady',
      (frameData: FrameData) => {
        this.frameListeners.forEach(listener => {
          try {
            listener(frameData);
          } catch (error) {
            console.error('Error in frame listener:', error);
          }
        });
      }
    );

    // Game state change events
    this.gameStateSubscription = AccessibilityEventEmitter.addListener(
      'onGameStateChange',
      (event: GameStateChangeEvent) => {
        this.gameStateListeners.forEach(listener => {
          try {
            listener(event);
          } catch (error) {
            console.error('Error in game state listener:', error);
          }
        });
      }
    );
  }

  /**
   * Add frame ready listener
   */
  addFrameListener(listener: FrameReadyListener): () => void {
    this.frameListeners.push(listener);
    
    return () => {
      const index = this.frameListeners.indexOf(listener);
      if (index > -1) {
        this.frameListeners.splice(index, 1);
      }
    };
  }

  /**
   * Add game state change listener
   */
  addGameStateListener(listener: GameStateChangeListener): () => void {
    this.gameStateListeners.push(listener);
    
    return () => {
      const index = this.gameStateListeners.indexOf(listener);
      if (index > -1) {
        this.gameStateListeners.splice(index, 1);
      }
    };
  }

  /**
   * Remove all listeners and clean up
   */
  cleanup() {
    this.frameListeners = [];
    this.gameStateListeners = [];
    
    if (this.frameSubscription) {
      this.frameSubscription.remove();
      this.frameSubscription = null;
    }
    
    if (this.gameStateSubscription) {
      this.gameStateSubscription.remove();
      this.gameStateSubscription = null;
    }
  }
}

// Create singleton instance
export const nativeEventManager = new NativeEventManager();

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if native modules are available
 */
export function areNativeModulesAvailable(): boolean {
  return !!(ScreenCaptureModule && AccessibilityModule);
}

/**
 * Get native module versions/info
 */
export async function getNativeModuleInfo(): Promise<{
  screenCapture: boolean;
  accessibility: boolean;
  platform: string;
}> {
  return {
    screenCapture: !!ScreenCaptureModule,
    accessibility: !!AccessibilityModule,
    platform: 'android',
  };
}

/**
 * Convert base64 image data to Uint8Array
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  return bytes;
}

/**
 * Convert Uint8Array to base64
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binaryString = '';
  for (let i = 0; i < bytes.length; i++) {
    binaryString += String.fromCharCode(bytes[i]);
  }
  return btoa(binaryString);
}