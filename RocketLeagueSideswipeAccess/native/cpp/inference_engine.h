#ifndef INFERENCE_ENGINE_H
#define INFERENCE_ENGINE_H

#include <vector>
#include <memory>
#include <string>
#include <chrono>
#include <mutex>
#include <tensorflow/lite/interpreter.h>
#include <tensorflow/lite/model.h>
#include <tensorflow/lite/kernels/register.h>
#include <tensorflow/lite/delegates/gpu/delegate.h>
#include <tensorflow/lite/delegates/nnapi/nnapi_delegate.h>
#include <opencv2/opencv.hpp>

namespace rlsa {

/**
 * Structure representing a detected ball
 */
struct BallDetection {
    float x, y;           // Center coordinates (normalized 0-1)
    float width, height;  // Bounding box dimensions (normalized 0-1)
    float confidence;     // Detection confidence (0-1)
    int64_t timestamp;    // Timestamp in milliseconds
};

/**
 * Structure representing trajectory prediction
 */
struct TrajectoryPrediction {
    std::vector<cv::Point2f> predicted_path;  // Predicted trajectory points
    std::vector<cv::Point2f> bounce_points;   // Predicted bounce locations
    float confidence;                         // Prediction confidence
    int64_t timestamp;                       // Timestamp in milliseconds
    float time_horizon_ms;                   // How far into future (milliseconds)
};

/**
 * Structure for performance metrics
 */
struct PerformanceMetrics {
    float detection_inference_time_ms;
    float trajectory_inference_time_ms;
    float preprocessing_time_ms;
    float postprocessing_time_ms;
    float total_pipeline_time_ms;
    size_t memory_usage_bytes;
    float cpu_usage_percent;
};

/**
 * Configuration for inference engine
 */
struct InferenceConfig {
    bool use_gpu_delegate = true;
    bool use_nnapi_delegate = true;
    bool use_xnnpack_delegate = true;
    int num_threads = 4;
    float detection_threshold = 0.5f;
    float nms_threshold = 0.4f;
    bool enable_quantization = true;
    int max_detections = 10;
};

/**
 * High-performance inference engine for ball detection and trajectory prediction
 */
class InferenceEngine {
public:
    /**
     * Constructor
     */
    InferenceEngine();
    
    /**
     * Destructor
     */
    ~InferenceEngine();
    
    /**
     * Initialize the inference engine with model files
     * @param detection_model_path Path to ball detection TFLite model
     * @param trajectory_model_path Path to trajectory prediction TFLite model
     * @param config Configuration parameters
     * @return true if initialization successful
     */
    bool initialize(const std::string& detection_model_path,
                   const std::string& trajectory_model_path,
                   const InferenceConfig& config = InferenceConfig{});
    
    /**
     * Process a single frame for ball detection
     * @param frame Input image frame (BGR format)
     * @param detections Output vector of detected balls
     * @return true if processing successful
     */
    bool detectBall(const cv::Mat& frame, std::vector<BallDetection>& detections);
    
    /**
     * Predict trajectory based on detection history
     * @param detection_history Vector of recent ball detections
     * @param prediction Output trajectory prediction
     * @return true if prediction successful
     */
    bool predictTrajectory(const std::vector<BallDetection>& detection_history,
                          TrajectoryPrediction& prediction);
    
    /**
     * Process frame and predict trajectory in one call
     * @param frame Input image frame
     * @param detections Output ball detections
     * @param prediction Output trajectory prediction
     * @return true if processing successful
     */
    bool processFrame(const cv::Mat& frame,
                     std::vector<BallDetection>& detections,
                     TrajectoryPrediction& prediction);
    
    /**
     * Get current performance metrics
     * @return Performance metrics structure
     */
    PerformanceMetrics getPerformanceMetrics() const;
    
    /**
     * Reset performance metrics
     */
    void resetMetrics();
    
    /**
     * Check if engine is initialized
     * @return true if initialized
     */
    bool isInitialized() const { return initialized_; }
    
    /**
     * Get model information
     * @return JSON string with model metadata
     */
    std::string getModelInfo() const;
    
    /**
     * Enable/disable GPU acceleration
     * @param enable true to enable GPU acceleration
     */
    void setGpuAcceleration(bool enable);
    
    /**
     * Set detection threshold
     * @param threshold Detection confidence threshold (0-1)
     */
    void setDetectionThreshold(float threshold);
    
    /**
     * Set number of inference threads
     * @param num_threads Number of threads to use
     */
    void setNumThreads(int num_threads);

private:
    // Model management
    std::unique_ptr<tflite::FlatBufferModel> detection_model_;
    std::unique_ptr<tflite::FlatBufferModel> trajectory_model_;
    std::unique_ptr<tflite::Interpreter> detection_interpreter_;
    std::unique_ptr<tflite::Interpreter> trajectory_interpreter_;
    
    // Delegates for acceleration
    std::unique_ptr<TfLiteDelegate, void(*)(TfLiteDelegate*)> gpu_delegate_;
    std::unique_ptr<TfLiteDelegate, void(*)(TfLiteDelegate*)> nnapi_delegate_;
    
    // Configuration
    InferenceConfig config_;
    bool initialized_;
    
    // Performance tracking
    mutable std::mutex metrics_mutex_;
    PerformanceMetrics metrics_;
    std::chrono::high_resolution_clock::time_point last_frame_time_;
    
    // Detection history for trajectory prediction
    std::vector<BallDetection> detection_history_;
    static constexpr size_t MAX_HISTORY_SIZE = 30;
    
    // Input/output tensor info
    struct TensorInfo {
        int index;
        std::vector<int> shape;
        TfLiteType type;
    };
    
    TensorInfo detection_input_info_;
    std::vector<TensorInfo> detection_output_info_;
    TensorInfo trajectory_input_info_;
    std::vector<TensorInfo> trajectory_output_info_;
    
    // Private methods
    bool setupDetectionModel(const std::string& model_path);
    bool setupTrajectoryModel(const std::string& model_path);
    bool setupDelegates();
    
    cv::Mat preprocessImage(const cv::Mat& input);
    std::vector<BallDetection> postprocessDetections(const std::vector<float*>& outputs,
                                                    int64_t timestamp);
    TrajectoryPrediction postprocessTrajectory(const std::vector<float*>& outputs,
                                              int64_t timestamp);
    
    void updateDetectionHistory(const std::vector<BallDetection>& detections);
    std::vector<std::vector<float>> prepareTrajectoryInput(
        const std::vector<BallDetection>& history);
    
    void updateMetrics(float detection_time, float trajectory_time,
                      float preprocessing_time, float postprocessing_time);
    
    // Non-Maximum Suppression
    std::vector<int> performNMS(const std::vector<BallDetection>& detections);
    
    // Utility functions
    float calculateIoU(const BallDetection& a, const BallDetection& b);
    int64_t getCurrentTimestamp();
    
    // Physics simulation for trajectory validation
    bool validateTrajectoryPhysics(const TrajectoryPrediction& prediction);
    void applyPhysicsConstraints(TrajectoryPrediction& prediction);
};

/**
 * Factory function to create inference engine instance
 */
std::unique_ptr<InferenceEngine> createInferenceEngine();

/**
 * Utility functions for image processing
 */
namespace ImageUtils {
    /**
     * Convert Android Bitmap to OpenCV Mat
     */
    cv::Mat bitmapToMat(void* bitmap_pixels, int width, int height, int format);
    
    /**
     * Resize image maintaining aspect ratio
     */
    cv::Mat resizeWithPadding(const cv::Mat& input, int target_width, int target_height);
    
    /**
     * Normalize image for model input
     */
    cv::Mat normalizeImage(const cv::Mat& input, bool to_float = true);
    
    /**
     * Convert color space
     */
    cv::Mat convertColorSpace(const cv::Mat& input, int conversion_code);
}

/**
 * Physics simulation utilities
 */
namespace PhysicsUtils {
    /**
     * Simulate ball trajectory with physics
     */
    std::vector<cv::Point2f> simulateTrajectory(
        const cv::Point2f& position,
        const cv::Point2f& velocity,
        float time_horizon_ms,
        float gravity = 9.81f,
        float bounce_damping = 0.8f,
        const cv::Rect2f& bounds = cv::Rect2f(0, 0, 1, 1)
    );
    
    /**
     * Calculate velocity from position history
     */
    cv::Point2f calculateVelocity(const std::vector<BallDetection>& history);
    
    /**
     * Predict bounce points
     */
    std::vector<cv::Point2f> predictBounces(
        const cv::Point2f& position,
        const cv::Point2f& velocity,
        const cv::Rect2f& bounds
    );
}

} // namespace rlsa

#endif // INFERENCE_ENGINE_H