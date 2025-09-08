#ifndef OPENCV_HPP
#define OPENCV_HPP

// Dummy OpenCV headers for compilation
// In a real implementation, these would be the actual OpenCV headers

#include <vector>
#include <memory>

namespace cv {
    class Mat {
    public:
        Mat();
        Mat(int rows, int cols, int type);
        Mat(int rows, int cols, int type, void* data);
        
        int rows, cols, channels();
        void* data;
        size_t total() const;
        size_t elemSize() const;
        bool empty() const;
        Mat clone() const;
        void convertTo(Mat& dst, int type, double alpha = 1, double beta = 0) const;
        
        template<typename T> T* ptr(int row = 0);
        template<typename T> const T* ptr(int row = 0) const;
    };
    
    class Point2f {
    public:
        Point2f() : x(0), y(0) {}
        Point2f(float x, float y) : x(x), y(y) {}
        float x, y;
    };
    
    class Rect2f {
    public:
        Rect2f() : x(0), y(0), width(0), height(0) {}
        Rect2f(float x, float y, float w, float h) : x(x), y(y), width(w), height(h) {}
        float x, y, width, height;
    };
    
    class Size {
    public:
        Size() : width(0), height(0) {}
        Size(int w, int h) : width(w), height(h) {}
        int width, height;
    };
    
    class Scalar {
    public:
        Scalar() {}
        Scalar(double v0, double v1 = 0, double v2 = 0, double v3 = 0) {}
    };
    
    enum ColorConversionCodes {
        COLOR_BGR2RGB = 4,
        COLOR_RGB2BGR = 4,
        COLOR_BGR2GRAY = 6,
        COLOR_GRAY2BGR = 8
    };
    
    enum BorderTypes {
        BORDER_CONSTANT = 0
    };
    
    // Function declarations
    void resize(const Mat& src, Mat& dst, Size dsize, double fx = 0, double fy = 0, int interpolation = 1);
    void cvtColor(const Mat& src, Mat& dst, int code, int dstCn = 0);
    void circle(Mat& img, Point2f center, int radius, const Scalar& color, int thickness = 1);
    void rectangle(Mat& img, Point2f pt1, Point2f pt2, const Scalar& color, int thickness = 1);
    void line(Mat& img, Point2f pt1, Point2f pt2, const Scalar& color, int thickness = 1);
    void ellipse(Mat& img, Point2f center, Size axes, double angle, double startAngle, double endAngle, const Scalar& color, int thickness = 1);
    Mat add(const Mat& src1, const Mat& src2);
    void copyMakeBorder(const Mat& src, Mat& dst, int top, int bottom, int left, int right, int borderType, const Scalar& value = Scalar());
}

#define CV_8U   0
#define CV_8UC1 0
#define CV_8UC2 8
#define CV_8UC3 16
#define CV_8UC4 24
#define CV_32F  5
#define CV_32FC1 5
#define CV_32FC3 21

#endif // OPENCV_HPP
