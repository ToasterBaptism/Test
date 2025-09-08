# Development Guide

## Project Structure

```
RocketLeagueSideswipeAccess/
├── android/                          # Android native code
│   ├── app/src/main/java/com/rocketleaguesideswipeaccess/
│   │   ├── modules/                  # React Native bridge modules
│   │   │   ├── ScreenCaptureModule.kt
│   │   │   ├── AccessibilityModule.kt
│   │   │   └── RLSideswipeAccessPackage.kt
│   │   ├── services/                 # Android services
│   │   │   ├── ScreenCaptureService.kt
│   │   │   ├── AccessibilityInputService.kt
│   │   │   └── AIProcessingService.kt
│   │   ├── MainActivity.kt
│   │   └── MainApplication.kt
│   └── app/src/main/res/
│       ├── xml/accessibility_service_config.xml
│       └── values/strings.xml
├── src/                              # React Native TypeScript code
│   ├── components/                   # React components
│   │   └── App.tsx
│   ├── screens/                      # Screen components
│   │   ├── HomeScreen.tsx
│   │   ├── SettingsScreen.tsx
│   │   ├── DebugScreen.tsx
│   │   ├── PermissionsScreen.tsx
│   │   └── ProfileScreen.tsx
│   ├── services/                     # Service layer
│   │   ├── NativeModules.ts
│   │   ├── ScreenCaptureService.ts
│   │   ├── AIProcessingService.ts
│   │   ├── InputSimulationService.ts
│   │   ├── GameStateService.ts
│   │   ├── AccessibilityOrchestrator.ts
│   │   ├── SettingsService.ts
│   │   └── LoggerService.ts
│   ├── store/                        # State management
│   │   └── index.ts
│   ├── types/                        # TypeScript definitions
│   │   └── index.ts
│   └── utils/                        # Utility functions
├── tests/                            # Test files
│   ├── unit/
│   ├── integration/
│   └── accessibility/
├── docs/                             # Documentation
├── ai-models/                        # AI model files
└── package.json
```

## Architecture Overview

### Service Layer Architecture

The application follows a modular service-oriented architecture:

1. **Native Android Services**:
   - `ScreenCaptureService`: Handles screen capture using MediaProjection API
   - `AccessibilityInputService`: Manages touch input simulation
   - `AIProcessingService`: Processes frames with TensorFlow Lite

2. **React Native Services**:
   - `ScreenCaptureService`: Manages screen capture lifecycle
   - `AIProcessingService`: Coordinates AI processing and predictions
   - `InputSimulationService`: Handles input action queuing and execution
   - `GameStateService`: Tracks and analyzes game state
   - `AccessibilityOrchestrator`: Coordinates all services

3. **State Management**:
   - Zustand store for global state
   - Optimized selectors for performance
   - Persistent settings storage

### Data Flow

```
Screen Capture → Frame Processing → AI Analysis → Decision Making → Input Simulation
      ↓              ↓                  ↓              ↓              ↓
   Native API    Image Pipeline    TensorFlow Lite  Game Logic   Accessibility API
```

## Development Setup

### Prerequisites

- Node.js 18.x or higher
- Android SDK (API 34)
- Java 17
- React Native CLI
- Android device or emulator

### Installation

```bash
# Clone and setup
git clone <repository-url>
cd RocketLeagueSideswipeAccess
npm install

# Android setup
cd android
./gradlew build
cd ..

# Start development
npm start
npm run android
```

### Environment Configuration

Create a `.env` file in the root directory:

```env
# Development settings
DEBUG_MODE=true
LOG_LEVEL=debug
AI_MODEL_PATH=ai-models/ball_detection_model.tflite

# Performance settings
DEFAULT_FRAME_RATE=30
DEFAULT_DETECTION_THRESHOLD=0.5
DEFAULT_INPUT_DELAY=100
```

## Code Style and Standards

### TypeScript Guidelines

- Use strict TypeScript configuration
- Define interfaces for all data structures
- Use proper error handling with Result types
- Document complex functions with JSDoc

### React Native Best Practices

- Use functional components with hooks
- Implement proper accessibility labels
- Follow React Native performance guidelines
- Use proper state management patterns

### Android Development

- Follow Kotlin coding conventions
- Use proper error handling and logging
- Implement lifecycle-aware components
- Follow Android accessibility guidelines

## Testing Strategy

### Unit Tests

```bash
# Run unit tests
npm test

# Run with coverage
npm run test:coverage
```

Test files are located in `tests/unit/` and cover:
- Service layer functionality
- State management logic
- Utility functions
- Error handling

### Integration Tests

```bash
# Run integration tests
npm run test:integration
```

Integration tests cover:
- Service communication
- Native module integration
- End-to-end workflows

### Accessibility Tests

```bash
# Run accessibility tests
npm run test:accessibility
```

Accessibility tests verify:
- Screen reader compatibility
- Keyboard navigation
- High contrast support
- Touch target sizes

### Manual Testing

1. **Functional Testing**:
   - Test all user flows
   - Verify permission handling
   - Test error scenarios

2. **Performance Testing**:
   - Monitor CPU and memory usage
   - Test battery impact
   - Measure inference times

3. **Accessibility Testing**:
   - Test with TalkBack enabled
   - Verify high contrast mode
   - Test with external keyboards

## AI Model Integration

### Model Requirements

- Input: 416x416 RGB images
- Output: Bounding boxes with confidence scores
- Format: TensorFlow Lite (.tflite)
- Quantization: INT8 for optimal performance

### Model Training

1. **Data Collection**:
   - Collect diverse gameplay footage
   - Annotate ball positions
   - Include various lighting conditions

2. **Training Process**:
   - Use YOLO or similar architecture
   - Train on mobile-optimized model
   - Validate on test dataset

3. **Model Optimization**:
   - Quantize to INT8
   - Optimize for mobile inference
   - Test on target devices

### Model Deployment

```bash
# Place model in ai-models directory
cp ball_detection_model.tflite ai-models/

# Update model path in configuration
# Model will be loaded automatically
```

## Performance Optimization

### CPU Optimization

- Use efficient image processing
- Minimize memory allocations
- Optimize inference frequency
- Use background threads

### Memory Management

- Implement proper cleanup
- Monitor memory usage
- Use object pooling where appropriate
- Handle large image buffers efficiently

### Battery Optimization

- Adjust frame rate based on performance
- Use GPU acceleration when available
- Implement power-saving modes
- Monitor thermal throttling

## Accessibility Implementation

### Screen Reader Support

```typescript
// Example accessibility implementation
<TouchableOpacity
  accessibilityLabel="Start accessibility assistance"
  accessibilityHint="Begins AI-powered game assistance"
  accessibilityRole="button"
  onPress={handleStart}
>
  <Text>Start Assistance</Text>
</TouchableOpacity>
```

### High Contrast Mode

```typescript
// Dynamic styling based on accessibility mode
const styles = StyleSheet.create({
  container: {
    backgroundColor: accessibilityMode.highContrastEnabled ? '#000000' : '#ffffff',
  },
  text: {
    color: accessibilityMode.highContrastEnabled ? '#ffffff' : '#333333',
  },
});
```

### Voice Feedback

```typescript
// Implement voice announcements
const announceStatus = (message: string) => {
  if (settings.voiceFeedbackEnabled) {
    AccessibilityInfo.announceForAccessibility(message);
  }
};
```

## Security Considerations

### Privacy Protection

- All processing happens on-device
- No network communication required
- Screen captures are not stored
- User data is not transmitted

### Permission Handling

- Request minimal required permissions
- Explain permission usage clearly
- Handle permission denials gracefully
- Provide fallback functionality

### Code Security

- Validate all inputs
- Use secure coding practices
- Implement proper error handling
- Regular security audits

## Deployment

### Debug Build

```bash
cd android
./gradlew assembleDebug
```

### Release Build

```bash
# Generate release keystore
keytool -genkey -v -keystore release-key.keystore -alias release -keyalg RSA -keysize 2048 -validity 10000

# Build release APK
cd android
./gradlew assembleRelease
```

### Distribution

1. **Internal Testing**:
   - Use Android App Bundle
   - Test on multiple devices
   - Verify accessibility features

2. **Beta Release**:
   - Distribute to accessibility community
   - Collect feedback and metrics
   - Iterate based on user input

3. **Production Release**:
   - Final testing and validation
   - Prepare store listings
   - Monitor post-release metrics

## Monitoring and Analytics

### Performance Monitoring

- Track inference times
- Monitor memory usage
- Measure battery impact
- Log error rates

### User Analytics

- Feature usage patterns
- Performance metrics
- Error reporting
- Accessibility usage

### Privacy-Compliant Logging

```typescript
// Example privacy-safe logging
logger.info('Ball detected', {
  confidence: detection.confidence,
  processingTime: inferenceTime,
  // No screen capture data or personal info
});
```

## Troubleshooting

### Common Issues

1. **Model Loading Failures**:
   - Check model file path
   - Verify model format
   - Check device compatibility

2. **Permission Issues**:
   - Verify accessibility service is enabled
   - Check screen capture permission
   - Restart app after permission changes

3. **Performance Issues**:
   - Reduce frame rate
   - Lower processing quality
   - Check device specifications

### Debug Tools

- Use debug overlay for real-time metrics
- Enable verbose logging
- Use Android profiler
- Monitor system resources

## Contributing

### Code Review Process

1. Create feature branch
2. Implement changes with tests
3. Run full test suite
4. Submit pull request
5. Address review feedback
6. Merge after approval

### Documentation Requirements

- Update relevant documentation
- Add inline code comments
- Update API documentation
- Include usage examples

### Testing Requirements

- Unit tests for new functionality
- Integration tests for service changes
- Accessibility tests for UI changes
- Manual testing on real devices

## Future Enhancements

### Planned Features

- Custom model training interface
- Multi-language support
- Advanced statistics dashboard
- Cloud sync for settings

### Technical Improvements

- WebRTC for real-time streaming
- Edge computing integration
- Advanced ML model architectures
- Cross-platform support

### Accessibility Enhancements

- Voice control interface
- Eye tracking support
- Switch control integration
- Customizable gesture recognition