# Rocket League Sideswipe Access

A privacy-first, on-device Android accessibility application that empowers blind, visually impaired, and physically disabled individuals to independently play Rocket League Sideswipe using real-time AI vision for ball detection and trajectory prediction with automated input simulation.

## 🎯 Mission

To make Rocket League Sideswipe accessible to players with disabilities by providing AI-powered assistance that runs entirely on-device, ensuring privacy while delivering real-time gameplay support.

## ✨ Features

### 🤖 AI-Powered Assistance
- **Real-time Ball Detection**: Advanced computer vision to track ball position and movement
- **Trajectory Prediction**: Physics-based prediction of ball path including bounces
- **Smart Input Simulation**: Automated touch inputs based on game analysis
- **Adaptive Learning**: Improves performance based on gameplay patterns

### ♿ Accessibility First
- **Screen Reader Support**: Full compatibility with TalkBack and other assistive technologies
- **Voice Feedback**: Audio announcements for game events and system status
- **Haptic Feedback**: Vibration patterns for important game moments
- **High Contrast Mode**: Enhanced visibility for users with visual impairments
- **Customizable UI**: Adjustable font sizes and color schemes

### 🔒 Privacy & Security
- **On-Device Processing**: All AI processing happens locally - no data leaves your device
- **No Network Required**: Works completely offline for maximum privacy
- **Secure Permissions**: Uses Android's built-in accessibility and screen capture APIs
- **Open Source**: Transparent code for security auditing

### ⚙️ Advanced Configuration
- **Multiple Profiles**: Save different settings for various play styles
- **Sensitivity Controls**: Fine-tune detection thresholds and response timing
- **Performance Optimization**: Balance between accuracy and battery life
- **Debug Tools**: Technical information for troubleshooting

## 📱 System Requirements

- **Android Version**: 10.0 (API level 29) or higher
- **RAM**: Minimum 4GB, recommended 6GB+
- **Storage**: 500MB free space
- **Processor**: ARM64 architecture recommended for optimal AI performance
- **Permissions**: Screen capture and accessibility service access

## 🚀 Installation & Setup

### Development Setup

```bash
# Clone the repository
git clone https://github.com/your-username/rocket-league-sideswipe-access.git
cd RocketLeagueSideswipeAccess

# Install dependencies
npm install

# Install Android dependencies
cd android && ./gradlew build

# Start Metro bundler
npm start

# Run on Android device/emulator
npm run android
```

### Required Permissions

The app requires two critical permissions to function:

1. **Screen Capture Permission**:
   - Allows the app to see the game screen
   - Granted through a system dialog when first starting

2. **Accessibility Service**:
   - Enables touch input simulation
   - Must be manually enabled in Settings > Accessibility
   - Look for "RL Sideswipe Access" and toggle it on

## 🎮 How to Use

### Initial Setup

1. **Launch the App**: Open "RL Sideswipe Access"
2. **Grant Permissions**: Follow the permissions setup guide
3. **Configure Settings**: Adjust sensitivity and preferences
4. **Test Connection**: Verify all systems are working

### During Gameplay

1. **Start Rocket League Sideswipe**
2. **Return to RL Sideswipe Access**
3. **Tap "Start Assistance"**
4. **Switch back to the game**
5. **The AI will automatically assist with gameplay**

## 🏗️ Architecture

### Core Components

```
┌─────────────────────────────────────────────────────────────┐
│                    React Native UI Layer                    │
├─────────────────────────────────────────────────────────────┤
│  Screen Capture  │  AI Processing  │  Input Simulation     │
│     Service      │     Service     │      Service          │
├─────────────────────────────────────────────────────────────┤
│              Accessibility Orchestrator                     │
├─────────────────────────────────────────────────────────────┤
│   Android Services (MediaProjection, AccessibilityService) │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

- **Frontend**: React Native with TypeScript
- **State Management**: Zustand
- **AI Processing**: TensorFlow Lite
- **Native Layer**: Kotlin
- **Architecture**: Modular service-oriented design

## 🧪 Development

### Building

```bash
# Debug build
cd android && ./gradlew assembleDebug

# Release build
cd android && ./gradlew assembleRelease
```

### Testing

```bash
# Run unit tests
npm test

# Run linting
npm run lint

# Run type checking
npm run type-check
```

## 📊 Performance

### Typical Performance Metrics

- **CPU Usage**: 20-40% during active gameplay
- **Memory Usage**: 150-300MB depending on settings
- **Battery Impact**: 2-4 hours of continuous use
- **Inference Time**: 50-150ms per frame
- **Input Latency**: 100-300ms from detection to action

## 🤝 Contributing

We welcome contributions from the community! Areas for contribution include:

- **AI Model Improvements**: Better ball detection and trajectory prediction
- **Accessibility Features**: Enhanced support for various disabilities
- **Performance Optimization**: Reduce resource usage
- **UI/UX Improvements**: Better user experience design
- **Testing**: Automated and manual testing improvements
- **Documentation**: User guides and technical documentation

## 📄 License

This project is licensed under the MIT License.

## 📞 Support

### Troubleshooting

#### Common Issues

1. **App won't start assistance**:
   - Verify all permissions are granted
   - Check that Rocket League Sideswipe is running
   - Restart both apps

2. **Poor detection accuracy**:
   - Increase detection threshold in settings
   - Ensure good lighting conditions
   - Try different processing quality settings

3. **High battery usage**:
   - Reduce frame rate to 15 FPS
   - Use "Low" processing quality
   - Enable Android's battery optimization

## 📈 Analytics & Privacy

This app collects minimal analytics to improve performance:

- **Performance Metrics**: CPU usage, memory usage, inference times
- **Error Reports**: Crash logs and error messages (no personal data)
- **Usage Statistics**: Feature usage patterns (anonymized)

**What we DON'T collect**:
- Screen captures or game footage
- Personal information
- Location data
- Network activity
- Any data that leaves your device

All processing happens locally on your device to ensure maximum privacy and security.

---

**Made with ❤️ for the accessibility community**

*Empowering everyone to enjoy gaming, regardless of ability.*