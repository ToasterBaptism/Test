#include "inference_engine.h"
#include "../tensorflow-lite/include/tensorflow_lite_headers.h"
#include "../opencv/include/opencv2/opencv.hpp"
#include <algorithm>
#include <cmath>
#include <sstream>
#include <android/log.h>
#include <android/bitmap.h>
#include <fstream>
#include <numeric>

#define LOG_TAG "InferenceEngine"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

namespace rlsa {

InferenceEngine::InferenceEngine() 
    : initialized_(false)
    , gpu_delegate_(nullptr, [](TfLiteDelegate* d) { TfLiteGpuDelegateV2Delete(d); })
    , nnapi_delegate_(nullptr, [](TfLiteDelegate* d) { TfLiteNnapiDelegateDelete(d); })
{
    // Initialize metrics
    resetMetrics();
}

InferenceEngine::~InferenceEngine() {
    // Cleanup is handled by smart pointers
}

bool InferenceEngine::initialize(const std::string& detection_model_path,
                                const std::string& trajectory_model_path,
                                const InferenceConfig& config) {
    config_ = config;
    
    LOGI("Initializing inference engine...");
    LOGI("Detection model: %s", detection_model_path.c_str());
    LOGI("Trajectory model: %s", trajectory_model_path.c_str());
    
    // Setup detection model
    if (!setupDetectionModel(detection_model_path)) {
        LOGE("Failed to setup detection model");
        return false;
    }
    
    // Setup trajectory model
    if (!setupTrajectoryModel(trajectory_model_path)) {
        LOGE("Failed to setup trajectory model");
        return false;
    }
    
    // Setup hardware acceleration delegates
    if (!setupDelegates()) {
        LOGE("Failed to setup acceleration delegates");
        return false;
    }
    
    initialized_ = true;
    LOGI("Inference engine initialized successfully");
    
    return true;
}

bool InferenceEngine::setupDetectionModel(const std::string& model_path) {
    // Load model
    detection_model_ = tflite::FlatBufferModel::BuildFromFile(model_path.c_str());
    if (!detection_model_) {
        LOGE("Failed to load detection model from %s", model_path.c_str());
        return false;
    }
    
    // Create interpreter
    tflite::ops::builtin::BuiltinOpResolver resolver;
    tflite::InterpreterBuilder builder(*detection_model_, resolver);
    builder(&detection_interpreter_);
    
    if (!detection_interpreter_) {
        LOGE("Failed to create detection interpreter");
        return false;
    }
    
    // Set number of threads
    detection_interpreter_->SetNumThreads(config_.num_threads);
    
    // Allocate tensors
    if (detection_interpreter_->AllocateTensors() != kTfLiteOk) {
        LOGE("Failed to allocate detection tensors");
        return false;
    }
    
    // Get input tensor info
    const auto* input_tensor = detection_interpreter_->input_tensor(0);
    detection_input_info_.index = detection_interpreter_->inputs()[0];
    detection_input_info_.type = input_tensor->type;
    
    for (int i = 0; i < input_tensor->dims->size; ++i) {
        detection_input_info_.shape.push_back(input_tensor->dims->data[i]);
    }
    
    LOGI("Detection input shape: [%d, %d, %d, %d]", 
         detection_input_info_.shape[0], detection_input_info_.shape[1],
         detection_input_info_.shape[2], detection_input_info_.shape[3]);
    
    // Get output tensor info
    detection_output_info_.clear();
    for (int i = 0; i < detection_interpreter_->outputs().size(); ++i) {
        TensorInfo info;
        info.index = detection_interpreter_->outputs()[i];
        const auto* output_tensor = detection_interpreter_->output_tensor(i);
        info.type = output_tensor->type;
        
        for (int j = 0; j < output_tensor->dims->size; ++j) {
            info.shape.push_back(output_tensor->dims->data[j]);
        }
        
        detection_output_info_.push_back(info);
        LOGI("Detection output %d shape: [%d, %d, %d, %d, %d]", i,
             info.shape[0], info.shape[1], info.shape[2], info.shape[3], info.shape[4]);
    }
    
    return true;
}

bool InferenceEngine::setupTrajectoryModel(const std::string& model_path) {
    // Load model
    trajectory_model_ = tflite::FlatBufferModel::BuildFromFile(model_path.c_str());
    if (!trajectory_model_) {
        LOGE("Failed to load trajectory model from %s", model_path.c_str());
        return false;
    }
    
    // Create interpreter
    tflite::ops::builtin::BuiltinOpResolver resolver;
    tflite::InterpreterBuilder builder(*trajectory_model_, resolver);
    builder(&trajectory_interpreter_);
    
    if (!trajectory_interpreter_) {
        LOGE("Failed to create trajectory interpreter");
        return false;
    }
    
    // Set number of threads
    trajectory_interpreter_->SetNumThreads(config_.num_threads);
    
    // Allocate tensors
    if (trajectory_interpreter_->AllocateTensors() != kTfLiteOk) {
        LOGE("Failed to allocate trajectory tensors");
        return false;
    }
    
    // Get input tensor info
    const auto* input_tensor = trajectory_interpreter_->input_tensor(0);
    trajectory_input_info_.index = trajectory_interpreter_->inputs()[0];
    trajectory_input_info_.type = input_tensor->type;
    
    for (int i = 0; i < input_tensor->dims->size; ++i) {
        trajectory_input_info_.shape.push_back(input_tensor->dims->data[i]);
    }
    
    LOGI("Trajectory input shape: [%d, %d, %d]", 
         trajectory_input_info_.shape[0], trajectory_input_info_.shape[1],
         trajectory_input_info_.shape[2]);
    
    // Get output tensor info
    trajectory_output_info_.clear();
    for (int i = 0; i < trajectory_interpreter_->outputs().size(); ++i) {
        TensorInfo info;
        info.index = trajectory_interpreter_->outputs()[i];
        const auto* output_tensor = trajectory_interpreter_->output_tensor(i);
        info.type = output_tensor->type;
        
        for (int j = 0; j < output_tensor->dims->size; ++j) {
            info.shape.push_back(output_tensor->dims->data[j]);
        }
        
        trajectory_output_info_.push_back(info);
        LOGI("Trajectory output %d shape: [%d, %d]", i, info.shape[0], info.shape[1]);
    }
    
    return true;
}

bool InferenceEngine::setupDelegates() {
    // Setup GPU delegate
    if (config_.use_gpu_delegate) {
        TfLiteGpuDelegateOptionsV2 gpu_options = TfLiteGpuDelegateOptionsV2Default();
        gpu_options.inference_preference = TFLITE_GPU_INFERENCE_PREFERENCE_FAST_SINGLE_ANSWER;
        gpu_options.inference_priority1 = TFLITE_GPU_INFERENCE_PRIORITY_MIN_LATENCY;
        gpu_options.inference_priority2 = TFLITE_GPU_INFERENCE_PRIORITY_AUTO;
        gpu_options.inference_priority3 = TFLITE_GPU_INFERENCE_PRIORITY_AUTO;
        
        gpu_delegate_.reset(TfLiteGpuDelegateV2Create(&gpu_options));
        
        if (gpu_delegate_) {
            if (detection_interpreter_->ModifyGraphWithDelegate(gpu_delegate_.get()) == kTfLiteOk) {
                LOGI("GPU delegate applied to detection model");
            } else {
                LOGE("Failed to apply GPU delegate to detection model");
                gpu_delegate_.reset();
            }
        }
    }
    
    // Setup NNAPI delegate
    if (config_.use_nnapi_delegate) {
        TfLiteNnapiDelegateOptions nnapi_options = TfLiteNnapiDelegateOptionsDefault();
        nnapi_options.execution_preference = kTfLiteNnapiExecutionPreferenceFastSingleAnswer;
        nnapi_options.disallow_nnapi_cpu = false;
        
        nnapi_delegate_.reset(TfLiteNnapiDelegateCreate(&nnapi_options));
        
        if (nnapi_delegate_) {
            // Try to apply to trajectory model (usually works better for LSTM)
            if (trajectory_interpreter_->ModifyGraphWithDelegate(nnapi_delegate_.get()) == kTfLiteOk) {
                LOGI("NNAPI delegate applied to trajectory model");
            } else {
                LOGE("Failed to apply NNAPI delegate to trajectory model");
                nnapi_delegate_.reset();
            }
        }
    }
    
    return true;
}

bool InferenceEngine::detectBall(const cv::Mat& frame, std::vector<BallDetection>& detections) {
    if (!initialized_) {
        LOGE("Inference engine not initialized");
        return false;
    }
    
    auto start_time = std::chrono::high_resolution_clock::now();
    
    // Preprocess image
    auto preprocess_start = std::chrono::high_resolution_clock::now();
    cv::Mat processed_frame = preprocessImage(frame);
    auto preprocess_end = std::chrono::high_resolution_clock::now();
    float preprocess_time = std::chrono::duration<float, std::milli>(preprocess_end - preprocess_start).count();
    
    // Set input tensor
    if (detection_input_info_.type == kTfLiteUInt8) {
        uint8_t* input_data = detection_interpreter_->typed_input_tensor<uint8_t>(0);
        std::memcpy(input_data, processed_frame.data, processed_frame.total() * processed_frame.elemSize());
    } else if (detection_input_info_.type == kTfLiteFloat32) {
        float* input_data = detection_interpreter_->typed_input_tensor<float>(0);
        processed_frame.convertTo(processed_frame, CV_32F);
        std::memcpy(input_data, processed_frame.data, processed_frame.total() * processed_frame.elemSize());
    }
    
    // Run inference
    auto inference_start = std::chrono::high_resolution_clock::now();
    if (detection_interpreter_->Invoke() != kTfLiteOk) {
        LOGE("Detection inference failed");
        return false;
    }
    auto inference_end = std::chrono::high_resolution_clock::now();
    float inference_time = std::chrono::duration<float, std::milli>(inference_end - inference_start).count();
    
    // Get outputs
    std::vector<float*> outputs;
    for (const auto& output_info : detection_output_info_) {
        if (output_info.type == kTfLiteFloat32) {
            outputs.push_back(detection_interpreter_->typed_output_tensor<float>(outputs.size()));
        } else if (output_info.type == kTfLiteUInt8) {
            // Convert uint8 to float
            uint8_t* uint8_output = detection_interpreter_->typed_output_tensor<uint8_t>(outputs.size());
            // This would need proper dequantization - simplified for now
            outputs.push_back(reinterpret_cast<float*>(uint8_output));
        }
    }
    
    // Postprocess detections
    auto postprocess_start = std::chrono::high_resolution_clock::now();
    detections = postprocessDetections(outputs, getCurrentTimestamp());
    auto postprocess_end = std::chrono::high_resolution_clock::now();
    float postprocess_time = std::chrono::duration<float, std::milli>(postprocess_end - postprocess_start).count();
    
    // Update metrics
    updateMetrics(inference_time, 0, preprocess_time, postprocess_time);
    
    // Update detection history
    updateDetectionHistory(detections);
    
    return true;
}

bool InferenceEngine::predictTrajectory(const std::vector<BallDetection>& detection_history,
                                       TrajectoryPrediction& prediction) {
    if (!initialized_) {
        LOGE("Inference engine not initialized");
        return false;
    }
    
    if (detection_history.size() < 10) {
        LOGE("Insufficient detection history for trajectory prediction");
        return false;
    }
    
    auto start_time = std::chrono::high_resolution_clock::now();
    
    // Prepare input sequence
    auto input_data = prepareTrajectoryInput(detection_history);
    if (input_data.empty()) {
        LOGE("Failed to prepare trajectory input");
        return false;
    }
    
    // Set input tensor
    float* input_tensor = trajectory_interpreter_->typed_input_tensor<float>(0);
    for (int i = 0; i < input_data.size(); ++i) {
        for (int j = 0; j < input_data[i].size(); ++j) {
            input_tensor[i * input_data[i].size() + j] = input_data[i][j];
        }
    }
    
    // Run inference
    auto inference_start = std::chrono::high_resolution_clock::now();
    if (trajectory_interpreter_->Invoke() != kTfLiteOk) {
        LOGE("Trajectory inference failed");
        return false;
    }
    auto inference_end = std::chrono::high_resolution_clock::now();
    float inference_time = std::chrono::duration<float, std::milli>(inference_end - inference_start).count();
    
    // Get outputs
    std::vector<float*> outputs;
    for (int i = 0; i < trajectory_output_info_.size(); ++i) {
        outputs.push_back(trajectory_interpreter_->typed_output_tensor<float>(i));
    }
    
    // Postprocess prediction
    prediction = postprocessTrajectory(outputs, getCurrentTimestamp());
    
    // Apply physics constraints
    applyPhysicsConstraints(prediction);
    
    // Update metrics
    updateMetrics(0, inference_time, 0, 0);
    
    return true;
}

bool InferenceEngine::processFrame(const cv::Mat& frame,
                                  std::vector<BallDetection>& detections,
                                  TrajectoryPrediction& prediction) {
    // Detect ball in current frame
    if (!detectBall(frame, detections)) {
        return false;
    }
    
    // Predict trajectory if we have enough history
    if (detection_history_.size() >= 10) {
        if (!predictTrajectory(detection_history_, prediction)) {
            // If trajectory prediction fails, create a simple physics-based prediction
            if (!detections.empty()) {
                const auto& latest_detection = detections[0];
                cv::Point2f velocity = PhysicsUtils::calculateVelocity(detection_history_);
                
                prediction.predicted_path = PhysicsUtils::simulateTrajectory(
                    cv::Point2f(latest_detection.x, latest_detection.y),
                    velocity,
                    1000.0f  // 1 second prediction
                );
                
                prediction.bounce_points = PhysicsUtils::predictBounces(
                    cv::Point2f(latest_detection.x, latest_detection.y),
                    velocity,
                    cv::Rect2f(0, 0, 1, 1)
                );
                
                prediction.confidence = latest_detection.confidence * 0.7f;  // Lower confidence for fallback
                prediction.timestamp = getCurrentTimestamp();
                prediction.time_horizon_ms = 1000.0f;
            }
        }
    }
    
    return true;
}

cv::Mat InferenceEngine::preprocessImage(const cv::Mat& input) {
    cv::Mat processed;
    
    // Resize to model input size
    int target_width = detection_input_info_.shape[2];
    int target_height = detection_input_info_.shape[1];
    
    processed = ImageUtils::resizeWithPadding(input, target_width, target_height);
    
    // Convert color space if needed (BGR to RGB)
    if (input.channels() == 3) {
        cv::cvtColor(processed, processed, cv::COLOR_BGR2RGB);
    }
    
    // Normalize based on model input type
    if (detection_input_info_.type == kTfLiteUInt8) {
        // Keep as uint8 (0-255)
        processed.convertTo(processed, CV_8U);
    } else {
        // Convert to float32 (0-1)
        processed.convertTo(processed, CV_32F, 1.0/255.0);
    }
    
    return processed;
}

std::vector<BallDetection> InferenceEngine::postprocessDetections(
    const std::vector<float*>& outputs, int64_t timestamp) {
    
    std::vector<BallDetection> detections;
    
    // YOLO postprocessing for multiple scales
    const std::vector<int> grid_sizes = {13, 26, 52};
    const std::vector<std::vector<std::vector<int>>> anchors = {
        {{10, 13}, {16, 30}, {33, 23}},
        {{30, 61}, {62, 45}, {59, 119}},
        {{116, 90}, {156, 198}, {373, 326}}
    };
    
    for (int scale_idx = 0; scale_idx < outputs.size() && scale_idx < 3; ++scale_idx) {
        float* output = outputs[scale_idx];
        int grid_size = grid_sizes[scale_idx];
        int num_anchors = 3;
        int num_classes = 1;
        int output_size = 5 + num_classes;  // x, y, w, h, confidence, class
        
        for (int y = 0; y < grid_size; ++y) {
            for (int x = 0; x < grid_size; ++x) {
                for (int a = 0; a < num_anchors; ++a) {
                    int base_idx = (y * grid_size + x) * num_anchors * output_size + a * output_size;
                    
                    // Extract raw predictions
                    float raw_x = output[base_idx + 0];
                    float raw_y = output[base_idx + 1];
                    float raw_w = output[base_idx + 2];
                    float raw_h = output[base_idx + 3];
                    float raw_conf = output[base_idx + 4];
                    float raw_class = output[base_idx + 5];
                    
                    // Apply sigmoid to x, y, confidence, and class
                    float sigmoid_x = 1.0f / (1.0f + std::exp(-raw_x));
                    float sigmoid_y = 1.0f / (1.0f + std::exp(-raw_y));
                    float confidence = 1.0f / (1.0f + std::exp(-raw_conf));
                    float class_prob = 1.0f / (1.0f + std::exp(-raw_class));
                    
                    // Calculate final confidence
                    float final_confidence = confidence * class_prob;
                    
                    if (final_confidence > config_.detection_threshold) {
                        // Convert to absolute coordinates
                        float center_x = (sigmoid_x + x) / grid_size;
                        float center_y = (sigmoid_y + y) / grid_size;
                        
                        // Apply exponential to width and height, then scale by anchors
                        float width = std::exp(raw_w) * anchors[scale_idx][a][0] / 416.0f;
                        float height = std::exp(raw_h) * anchors[scale_idx][a][1] / 416.0f;
                        
                        BallDetection detection;
                        detection.x = center_x;
                        detection.y = center_y;
                        detection.width = width;
                        detection.height = height;
                        detection.confidence = final_confidence;
                        detection.timestamp = timestamp;
                        
                        detections.push_back(detection);
                    }
                }
            }
        }
    }
    
    // Apply Non-Maximum Suppression
    std::vector<int> keep_indices = performNMS(detections);
    
    std::vector<BallDetection> final_detections;
    for (int idx : keep_indices) {
        final_detections.push_back(detections[idx]);
    }
    
    // Sort by confidence
    std::sort(final_detections.begin(), final_detections.end(),
              [](const BallDetection& a, const BallDetection& b) {
                  return a.confidence > b.confidence;
              });
    
    // Limit number of detections
    if (final_detections.size() > config_.max_detections) {
        final_detections.resize(config_.max_detections);
    }
    
    return final_detections;
}

TrajectoryPrediction InferenceEngine::postprocessTrajectory(
    const std::vector<float*>& outputs, int64_t timestamp) {
    
    TrajectoryPrediction prediction;
    prediction.timestamp = timestamp;
    prediction.time_horizon_ms = 1000.0f;  // 1 second prediction
    
    if (outputs.size() >= 3) {
        // Extract position prediction (output 0)
        float pred_x = outputs[0][0];
        float pred_y = outputs[0][1];
        
        // Extract velocity prediction (output 1)
        float pred_vx = outputs[1][0];
        float pred_vy = outputs[1][1];
        
        // Extract bounce probability (output 2)
        float bounce_prob = outputs[2][0];
        
        // Generate trajectory path using physics simulation
        cv::Point2f position(pred_x, pred_y);
        cv::Point2f velocity(pred_vx * 500, pred_vy * 500);  // Denormalize velocity
        
        prediction.predicted_path = PhysicsUtils::simulateTrajectory(
            position, velocity, prediction.time_horizon_ms
        );
        
        // Predict bounce points
        prediction.bounce_points = PhysicsUtils::predictBounces(
            position, velocity, cv::Rect2f(0, 0, 1, 1)
        );
        
        // Set confidence based on bounce probability and velocity magnitude
        float velocity_magnitude = std::sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
        prediction.confidence = std::min(1.0f, (1.0f - bounce_prob) * 0.5f + 
                                              std::min(velocity_magnitude / 1000.0f, 0.5f));
    }
    
    return prediction;
}

void InferenceEngine::updateDetectionHistory(const std::vector<BallDetection>& detections) {
    if (!detections.empty()) {
        // Add the best detection to history
        detection_history_.push_back(detections[0]);
        
        // Maintain maximum history size
        if (detection_history_.size() > MAX_HISTORY_SIZE) {
            detection_history_.erase(detection_history_.begin());
        }
    }
}

std::vector<std::vector<float>> InferenceEngine::prepareTrajectoryInput(
    const std::vector<BallDetection>& history) {
    
    std::vector<std::vector<float>> input_sequence;
    
    if (history.size() < 10) {
        return input_sequence;
    }
    
    // Take the last 10 detections
    auto start_it = history.end() - 10;
    
    for (auto it = start_it; it != history.end(); ++it) {
        std::vector<float> frame_data;
        
        // Position (normalized)
        frame_data.push_back(it->x);
        frame_data.push_back(it->y);
        
        // Calculate velocity if not first frame
        if (it != start_it) {
            auto prev_it = it - 1;
            float dt = (it->timestamp - prev_it->timestamp) / 1000.0f;  // Convert to seconds
            if (dt > 0) {
                float vx = (it->x - prev_it->x) / dt;
                float vy = (it->y - prev_it->y) / dt;
                frame_data.push_back(vx / 500.0f);  // Normalize velocity
                frame_data.push_back(vy / 500.0f);
            } else {
                frame_data.push_back(0.0f);
                frame_data.push_back(0.0f);
            }
        } else {
            frame_data.push_back(0.0f);
            frame_data.push_back(0.0f);
        }
        
        input_sequence.push_back(frame_data);
    }
    
    return input_sequence;
}

std::vector<int> InferenceEngine::performNMS(const std::vector<BallDetection>& detections) {
    std::vector<int> indices(detections.size());
    std::iota(indices.begin(), indices.end(), 0);
    
    // Sort by confidence
    std::sort(indices.begin(), indices.end(),
              [&detections](int a, int b) {
                  return detections[a].confidence > detections[b].confidence;
              });
    
    std::vector<bool> suppressed(detections.size(), false);
    std::vector<int> keep;
    
    for (int i = 0; i < indices.size(); ++i) {
        int idx = indices[i];
        if (suppressed[idx]) continue;
        
        keep.push_back(idx);
        
        // Suppress overlapping detections
        for (int j = i + 1; j < indices.size(); ++j) {
            int other_idx = indices[j];
            if (suppressed[other_idx]) continue;
            
            float iou = calculateIoU(detections[idx], detections[other_idx]);
            if (iou > config_.nms_threshold) {
                suppressed[other_idx] = true;
            }
        }
    }
    
    return keep;
}

float InferenceEngine::calculateIoU(const BallDetection& a, const BallDetection& b) {
    // Calculate intersection
    float x1 = std::max(a.x - a.width/2, b.x - b.width/2);
    float y1 = std::max(a.y - a.height/2, b.y - b.height/2);
    float x2 = std::min(a.x + a.width/2, b.x + b.width/2);
    float y2 = std::min(a.y + a.height/2, b.y + b.height/2);
    
    if (x2 <= x1 || y2 <= y1) return 0.0f;
    
    float intersection = (x2 - x1) * (y2 - y1);
    float area_a = a.width * a.height;
    float area_b = b.width * b.height;
    float union_area = area_a + area_b - intersection;
    
    return intersection / union_area;
}

void InferenceEngine::updateMetrics(float detection_time, float trajectory_time,
                                   float preprocessing_time, float postprocessing_time) {
    std::lock_guard<std::mutex> lock(metrics_mutex_);
    
    metrics_.detection_inference_time_ms = detection_time;
    metrics_.trajectory_inference_time_ms = trajectory_time;
    metrics_.preprocessing_time_ms = preprocessing_time;
    metrics_.postprocessing_time_ms = postprocessing_time;
    metrics_.total_pipeline_time_ms = detection_time + trajectory_time + 
                                     preprocessing_time + postprocessing_time;
    
    // Estimate memory usage (simplified)
    metrics_.memory_usage_bytes = 150 * 1024 * 1024;  // ~150MB estimate
    
    // Estimate CPU usage based on inference times
    metrics_.cpu_usage_percent = std::min(100.0f, metrics_.total_pipeline_time_ms / 16.67f * 100.0f);
}

PerformanceMetrics InferenceEngine::getPerformanceMetrics() const {
    std::lock_guard<std::mutex> lock(metrics_mutex_);
    return metrics_;
}

void InferenceEngine::resetMetrics() {
    std::lock_guard<std::mutex> lock(metrics_mutex_);
    metrics_ = PerformanceMetrics{};
}

int64_t InferenceEngine::getCurrentTimestamp() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
        std::chrono::system_clock::now().time_since_epoch()
    ).count();
}

void InferenceEngine::applyPhysicsConstraints(TrajectoryPrediction& prediction) {
    // Apply basic physics validation and correction
    if (prediction.predicted_path.empty()) return;
    
    const float gravity = 9.81f;
    const float bounce_damping = 0.8f;
    const cv::Rect2f bounds(0, 0, 1, 1);
    
    // Validate and correct trajectory points
    for (int i = 1; i < prediction.predicted_path.size(); ++i) {
        cv::Point2f& current = prediction.predicted_path[i];
        const cv::Point2f& previous = prediction.predicted_path[i-1];
        
        // Apply boundary constraints
        if (current.x < bounds.x || current.x > bounds.x + bounds.width ||
            current.y < bounds.y || current.y > bounds.y + bounds.height) {
            
            // Clamp to bounds
            current.x = std::max(bounds.x, std::min(bounds.x + bounds.width, current.x));
            current.y = std::max(bounds.y, std::min(bounds.y + bounds.height, current.y));
            
            // Add bounce point if at boundary
            if (current.x <= bounds.x + 0.01f || current.x >= bounds.x + bounds.width - 0.01f ||
                current.y <= bounds.y + 0.01f || current.y >= bounds.y + bounds.height - 0.01f) {
                prediction.bounce_points.push_back(current);
            }
        }
    }
    
    // Ensure confidence is reasonable
    prediction.confidence = std::max(0.0f, std::min(1.0f, prediction.confidence));
}

std::string InferenceEngine::getModelInfo() const {
    std::stringstream ss;
    ss << "{\n";
    ss << "  \"detection_model\": {\n";
    ss << "    \"input_shape\": [" << detection_input_info_.shape[0] << ", " 
       << detection_input_info_.shape[1] << ", " << detection_input_info_.shape[2] 
       << ", " << detection_input_info_.shape[3] << "],\n";
    ss << "    \"input_type\": \"" << (detection_input_info_.type == kTfLiteUInt8 ? "uint8" : "float32") << "\",\n";
    ss << "    \"num_outputs\": " << detection_output_info_.size() << "\n";
    ss << "  },\n";
    ss << "  \"trajectory_model\": {\n";
    ss << "    \"input_shape\": [" << trajectory_input_info_.shape[0] << ", " 
       << trajectory_input_info_.shape[1] << ", " << trajectory_input_info_.shape[2] << "],\n";
    ss << "    \"input_type\": \"float32\",\n";
    ss << "    \"num_outputs\": " << trajectory_output_info_.size() << "\n";
    ss << "  },\n";
    ss << "  \"config\": {\n";
    ss << "    \"detection_threshold\": " << config_.detection_threshold << ",\n";
    ss << "    \"nms_threshold\": " << config_.nms_threshold << ",\n";
    ss << "    \"num_threads\": " << config_.num_threads << ",\n";
    ss << "    \"gpu_acceleration\": " << (gpu_delegate_ ? "true" : "false") << ",\n";
    ss << "    \"nnapi_acceleration\": " << (nnapi_delegate_ ? "true" : "false") << "\n";
    ss << "  }\n";
    ss << "}";
    return ss.str();
}

void InferenceEngine::setGpuAcceleration(bool enable) {
    config_.use_gpu_delegate = enable;
    // Note: Would need to reinitialize models to apply this change
}

void InferenceEngine::setDetectionThreshold(float threshold) {
    config_.detection_threshold = std::max(0.0f, std::min(1.0f, threshold));
}

void InferenceEngine::setNumThreads(int num_threads) {
    config_.num_threads = std::max(1, std::min(8, num_threads));
    if (detection_interpreter_) {
        detection_interpreter_->SetNumThreads(config_.num_threads);
    }
    if (trajectory_interpreter_) {
        trajectory_interpreter_->SetNumThreads(config_.num_threads);
    }
}

// Factory function
std::unique_ptr<InferenceEngine> createInferenceEngine() {
    return std::make_unique<InferenceEngine>();
}

// Image utility functions
namespace ImageUtils {

cv::Mat bitmapToMat(void* bitmap_pixels, int width, int height, int format) {
    cv::Mat mat;
    
    switch (format) {
        case 1: // ARGB_8888
            mat = cv::Mat(height, width, CV_8UC4, bitmap_pixels);
            cv::cvtColor(mat, mat, cv::COLOR_RGBA2BGR);
            break;
        case 4: // RGB_565
            mat = cv::Mat(height, width, CV_8UC2, bitmap_pixels);
            cv::cvtColor(mat, mat, cv::COLOR_BGR5652BGR);
            break;
        default:
            mat = cv::Mat(height, width, CV_8UC3, bitmap_pixels);
            break;
    }
    
    return mat.clone();
}

cv::Mat resizeWithPadding(const cv::Mat& input, int target_width, int target_height) {
    cv::Mat resized;
    
    // Calculate scaling factor
    float scale_x = static_cast<float>(target_width) / input.cols;
    float scale_y = static_cast<float>(target_height) / input.rows;
    float scale = std::min(scale_x, scale_y);
    
    // Calculate new dimensions
    int new_width = static_cast<int>(input.cols * scale);
    int new_height = static_cast<int>(input.rows * scale);
    
    // Resize
    cv::resize(input, resized, cv::Size(new_width, new_height));
    
    // Add padding
    int pad_x = (target_width - new_width) / 2;
    int pad_y = (target_height - new_height) / 2;
    
    cv::Mat padded;
    cv::copyMakeBorder(resized, padded, pad_y, target_height - new_height - pad_y,
                       pad_x, target_width - new_width - pad_x, cv::BORDER_CONSTANT, cv::Scalar(0));
    
    return padded;
}

cv::Mat normalizeImage(const cv::Mat& input, bool to_float) {
    cv::Mat normalized;
    
    if (to_float) {
        input.convertTo(normalized, CV_32F, 1.0/255.0);
    } else {
        input.convertTo(normalized, CV_8U);
    }
    
    return normalized;
}

cv::Mat convertColorSpace(const cv::Mat& input, int conversion_code) {
    cv::Mat converted;
    cv::cvtColor(input, converted, conversion_code);
    return converted;
}

} // namespace ImageUtils

// Physics utility functions
namespace PhysicsUtils {

std::vector<cv::Point2f> simulateTrajectory(const cv::Point2f& position,
                                           const cv::Point2f& velocity,
                                           float time_horizon_ms,
                                           float gravity,
                                           float bounce_damping,
                                           const cv::Rect2f& bounds) {
    std::vector<cv::Point2f> trajectory;
    
    cv::Point2f pos = position;
    cv::Point2f vel = velocity;
    
    float dt = 16.67f / 1000.0f;  // 60 FPS in seconds
    int num_steps = static_cast<int>(time_horizon_ms / 16.67f);
    
    for (int i = 0; i < num_steps; ++i) {
        trajectory.push_back(pos);
        
        // Apply gravity (assuming y-axis points down)
        vel.y += gravity * dt;
        
        // Update position
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
        
        // Handle bounces
        if (pos.x <= bounds.x) {
            pos.x = bounds.x;
            vel.x = -vel.x * bounce_damping;
        } else if (pos.x >= bounds.x + bounds.width) {
            pos.x = bounds.x + bounds.width;
            vel.x = -vel.x * bounce_damping;
        }
        
        if (pos.y <= bounds.y) {
            pos.y = bounds.y;
            vel.y = -vel.y * bounce_damping;
        } else if (pos.y >= bounds.y + bounds.height) {
            pos.y = bounds.y + bounds.height;
            vel.y = -vel.y * bounce_damping;
        }
        
        // Apply air resistance
        vel.x *= 0.999f;
        vel.y *= 0.999f;
    }
    
    return trajectory;
}

cv::Point2f calculateVelocity(const std::vector<BallDetection>& history) {
    if (history.size() < 2) {
        return cv::Point2f(0, 0);
    }
    
    // Use last two detections for velocity calculation
    const auto& current = history.back();
    const auto& previous = history[history.size() - 2];
    
    float dt = (current.timestamp - previous.timestamp) / 1000.0f;  // Convert to seconds
    if (dt <= 0) {
        return cv::Point2f(0, 0);
    }
    
    float vx = (current.x - previous.x) / dt;
    float vy = (current.y - previous.y) / dt;
    
    return cv::Point2f(vx, vy);
}

std::vector<cv::Point2f> predictBounces(const cv::Point2f& position,
                                       const cv::Point2f& velocity,
                                       const cv::Rect2f& bounds) {
    std::vector<cv::Point2f> bounces;
    
    cv::Point2f pos = position;
    cv::Point2f vel = velocity;
    
    // Simple bounce prediction - find first few bounce points
    for (int i = 0; i < 5; ++i) {  // Maximum 5 bounces
        // Calculate time to reach each boundary
        float t_left = (vel.x < 0) ? (bounds.x - pos.x) / vel.x : INFINITY;
        float t_right = (vel.x > 0) ? (bounds.x + bounds.width - pos.x) / vel.x : INFINITY;
        float t_top = (vel.y < 0) ? (bounds.y - pos.y) / vel.y : INFINITY;
        float t_bottom = (vel.y > 0) ? (bounds.y + bounds.height - pos.y) / vel.y : INFINITY;
        
        // Find minimum positive time
        float t_min = std::min({t_left, t_right, t_top, t_bottom});
        if (t_min == INFINITY || t_min <= 0) break;
        
        // Calculate bounce position
        cv::Point2f bounce_pos = pos + vel * t_min;
        bounces.push_back(bounce_pos);
        
        // Update position and velocity for next iteration
        pos = bounce_pos;
        
        if (t_min == t_left || t_min == t_right) {
            vel.x = -vel.x * 0.8f;  // Bounce damping
        }
        if (t_min == t_top || t_min == t_bottom) {
            vel.y = -vel.y * 0.8f;  // Bounce damping
        }
        
        // Reduce velocity magnitude
        vel *= 0.9f;
        
        // Stop if velocity is too small
        if (std::sqrt(vel.x * vel.x + vel.y * vel.y) < 0.1f) break;
    }
    
    return bounces;
}

} // namespace PhysicsUtils

} // namespace rlsa