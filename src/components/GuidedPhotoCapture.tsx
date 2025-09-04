import React, { useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Camera, RotateCw, Check, X, AlertTriangle, Lightbulb } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { PhotoCaptureGuide } from '../domain/types';

interface GuidedPhotoCaptureProps {
  position: 'front' | 'side' | 'back';
  onCapture: (imageData: string) => void;
  onSkip?: () => void;
  currentImage?: string;
}

export function GuidedPhotoCapture({ position, onCapture, onSkip, currentImage }: GuidedPhotoCaptureProps) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(currentImage || null);
  const [showGuide, setShowGuide] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const guides: Record<string, PhotoCaptureGuide> = {
    front: {
      position: 'front',
      instructions: [
        'Stand straight with feet shoulder-width apart',
        'Face the camera directly',
        'Keep arms slightly away from your body',
        'Wear form-fitting clothes for best results'
      ],
      silhouette: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z',
      requirements: {
        lighting: 'Good natural light or bright indoor lighting',
        distance: '6-8 feet from camera',
        pose: 'Standing straight, relaxed posture',
        clothing: 'Form-fitting clothes (avoid loose/baggy items)'
      }
    },
    side: {
      position: 'side',
      instructions: [
        'Stand sideways to the camera',
        'Keep your profile straight',
        'Arms at your sides naturally',
        'Maintain good posture'
      ],
      silhouette: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z',
      requirements: {
        lighting: 'Even lighting on your profile',
        distance: '6-8 feet from camera',
        pose: 'Standing sideways, natural posture',
        clothing: 'Form-fitting clothes'
      }
    },
    back: {
      position: 'back',
      instructions: [
        'Turn your back to the camera',
        'Stand straight with shoulders back',
        'Keep arms slightly away from body',
        'Look straight ahead (not at camera)'
      ],
      silhouette: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z',
      requirements: {
        lighting: 'Bright, even lighting',
        distance: '6-8 feet from camera',
        pose: 'Standing straight, back to camera',
        clothing: 'Form-fitting clothes'
      }
    }
  };

  const currentGuide = guides[position];

  const startCapture = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        } 
      });
      
      setStream(mediaStream);
      setIsCapturing(true);
      setShowGuide(false);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Unable to access camera. Please ensure camera permissions are granted.');
    }
  }, []);

  const stopCapture = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
  }, [stream]);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) return;

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame to canvas
    context.drawImage(video, 0, 0);

    // Convert to base64
    const imageData = canvas.toDataURL('image/jpeg', 0.8);
    setCapturedImage(imageData);
    stopCapture();
  }, [stopCapture]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageData = e.target?.result as string;
        setCapturedImage(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    startCapture();
  };

  const confirmPhoto = () => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  };

  if (capturedImage && !isCapturing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="capitalize flex items-center gap-2">
            <Camera size={20} />
            {position} Photo Captured
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <img 
              src={capturedImage} 
              alt={`${position} view`}
              className="w-full max-w-md mx-auto rounded-lg shadow-lg"
            />
          </div>
          
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={retakePhoto}>
              <RotateCw size={16} />
              Retake
            </Button>
            <Button onClick={confirmPhoto}>
              <Check size={16} />
              Use This Photo
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isCapturing) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="relative">
            {/* Video feed */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full max-w-md mx-auto rounded-lg"
            />
            
            {/* Silhouette overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-64 border-2 border-white/50 rounded-lg">
                <div className="w-full h-full flex items-center justify-center text-white/70">
                  <div className="text-center">
                    <div className="w-16 h-20 mx-auto mb-2 border border-white/50 rounded-full"></div>
                    <div className="w-12 h-16 mx-auto border border-white/50 rounded"></div>
                    <div className="flex gap-1 justify-center mt-2">
                      <div className="w-3 h-12 border border-white/50 rounded"></div>
                      <div className="w-3 h-12 border border-white/50 rounded"></div>
                    </div>
                    <p className="text-xs mt-2">Align with guide</p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Controls */}
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-3">
              <Button variant="outline" onClick={stopCapture}>
                <X size={16} />
                Cancel
              </Button>
              <Button onClick={capturePhoto}>
                <Camera size={16} />
                Capture
              </Button>
            </div>
          </div>
          
          {/* Hidden canvas for capture */}
          <canvas ref={canvasRef} className="hidden" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="capitalize flex items-center gap-2">
          <Camera size={20} />
          {position} Photo Setup
        </CardTitle>
        <CardDescription>
          Follow the guide for best fitting results
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {showGuide && (
          <>
            {/* Requirements */}
            <div className="space-y-3">
              <h4 className="font-medium flex items-center gap-2">
                <Lightbulb size={16} />
                Photo Requirements
              </h4>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <div className="flex items-start gap-2">
                  <Badge variant="secondary" className="text-xs">Lighting</Badge>
                  <span>{currentGuide.requirements.lighting}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Badge variant="secondary" className="text-xs">Distance</Badge>
                  <span>{currentGuide.requirements.distance}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Badge variant="secondary" className="text-xs">Pose</Badge>
                  <span>{currentGuide.requirements.pose}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Badge variant="secondary" className="text-xs">Clothing</Badge>
                  <span>{currentGuide.requirements.clothing}</span>
                </div>
              </div>
            </div>

            {/* Instructions */}
            <div className="space-y-3">
              <h4 className="font-medium">Step-by-Step</h4>
              <ol className="list-decimal list-inside space-y-1 text-sm">
                {currentGuide.instructions.map((instruction, index) => (
                  <li key={index}>{instruction}</li>
                ))}
              </ol>
            </div>

            <Alert>
              <AlertTriangle size={16} />
              <AlertDescription>
                For privacy, photos are processed locally on your device and can be deleted at any time.
              </AlertDescription>
            </Alert>
          </>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <Button onClick={startCapture} size="lg" className="w-full">
            <Camera size={16} />
            Start Camera Capture
          </Button>
          
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or</span>
            </div>
          </div>
          
          <Button 
            variant="outline" 
            onClick={() => fileInputRef.current?.click()}
            className="w-full"
          >
            Upload from Device
          </Button>
          
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

        </div>

        {!showGuide && (
          <Button 
            variant="ghost" 
            onClick={() => setShowGuide(true)}
            className="w-full text-sm"
          >
            Show Guide Again
          </Button>
        )}
      </CardContent>
    </Card>
  );
}