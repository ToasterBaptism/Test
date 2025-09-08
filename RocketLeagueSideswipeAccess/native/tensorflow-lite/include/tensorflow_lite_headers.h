#ifndef TENSORFLOW_LITE_HEADERS_H
#define TENSORFLOW_LITE_HEADERS_H

// Dummy TensorFlow Lite headers for compilation
// In a real implementation, these would be the actual TF Lite headers

namespace tflite {
    class Interpreter;
    class FlatBufferModel;
}

// Dummy definitions for compilation
typedef struct TfLiteDelegate TfLiteDelegate;
typedef enum TfLiteStatus { kTfLiteOk = 0, kTfLiteError = 1 } TfLiteStatus;
typedef enum TfLiteType { kTfLiteFloat32 = 1, kTfLiteUInt8 = 3 } TfLiteType;

// GPU Delegate functions
extern "C" {
    TfLiteDelegate* TfLiteGpuDelegateV2Create(void* options);
    void TfLiteGpuDelegateV2Delete(TfLiteDelegate* delegate);
    
    TfLiteDelegate* TfLiteNnapiDelegateCreate(void* options);
    void TfLiteNnapiDelegateDelete(TfLiteDelegate* delegate);
}

#endif // TENSORFLOW_LITE_HEADERS_H
