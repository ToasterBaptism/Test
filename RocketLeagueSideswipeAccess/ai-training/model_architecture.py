#!/usr/bin/env python3
"""
Complete AI Model Architecture for Rocket League Sideswipe Ball Detection
This module implements a custom YOLO-based architecture optimized for mobile deployment
"""

import tensorflow as tf
import numpy as np
from typing import Tuple, List, Dict, Any
import os
import json
import cv2
from pathlib import Path

class MobileYOLOv5(tf.keras.Model):
    """
    Custom YOLO architecture optimized for mobile deployment
    Designed specifically for ball detection in Rocket League Sideswipe
    """
    
    def __init__(self, 
                 input_shape: Tuple[int, int, int] = (416, 416, 3),
                 num_classes: int = 1,  # Only ball class
                 anchors: List[List[float]] = None,
                 **kwargs):
        super(MobileYOLOv5, self).__init__(**kwargs)
        
        self.input_shape = input_shape
        self.num_classes = num_classes
        self.grid_sizes = [13, 26, 52]  # Three detection scales
        
        # Default anchors optimized for ball detection
        if anchors is None:
            self.anchors = [
                [[10, 13], [16, 30], [33, 23]],      # Small scale
                [[30, 61], [62, 45], [59, 119]],     # Medium scale  
                [[116, 90], [156, 198], [373, 326]]  # Large scale
            ]
        else:
            self.anchors = anchors
            
        self.num_anchors = len(self.anchors[0])
        
        # Build the network
        self._build_backbone()
        self._build_neck()
        self._build_head()
        
    def _build_backbone(self):
        """Build MobileNetV3-based backbone for feature extraction"""
        
        # Input layer
        self.input_layer = tf.keras.layers.Input(shape=self.input_shape)
        
        # Stem
        self.stem = tf.keras.Sequential([
            tf.keras.layers.Conv2D(32, 3, strides=2, padding='same', use_bias=False),
            tf.keras.layers.BatchNormalization(),
            tf.keras.layers.ReLU6(),
        ])
        
        # MobileNetV3 blocks
        self.backbone_blocks = []
        
        # Block configurations: [expansion, channels, kernel, stride, se, activation]
        configs = [
            [1, 16, 3, 1, False, 'relu'],
            [4, 24, 3, 2, False, 'relu'],
            [3, 24, 3, 1, False, 'relu'],
            [3, 40, 5, 2, True, 'relu'],
            [3, 40, 5, 1, True, 'relu'],
            [3, 40, 5, 1, True, 'relu'],
            [6, 80, 3, 2, False, 'hswish'],
            [2.5, 80, 3, 1, False, 'hswish'],
            [2.3, 80, 3, 1, False, 'hswish'],
            [2.3, 80, 3, 1, False, 'hswish'],
            [6, 112, 3, 1, True, 'hswish'],
            [6, 112, 3, 1, True, 'hswish'],
            [6, 160, 5, 2, True, 'hswish'],
            [6, 160, 5, 1, True, 'hswish'],
            [6, 160, 5, 1, True, 'hswish'],
        ]
        
        for i, (exp, channels, kernel, stride, se, act) in enumerate(configs):
            self.backbone_blocks.append(
                self._make_mobile_block(exp, channels, kernel, stride, se, act, f'block_{i}')
            )
    
    def _make_mobile_block(self, expansion: int, channels: int, kernel_size: int, 
                          stride: int, use_se: bool, activation: str, name: str):
        """Create a MobileNetV3 inverted residual block"""
        
        def block(x):
            input_channels = x.shape[-1]
            expanded_channels = input_channels * expansion
            
            # Expansion
            if expansion != 1:
                x = tf.keras.layers.Conv2D(expanded_channels, 1, padding='same', use_bias=False, name=f'{name}_expand')(x)
                x = tf.keras.layers.BatchNormalization(name=f'{name}_expand_bn')(x)
                x = self._get_activation(activation, f'{name}_expand_act')(x)
            
            # Depthwise
            x = tf.keras.layers.DepthwiseConv2D(kernel_size, strides=stride, padding='same', use_bias=False, name=f'{name}_dw')(x)
            x = tf.keras.layers.BatchNormalization(name=f'{name}_dw_bn')(x)
            x = self._get_activation(activation, f'{name}_dw_act')(x)
            
            # Squeeze and Excitation
            if use_se:
                x = self._squeeze_excitation(x, f'{name}_se')
            
            # Projection
            x = tf.keras.layers.Conv2D(channels, 1, padding='same', use_bias=False, name=f'{name}_project')(x)
            x = tf.keras.layers.BatchNormalization(name=f'{name}_project_bn')(x)
            
            return x
        
        return block
    
    def _get_activation(self, activation: str, name: str):
        """Get activation function by name"""
        if activation == 'relu':
            return tf.keras.layers.ReLU(name=name)
        elif activation == 'hswish':
            return lambda x: x * tf.nn.relu6(x + 3) / 6
        else:
            return tf.keras.layers.ReLU(name=name)
    
    def _squeeze_excitation(self, x, name: str):
        """Squeeze and Excitation block"""
        channels = x.shape[-1]
        se = tf.keras.layers.GlobalAveragePooling2D(name=f'{name}_gap')(x)
        se = tf.keras.layers.Reshape((1, 1, channels), name=f'{name}_reshape')(se)
        se = tf.keras.layers.Conv2D(channels // 4, 1, activation='relu', name=f'{name}_reduce')(se)
        se = tf.keras.layers.Conv2D(channels, 1, activation='sigmoid', name=f'{name}_expand')(se)
        return tf.keras.layers.Multiply(name=f'{name}_multiply')([x, se])
    
    def _build_neck(self):
        """Build Feature Pyramid Network (FPN) neck"""
        
        # PANet-style feature fusion
        self.neck_conv1 = tf.keras.layers.Conv2D(256, 1, padding='same', use_bias=False, name='neck_conv1')
        self.neck_bn1 = tf.keras.layers.BatchNormalization(name='neck_bn1')
        
        self.neck_conv2 = tf.keras.layers.Conv2D(256, 1, padding='same', use_bias=False, name='neck_conv2')
        self.neck_bn2 = tf.keras.layers.BatchNormalization(name='neck_bn2')
        
        self.neck_conv3 = tf.keras.layers.Conv2D(256, 1, padding='same', use_bias=False, name='neck_conv3')
        self.neck_bn3 = tf.keras.layers.BatchNormalization(name='neck_bn3')
        
        # Upsampling layers
        self.upsample1 = tf.keras.layers.UpSampling2D(2, name='upsample1')
        self.upsample2 = tf.keras.layers.UpSampling2D(2, name='upsample2')
        
        # Fusion convolutions
        self.fusion_conv1 = tf.keras.Sequential([
            tf.keras.layers.Conv2D(256, 3, padding='same', use_bias=False),
            tf.keras.layers.BatchNormalization(),
            tf.keras.layers.ReLU(),
        ], name='fusion_conv1')
        
        self.fusion_conv2 = tf.keras.Sequential([
            tf.keras.layers.Conv2D(256, 3, padding='same', use_bias=False),
            tf.keras.layers.BatchNormalization(),
            tf.keras.layers.ReLU(),
        ], name='fusion_conv2')
    
    def _build_head(self):
        """Build YOLO detection heads for three scales"""
        
        self.detection_heads = []
        
        for i in range(3):  # Three scales
            head = tf.keras.Sequential([
                tf.keras.layers.Conv2D(256, 3, padding='same', use_bias=False),
                tf.keras.layers.BatchNormalization(),
                tf.keras.layers.ReLU(),
                tf.keras.layers.Conv2D(256, 3, padding='same', use_bias=False),
                tf.keras.layers.BatchNormalization(),
                tf.keras.layers.ReLU(),
                tf.keras.layers.Conv2D(self.num_anchors * (5 + self.num_classes), 1, padding='same'),
            ], name=f'detection_head_{i}')
            
            self.detection_heads.append(head)
    
    def call(self, inputs, training=None):
        """Forward pass"""
        
        # Backbone feature extraction
        x = self.stem(inputs, training=training)
        
        features = []
        for i, block in enumerate(self.backbone_blocks):
            x = block(x)
            # Collect features at different scales
            if i in [4, 10, 14]:  # Feature extraction points
                features.append(x)
        
        # Neck - Feature Pyramid Network
        p5 = self.neck_conv1(features[2], training=training)
        p5 = self.neck_bn1(p5, training=training)
        p5 = tf.nn.relu(p5)
        
        p4 = self.neck_conv2(features[1], training=training)
        p4 = self.neck_bn2(p4, training=training)
        p4 = tf.nn.relu(p4)
        p4 = tf.keras.layers.Add()([p4, self.upsample1(p5)])
        p4 = self.fusion_conv1(p4, training=training)
        
        p3 = self.neck_conv3(features[0], training=training)
        p3 = self.neck_bn3(p3, training=training)
        p3 = tf.nn.relu(p3)
        p3 = tf.keras.layers.Add()([p3, self.upsample2(p4)])
        p3 = self.fusion_conv2(p3, training=training)
        
        # Detection heads
        outputs = []
        feature_maps = [p3, p4, p5]
        
        for i, (feature_map, head) in enumerate(zip(feature_maps, self.detection_heads)):
            output = head(feature_map, training=training)
            
            # Reshape output to [batch, grid_h, grid_w, num_anchors, 5 + num_classes]
            batch_size = tf.shape(output)[0]
            grid_h = tf.shape(output)[1]
            grid_w = tf.shape(output)[2]
            
            output = tf.reshape(output, [batch_size, grid_h, grid_w, self.num_anchors, 5 + self.num_classes])
            outputs.append(output)
        
        return outputs

class TrajectoryPredictor(tf.keras.Model):
    """
    Physics-informed neural network for trajectory prediction
    Uses LSTM to model temporal dynamics and physics constraints
    """
    
    def __init__(self, sequence_length: int = 10, **kwargs):
        super(TrajectoryPredictor, self).__init__(**kwargs)
        
        self.sequence_length = sequence_length
        
        # LSTM layers for temporal modeling
        self.lstm1 = tf.keras.layers.LSTM(128, return_sequences=True, name='lstm1')
        self.lstm2 = tf.keras.layers.LSTM(64, return_sequences=True, name='lstm2')
        self.lstm3 = tf.keras.layers.LSTM(32, name='lstm3')
        
        # Dense layers for trajectory prediction
        self.dense1 = tf.keras.layers.Dense(64, activation='relu', name='dense1')
        self.dense2 = tf.keras.layers.Dense(32, activation='relu', name='dense2')
        
        # Output layers
        self.position_output = tf.keras.layers.Dense(2, name='position_output')  # x, y position
        self.velocity_output = tf.keras.layers.Dense(2, name='velocity_output')  # vx, vy velocity
        self.bounce_output = tf.keras.layers.Dense(1, activation='sigmoid', name='bounce_output')  # bounce probability
        
        # Physics constraint layer
        self.physics_layer = PhysicsConstraintLayer(name='physics_constraint')
    
    def call(self, inputs, training=None):
        """
        Forward pass
        Input shape: [batch, sequence_length, 4] (x, y, vx, vy)
        """
        
        # LSTM processing
        x = self.lstm1(inputs, training=training)
        x = self.lstm2(x, training=training)
        x = self.lstm3(x, training=training)
        
        # Dense processing
        x = self.dense1(x, training=training)
        x = self.dense2(x, training=training)
        
        # Predictions
        position = self.position_output(x)
        velocity = self.velocity_output(x)
        bounce_prob = self.bounce_output(x)
        
        # Apply physics constraints
        position, velocity = self.physics_layer([position, velocity, inputs])
        
        return {
            'position': position,
            'velocity': velocity,
            'bounce_probability': bounce_prob
        }

class PhysicsConstraintLayer(tf.keras.layers.Layer):
    """
    Custom layer that applies physics constraints to trajectory predictions
    """
    
    def __init__(self, gravity: float = 9.81, bounce_damping: float = 0.8, **kwargs):
        super(PhysicsConstraintLayer, self).__init__(**kwargs)
        self.gravity = gravity
        self.bounce_damping = bounce_damping
    
    def call(self, inputs):
        position, velocity, history = inputs
        
        # Apply gravity constraint
        # Assuming y-axis points up, gravity acts downward
        gravity_effect = tf.constant([0.0, -self.gravity], dtype=tf.float32)
        velocity_constrained = velocity + gravity_effect * 0.016  # Assuming 60 FPS
        
        # Apply bounce damping if near boundaries
        # This is a simplified constraint - real implementation would be more complex
        velocity_constrained = tf.where(
            tf.abs(position) > 0.9,  # Near boundary
            velocity_constrained * self.bounce_damping,
            velocity_constrained
        )
        
        return position, velocity_constrained

def create_synthetic_dataset(num_samples: int = 10000) -> Tuple[np.ndarray, np.ndarray]:
    """
    Create synthetic training data for ball detection
    Generates realistic ball trajectories with physics simulation
    """
    
    images = []
    labels = []
    
    for i in range(num_samples):
        # Create blank image
        img = np.zeros((416, 416, 3), dtype=np.uint8)
        
        # Add background noise and field elements
        img = add_field_background(img)
        
        # Generate ball trajectory
        trajectory = generate_ball_trajectory()
        
        # Render ball at random point in trajectory
        frame_idx = np.random.randint(0, len(trajectory))
        ball_pos = trajectory[frame_idx]
        
        # Add ball to image
        img = add_ball_to_image(img, ball_pos)
        
        # Create label (YOLO format)
        label = create_yolo_label(ball_pos, img.shape)
        
        images.append(img)
        labels.append(label)
    
    return np.array(images), np.array(labels)

def add_field_background(img: np.ndarray) -> np.ndarray:
    """Add realistic field background to image"""
    
    # Add field color (green-ish)
    field_color = [34, 139, 34]  # Forest green
    img[:, :] = field_color
    
    # Add field lines
    cv2.line(img, (0, 208), (416, 208), (255, 255, 255), 2)  # Center line
    cv2.rectangle(img, (10, 150), (50, 266), (255, 255, 255), 2)  # Left goal
    cv2.rectangle(img, (366, 150), (406, 266), (255, 255, 255), 2)  # Right goal
    
    # Add some noise
    noise = np.random.randint(0, 30, img.shape, dtype=np.uint8)
    img = cv2.add(img, noise)
    
    return img

def generate_ball_trajectory(length: int = 60) -> List[Tuple[float, float]]:
    """Generate realistic ball trajectory with physics"""
    
    trajectory = []
    
    # Initial conditions
    x, y = np.random.uniform(50, 366), np.random.uniform(50, 366)
    vx, vy = np.random.uniform(-200, 200), np.random.uniform(-200, 200)
    
    dt = 1/60  # 60 FPS
    gravity = 500  # Pixels per second squared
    bounce_damping = 0.8
    
    for _ in range(length):
        # Update position
        x += vx * dt
        y += vy * dt
        
        # Apply gravity
        vy += gravity * dt
        
        # Bounce off boundaries
        if x <= 10 or x >= 406:
            vx *= -bounce_damping
            x = max(10, min(406, x))
        
        if y <= 10 or y >= 406:
            vy *= -bounce_damping
            y = max(10, min(406, y))
        
        trajectory.append((x, y))
    
    return trajectory

def add_ball_to_image(img: np.ndarray, pos: Tuple[float, float]) -> np.ndarray:
    """Add ball to image at specified position"""
    
    x, y = int(pos[0]), int(pos[1])
    radius = np.random.randint(8, 15)  # Variable ball size
    
    # Ball color (orange-ish)
    ball_color = (0, 165, 255)  # BGR format for OpenCV
    
    # Add ball with some glow effect
    cv2.circle(img, (x, y), radius + 2, (50, 50, 50), -1)  # Shadow
    cv2.circle(img, (x, y), radius, ball_color, -1)  # Main ball
    cv2.circle(img, (x - 3, y - 3), radius // 3, (100, 200, 255), -1)  # Highlight
    
    return img

def create_yolo_label(pos: Tuple[float, float], img_shape: Tuple[int, int, int]) -> np.ndarray:
    """Create YOLO format label for ball position"""
    
    x, y = pos
    h, w = img_shape[:2]
    
    # Normalize coordinates
    x_center = x / w
    y_center = y / h
    
    # Ball size (normalized)
    ball_width = 30 / w  # Approximate ball width
    ball_height = 30 / h  # Approximate ball height
    
    # YOLO format: [class, x_center, y_center, width, height]
    label = np.array([0, x_center, y_center, ball_width, ball_height], dtype=np.float32)
    
    return label

if __name__ == "__main__":
    print("AI Model Architecture module loaded successfully!")
    print("Available models:")
    print("- MobileYOLOv5: Ball detection model")
    print("- TrajectoryPredictor: Physics-informed trajectory prediction")
    print("Use train_models.py to train and generate TFLite models.")