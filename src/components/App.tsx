/**
 * Main App Component
 * Root component for the Rocket League Sideswipe Access application
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Alert,
  BackHandler,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

import { useAppStore } from '../store';
import { accessibilityOrchestrator } from '../services/AccessibilityOrchestrator';
import { createLogger } from '../services/LoggerService';

// Import screens
import HomeScreen from '../screens/HomeScreen';
import SettingsScreen from '../screens/SettingsScreen';
import DebugScreen from '../screens/DebugScreen';
import ProfileScreen from '../screens/ProfileScreen';
import PermissionsScreen from '../screens/PermissionsScreen';

const logger = createLogger('App');
const Stack = createStackNavigator();

const App: React.FC = () => {
  const [isInitializing, setIsInitializing] = useState(true);
  const { isInitialized, lastError, accessibilityMode } = useAppStore();

  useEffect(() => {
    initializeApp();
    setupBackHandler();
    
    return () => {
      cleanup();
    };
  }, []);

  /**
   * Initialize the application
   */
  const initializeApp = async (): Promise<void> => {
    try {
      logger.info('Initializing application');
      
      // Wait for orchestrator to initialize
      // The orchestrator will handle service initialization
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setIsInitializing(false);
      logger.info('Application initialized successfully');
      
    } catch (error) {
      logger.error('Failed to initialize application', error as Error);
      setIsInitializing(false);
      
      Alert.alert(
        'Initialization Error',
        'Failed to initialize the application. Some features may not work properly.',
        [{ text: 'OK' }]
      );
    }
  };

  /**
   * Setup back handler for Android
   */
  const setupBackHandler = (): void => {
    const backAction = () => {
      Alert.alert(
        'Exit App',
        'Are you sure you want to exit?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Exit', onPress: () => BackHandler.exitApp() },
        ]
      );
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    
    return () => backHandler.remove();
  };

  /**
   * Cleanup resources
   */
  const cleanup = (): void => {
    logger.info('Cleaning up application');
    accessibilityOrchestrator.cleanup();
  };

  /**
   * Handle errors
   */
  useEffect(() => {
    if (lastError) {
      logger.error('Application error', lastError);
      
      Alert.alert(
        'Error',
        lastError.message || 'An unexpected error occurred',
        [{ text: 'OK' }]
      );
    }
  }, [lastError]);

  if (isInitializing) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar 
          barStyle={accessibilityMode.highContrastEnabled ? 'light-content' : 'dark-content'}
          backgroundColor={accessibilityMode.highContrastEnabled ? '#000000' : '#ffffff'}
        />
        <Text style={[
          styles.loadingText,
          accessibilityMode.highContrastEnabled && styles.highContrastText
        ]}>
          Initializing Rocket League Sideswipe Access...
        </Text>
        <Text style={[
          styles.loadingSubtext,
          accessibilityMode.highContrastEnabled && styles.highContrastSubtext
        ]}>
          Setting up accessibility services
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar 
        barStyle={accessibilityMode.highContrastEnabled ? 'light-content' : 'dark-content'}
        backgroundColor={accessibilityMode.highContrastEnabled ? '#000000' : '#ffffff'}
      />
      
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: {
            backgroundColor: accessibilityMode.highContrastEnabled ? '#000000' : '#ffffff',
          },
          headerTintColor: accessibilityMode.highContrastEnabled ? '#ffffff' : '#000000',
          headerTitleStyle: {
            fontWeight: 'bold',
            fontSize: 18,
          },
        }}
      >
        <Stack.Screen 
          name="Home" 
          component={HomeScreen}
          options={{ 
            title: 'RL Sideswipe Access',
            headerAccessibilityLabel: 'Home screen, Rocket League Sideswipe Access'
          }}
        />
        
        <Stack.Screen 
          name="Settings" 
          component={SettingsScreen}
          options={{ 
            title: 'Settings',
            headerAccessibilityLabel: 'Settings screen'
          }}
        />
        
        <Stack.Screen 
          name="Debug" 
          component={DebugScreen}
          options={{ 
            title: 'Debug Information',
            headerAccessibilityLabel: 'Debug information screen'
          }}
        />
        
        <Stack.Screen 
          name="Profile" 
          component={ProfileScreen}
          options={{ 
            title: 'User Profiles',
            headerAccessibilityLabel: 'User profiles screen'
          }}
        />
        
        <Stack.Screen 
          name="Permissions" 
          component={PermissionsScreen}
          options={{ 
            title: 'Permissions',
            headerAccessibilityLabel: 'Permissions setup screen'
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 20,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    textAlign: 'center',
    marginBottom: 10,
  },
  loadingSubtext: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
  },
  highContrastText: {
    color: '#ffffff',
    backgroundColor: '#000000',
  },
  highContrastSubtext: {
    color: '#cccccc',
    backgroundColor: '#000000',
  },
});

export default App;