# Rocket League Sideswipe Access

A privacy-first, on-device Android application empowering blind, visually impaired, and physically disabled individuals to independently play Rocket League Sideswipe by using real-time AI vision for ball detection and trajectory overlay/prediction, simulating appropriate inputs via Android's Accessibility Service.

## Project Overview

This application provides accessibility features for Rocket League Sideswipe through:
- Real-time AI-powered ball detection and trajectory prediction
- On-device processing for privacy protection
- Android Accessibility Service integration for input simulation
- Customizable settings for different user needs
- Comprehensive accessibility support for blind and visually impaired users

## Technology Stack

- **Android SDK (API 34)**: Native Android development
- **React Native**: Cross-platform UI development
- **Kotlin**: Core Android service logic
- **TensorFlow Lite**: On-device AI model inference
- **MediaProjection API**: Screen capture functionality
- **Android Accessibility Service**: Input simulation

## Development Status

🚧 **Currently in Development** - Phase 1: Environment Setup and Tooling

## Project Structure

```
RocketLeagueSideswipeAccess/
├── android/                 # Native Android code
│   ├── app/
│   │   ├── src/main/java/   # Kotlin source code
│   │   └── src/main/res/    # Android resources
│   └── gradle/              # Gradle configuration
├── src/                     # React Native source code
│   ├── components/          # Reusable UI components
│   ├── screens/            # Application screens
│   ├── services/           # Business logic services
│   └── utils/              # Utility functions
├── ai-models/              # AI model files and training scripts
├── docs/                   # Documentation
└── tests/                  # Test files
```

## Getting Started

### Prerequisites

- Java 17 or higher
- Node.js 18 or higher
- Android SDK (API 34)
- React Native CLI

### Installation

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up Android SDK environment variables
4. Run the application: `npx react-native run-android`

## Contributing

Please read our [Contributing Guidelines](docs/CONTRIBUTING.md) before submitting pull requests.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Accessibility Statement

This application is designed with accessibility as a core principle. We are committed to ensuring that our application is usable by individuals with disabilities and follows WCAG 2.1 AA guidelines.

## Ethics and Fair Play

This application is designed as an assistive technology to enable accessibility for players with disabilities. It is not intended for cheating or gaining unfair advantages in competitive play.