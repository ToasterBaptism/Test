#!/bin/bash

# Deploy AI models to Android assets

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODELS_DIR="$PROJECT_ROOT/ai-models"
ASSETS_DIR="$PROJECT_ROOT/android/app/src/main/assets"

echo "Deploying AI models to Android assets..."

# Create assets directory
mkdir -p "$ASSETS_DIR/models"

# Copy models
cp "$MODELS_DIR/ball_detection_model.tflite" "$ASSETS_DIR/models/"
cp "$MODELS_DIR/trajectory_prediction_model.tflite" "$ASSETS_DIR/models/"
cp "$MODELS_DIR/model_metadata.json" "$ASSETS_DIR/models/"

echo "Models deployed successfully!"
echo "Assets directory: $ASSETS_DIR/models"
ls -la "$ASSETS_DIR/models"