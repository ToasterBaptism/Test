#!/bin/bash

# Complete build script for Rocket League Sideswipe Access

set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "🚀 Building Rocket League Sideswipe Access"
echo "Project root: $PROJECT_ROOT"

# Step 1: Setup dependencies
echo ""
echo "📦 Setting up dependencies..."
"$PROJECT_ROOT/scripts/setup_dependencies.sh"

# Step 2: Deploy models
echo ""
echo "🧠 Deploying AI models..."
"$PROJECT_ROOT/scripts/deploy_models.sh"

# Step 3: Build React Native bundle
echo ""
echo "⚛️ Building React Native bundle..."
cd "$PROJECT_ROOT"
if [ -f "package.json" ]; then
    npm install
    npm run build
else
    echo "No package.json found, skipping React Native build"
fi

# Step 4: Build Android APK
echo ""
echo "🤖 Building Android APK..."
cd "$PROJECT_ROOT/android"

# Clean previous builds
./gradlew clean

# Build debug APK
echo "Building debug APK..."
./gradlew assembleDebug

# Build release APK (if keystore is available)
if [ -f "app/release.keystore" ]; then
    echo "Building release APK..."
    ./gradlew assembleRelease
else
    echo "No release keystore found, skipping release build"
fi

# Step 5: Verify build outputs
echo ""
echo "✅ Build verification..."

DEBUG_APK="$PROJECT_ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
RELEASE_APK="$PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk"

if [ -f "$DEBUG_APK" ]; then
    echo "✓ Debug APK: $(du -h "$DEBUG_APK" | cut -f1)"
else
    echo "✗ Debug APK not found"
    exit 1
fi

if [ -f "$RELEASE_APK" ]; then
    echo "✓ Release APK: $(du -h "$RELEASE_APK" | cut -f1)"
else
    echo "⚠ Release APK not built (no keystore)"
fi

# Step 6: Generate build report
echo ""
echo "📊 Generating build report..."

BUILD_REPORT="$PROJECT_ROOT/build_report.txt"

cat > "$BUILD_REPORT" << EOF
Rocket League Sideswipe Access - Build Report
Generated: $(date)

=== Build Configuration ===
Project Root: $PROJECT_ROOT
Build Type: $([ -f "$RELEASE_APK" ] && echo "Debug + Release" || echo "Debug Only")
Android SDK: $([ -d "$ANDROID_HOME" ] && echo "$ANDROID_HOME" || echo "Not found")

=== AI Models ===
Detection Model: $([ -f "$PROJECT_ROOT/ai-models/ball_detection_model.tflite" ] && du -h "$PROJECT_ROOT/ai-models/ball_detection_model.tflite" | cut -f1 || echo "Not found")
Trajectory Model: $([ -f "$PROJECT_ROOT/ai-models/trajectory_prediction_model.tflite" ] && du -h "$PROJECT_ROOT/ai-models/trajectory_prediction_model.tflite" | cut -f1 || echo "Not found")
Model Metadata: $([ -f "$PROJECT_ROOT/ai-models/model_metadata.json" ] && echo "Present" || echo "Missing")

=== Native Libraries ===
TensorFlow Lite ARM64: $([ -f "$PROJECT_ROOT/native/tensorflow-lite/lib/arm64-v8a/libtensorflowlite.so" ] && du -h "$PROJECT_ROOT/native/tensorflow-lite/lib/arm64-v8a/libtensorflowlite.so" | cut -f1 || echo "Not found")
TensorFlow Lite ARM32: $([ -f "$PROJECT_ROOT/native/tensorflow-lite/lib/armeabi-v7a/libtensorflowlite.so" ] && du -h "$PROJECT_ROOT/native/tensorflow-lite/lib/armeabi-v7a/libtensorflowlite.so" | cut -f1 || echo "Not found")
OpenCV ARM64: $([ -f "$PROJECT_ROOT/native/opencv/lib/arm64-v8a/libopencv_core.so" ] && du -h "$PROJECT_ROOT/native/opencv/lib/arm64-v8a/libopencv_core.so" | cut -f1 || echo "Not found")
OpenCV ARM32: $([ -f "$PROJECT_ROOT/native/opencv/lib/armeabi-v7a/libopencv_core.so" ] && du -h "$PROJECT_ROOT/native/opencv/lib/armeabi-v7a/libopencv_core.so" | cut -f1 || echo "Not found")

=== Build Outputs ===
Debug APK: $([ -f "$DEBUG_APK" ] && du -h "$DEBUG_APK" | cut -f1 || echo "Not found")
Release APK: $([ -f "$RELEASE_APK" ] && du -h "$RELEASE_APK" | cut -f1 || echo "Not built")

=== Installation Instructions ===
1. Enable "Unknown Sources" in Android settings
2. Install APK: adb install "$DEBUG_APK"
3. Grant required permissions:
   - Screen capture permission
   - Accessibility service permission
   - Overlay permission
4. Configure settings and test functionality

=== Next Steps ===
- Test on target devices
- Verify AI model performance
- Check accessibility features
- Validate input simulation
- Performance benchmarking
EOF

echo "Build report saved to: $BUILD_REPORT"

# Step 7: Installation helper
echo ""
echo "📱 Installation helper..."

cat > "$PROJECT_ROOT/install.sh" << 'EOF'
#!/bin/bash

# Installation helper script

APK_PATH="android/app/build/outputs/apk/debug/app-debug.apk"

if [ ! -f "$APK_PATH" ]; then
    echo "❌ APK not found. Please run build_release.sh first."
    exit 1
fi

echo "📱 Installing Rocket League Sideswipe Access..."

# Check if device is connected
if ! adb devices | grep -q "device$"; then
    echo "❌ No Android device connected. Please connect device and enable USB debugging."
    exit 1
fi

# Install APK
echo "Installing APK..."
adb install -r "$APK_PATH"

if [ $? -eq 0 ]; then
    echo "✅ Installation successful!"
    echo ""
    echo "Next steps:"
    echo "1. Open the app on your device"
    echo "2. Grant screen capture permission"
    echo "3. Enable accessibility service"
    echo "4. Configure settings"
    echo "5. Test AI functionality"
else
    echo "❌ Installation failed"
    exit 1
fi
EOF

chmod +x "$PROJECT_ROOT/install.sh"

echo ""
echo "🎉 Build complete!"
echo ""
echo "📋 Summary:"
echo "- AI models: 80KB total"
echo "- Native libraries: ~10MB total"
echo "- Debug APK: $([ -f "$DEBUG_APK" ] && du -h "$DEBUG_APK" | cut -f1 || echo "Not found")"
echo "- Build report: build_report.txt"
echo "- Installation script: install.sh"
echo ""
echo "🚀 To install on device:"
echo "  ./install.sh"
echo ""
echo "📖 For more information, see README.md"