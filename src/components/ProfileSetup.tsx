import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { Progress } from './ui/progress';
import { User, Ruler, Camera, CheckCircle, ArrowRight, ArrowLeft, Shield, AlertTriangle, Trash2, Save } from 'lucide-react';
import { GuidedPhotoCapture } from './GuidedPhotoCapture';
import { FitEngine } from '../domain/fit-engine';
import { ValidationUtils } from '../domain/validation';
import { UserMeasurements } from '../domain/types';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { saveDraft, loadDraft, clearDraft, hasDraft, getDraftAge } from '../utils/draftUtils';
import { compressImage } from '../utils/imageUtils';
import { toast } from 'sonner@2.0.3';

interface ProfileSetupProps {
  userProfile?: any;
  onProfileComplete: (profile: any) => void;
  isMobile?: boolean;
}

type SetupStep = 'basic' | 'measurements' | 'photos' | 'review';

export function ProfileSetup({ userProfile, onProfileComplete, isMobile = false }: ProfileSetupProps) {
  const [currentStep, setCurrentStep] = useState<SetupStep>('basic');
  const [useMetric, setUseMetric] = useState(true);
  const [onDeviceStorage, setOnDeviceStorage] = useState(true);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: userProfile?.name || '',
    age: userProfile?.age || '',
    gender: userProfile?.gender || '',
    height: userProfile?.height || '',
    weight: userProfile?.weight || '',
    chest: userProfile?.chest || '',
    waist: userProfile?.waist || '',
    hips: userProfile?.hips || '',
    shoulders: userProfile?.shoulders || '',
    inseam: userProfile?.inseam || '',
    neckSize: userProfile?.neckSize || ''
  });
  
  const [photos, setPhotos] = useState({
    front: userProfile?.photos?.front || null,
    side: userProfile?.photos?.side || null,
    back: userProfile?.photos?.back || null
  });

  // Load draft on component mount
  useEffect(() => {
    const draft = loadDraft();
    if (draft && !userProfile?.isComplete) {
      const shouldLoadDraft = confirm(
        `Found a saved draft from ${getDraftAge()}. Would you like to continue where you left off?`
      );
      
      if (shouldLoadDraft && draft.profile) {
        // Load draft data
        setFormData(prev => ({ ...prev, ...draft.profile }));
        if (draft.profile.photos) {
          setPhotos(draft.profile.photos);
        }
        if (draft.currentStep) {
          setCurrentStep(draft.currentStep);
        }
        toast.success('Draft loaded successfully');
      } else {
        clearDraft();
      }
    }
  }, []);

  // Auto-save draft when form data changes
  const saveCurrentDraft = useCallback(() => {
    if (!userProfile?.isComplete) {
      const draftData = {
        profile: {
          ...formData,
          photos,
          unit: useMetric ? 'metric' : 'imperial',
          onDeviceStorage
        },
        currentStep
      };
      
      saveDraft(draftData);
      setLastSaved(new Date().toLocaleTimeString());
    }
  }, [formData, photos, useMetric, onDeviceStorage, currentStep, userProfile]);

  // Debounced auto-save
  useEffect(() => {
    const timer = setTimeout(saveCurrentDraft, 2000);
    return () => clearTimeout(timer);
  }, [saveCurrentDraft]);

  const steps = [
    { id: 'basic', title: 'About You', description: 'Basic information', icon: User },
    { id: 'measurements', title: 'Measurements', description: 'Key body measurements', icon: Ruler },
    { id: 'photos', title: 'Photos', description: 'Optional reference photos', icon: Camera },
    { id: 'review', title: 'Complete', description: 'Review and save', icon: CheckCircle }
  ];

  const currentStepIndex = steps.findIndex(step => step.id === currentStep);
  const progressPercentage = ((currentStepIndex + 1) / steps.length) * 100;

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear validation errors when user starts typing
    if (validationErrors.length > 0) {
      setValidationErrors([]);
    }
  };

  const validateCurrentStep = (): boolean => {
    const errors: string[] = [];
    
    if (currentStep === 'basic') {
      if (!formData.name.trim()) {
        errors.push('Name is required');
      } else {
        const nameError = ValidationUtils.validateName(formData.name);
        if (nameError) errors.push(nameError.message);
      }
      
      if (formData.age) {
        const ageError = ValidationUtils.validateAge(formData.age);
        if (ageError) errors.push(ageError.message);
      }
    }
    
    if (currentStep === 'measurements') {
      const required = ['height', 'chest', 'waist', 'hips'];
      for (const field of required) {
        if (!formData[field]) {
          errors.push(`${field} is required`);
        } else {
          const measurementError = ValidationUtils.validateMeasurement(
            formData[field], 
            field, 
            useMetric ? 'metric' : 'imperial'
          );
          if (measurementError) errors.push(measurementError.message);
        }
      }
    }
    
    setValidationErrors(errors);
    return errors.length === 0;
  };

  const nextStep = () => {
    if (!validateCurrentStep()) return;
    
    const stepOrder: SetupStep[] = ['basic', 'measurements', 'photos', 'review'];
    const nextIndex = stepOrder.indexOf(currentStep) + 1;
    if (nextIndex < stepOrder.length) {
      setCurrentStep(stepOrder[nextIndex]);
    }
  };

  const prevStep = () => {
    const stepOrder: SetupStep[] = ['basic', 'measurements', 'photos', 'review'];
    const prevIndex = stepOrder.indexOf(currentStep) - 1;
    if (prevIndex >= 0) {
      setCurrentStep(stepOrder[prevIndex]);
    }
  };

  const handlePhotoCapture = async (position: 'front' | 'side' | 'back', imageData: string) => {
    try {
      toast.loading('Compressing image...', { id: 'compress' });
      
      // Compress the image to optimize storage
      const compressedImage = await compressImage(imageData, {
        maxWidth: 600,
        maxHeight: 800,
        quality: 0.8,
        format: 'webp'
      });
      
      setPhotos(prev => ({
        ...prev,
        [position]: compressedImage
      }));
      
      toast.success('Photo captured and optimized', { id: 'compress' });
    } catch (error) {
      console.error('Failed to compress image:', error);
      // Fall back to original image
      setPhotos(prev => ({
        ...prev,
        [position]: imageData
      }));
      toast.error('Photo captured (compression failed)', { id: 'compress' });
    }
  };

  const clearAllData = () => {
    if (confirm('Are you sure you want to delete all your data? This cannot be undone.')) {
      setFormData({
        name: '', age: '', gender: '', height: '', weight: '',
        chest: '', waist: '', hips: '', shoulders: '', inseam: '', neckSize: ''
      });
      setPhotos({ front: null, side: null, back: null });
      setCurrentStep('basic');
      
      // Clear both profile and draft
      if (onDeviceStorage) {
        localStorage.removeItem('stylefit_profile');
      }
      clearDraft();
      setLastSaved(null);
      
      toast.success('All data cleared');
    }
  };

  const handleSubmit = async () => {
    if (!validateCurrentStep()) return;

    setIsSubmitting(true);
    
    try {
      const profileData = {
        ...formData,
        photos,
        unit: useMetric ? 'metric' : 'imperial',
        onDeviceStorage,
        isComplete: true,
        createdAt: userProfile?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (onDeviceStorage) {
        localStorage.setItem('stylefit_profile', JSON.stringify(profileData));
        clearDraft(); // Clear draft once profile is complete
        toast.success('Profile saved locally');
        onProfileComplete(profileData);
      } else {
        const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/profile`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify(profileData)
        });

        if (response.ok) {
          const savedProfile = await response.json();
          clearDraft(); // Clear draft once profile is complete
          toast.success('Profile saved to cloud');
          onProfileComplete(savedProfile);
        } else {
          throw new Error('Failed to save profile');
        }
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error('Failed to save profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 'basic':
        return (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <User size={isMobile ? 64 : 48} className={`mx-auto mb-4 text-purple-600`} />
              <h2 className={`${isMobile ? 'text-2xl' : 'text-2xl'} font-bold mb-2`}>About You</h2>
              <p className="text-gray-600 text-base">Let's start with some basic information</p>
            </div>

            <div className={`space-y-6 ${isMobile ? 'max-w-none' : 'max-w-md mx-auto'}`}>
              <div>
                <Label htmlFor="name">What's your name? *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="Enter your first name"
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
              </div>
              
              <div>
                <Label htmlFor="age">Age (optional)</Label>
                <Input
                  id="age"
                  type="number"
                  value={formData.age}
                  onChange={(e) => handleInputChange('age', e.target.value)}
                  placeholder="Your age"
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
              </div>
              
              <div>
                <Label htmlFor="gender">Gender (optional)</Label>
                <Select value={formData.gender} onValueChange={(value) => handleInputChange('gender', value)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select if you'd like" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="non-binary">Non-binary</SelectItem>
                    <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="weight">Weight ({useMetric ? 'kg' : 'lbs'}) (optional)</Label>
                <Input
                  id="weight"
                  type="number"
                  value={formData.weight}
                  onChange={(e) => handleInputChange('weight', e.target.value)}
                  placeholder={useMetric ? "70" : "150"}
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
              </div>

              {/* Privacy Settings - Simplified for mobile */}
              <div className={`${isMobile ? 'p-4 bg-gray-50 rounded-lg' : 'p-4 bg-blue-50 rounded-lg border'} mt-6`}>
                <div className="flex items-center gap-2 mb-3">
                  <Shield size={16} className={isMobile ? 'text-gray-700' : 'text-blue-600'} />
                  <h4 className="font-medium">Privacy Settings</h4>
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Store data on your device</p>
                    <p className="text-xs text-gray-600">Keep your data private and secure</p>
                  </div>
                  <Button
                    variant={onDeviceStorage ? "default" : "outline"}
                    size="sm"
                    onClick={() => setOnDeviceStorage(!onDeviceStorage)}
                  >
                    {onDeviceStorage ? 'Local' : 'Cloud'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );

      case 'measurements':
        return (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <Ruler size={isMobile ? 64 : 48} className="mx-auto mb-4 text-purple-600" />
              <h2 className="text-2xl font-bold mb-2">Your Measurements</h2>
              <p className="text-gray-600 text-base mb-4">A few key measurements for accurate fitting</p>
              
              <Button variant="outline" size="sm" onClick={() => setUseMetric(!useMetric)} className="text-sm">
                Using {useMetric ? 'cm' : 'inches'} • Switch to {useMetric ? 'inches' : 'cm'}
              </Button>
            </div>

            <Alert className={`${isMobile ? 'mx-0' : 'max-w-md mx-auto'}`}>
              <AlertTriangle size={16} />
              <AlertDescription className="text-sm">
                {isMobile 
                  ? 'Measure over form-fitting clothes. Stand straight and breathe normally.' 
                  : 'Measure over form-fitting clothes or undergarments for best accuracy. Stand straight and breathe normally.'
                }
              </AlertDescription>
            </Alert>
            
            <div className={`grid ${isMobile ? 'grid-cols-1 gap-6' : 'grid-cols-1 md:grid-cols-2 gap-4'} ${isMobile ? 'mx-0' : 'max-w-2xl mx-auto'}`}>
              <div>
                <Label htmlFor="height">Height * ({useMetric ? 'cm' : 'inches'})</Label>
                <Input
                  id="height"
                  type="number"
                  value={formData.height}
                  onChange={(e) => handleInputChange('height', e.target.value)}
                  placeholder={useMetric ? "175" : "69"}
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
                <p className="text-xs text-gray-500 mt-1">Stand straight against a wall</p>
              </div>
              
              <div>
                <Label htmlFor="chest">Chest/Bust * ({useMetric ? 'cm' : 'inches'})</Label>
                <Input
                  id="chest"
                  type="number"
                  value={formData.chest}
                  onChange={(e) => handleInputChange('chest', e.target.value)}
                  placeholder={useMetric ? "100" : "40"}
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
                <p className="text-xs text-gray-500 mt-1">Around the fullest part</p>
              </div>
              
              <div>
                <Label htmlFor="waist">Waist * ({useMetric ? 'cm' : 'inches'})</Label>
                <Input
                  id="waist"
                  type="number"
                  value={formData.waist}
                  onChange={(e) => handleInputChange('waist', e.target.value)}
                  placeholder={useMetric ? "80" : "32"}
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
                <p className="text-xs text-gray-500 mt-1">At your natural waistline</p>
              </div>
              
              <div>
                <Label htmlFor="hips">Hips * ({useMetric ? 'cm' : 'inches'})</Label>
                <Input
                  id="hips"
                  type="number"
                  value={formData.hips}
                  onChange={(e) => handleInputChange('hips', e.target.value)}
                  placeholder={useMetric ? "90" : "36"}
                  className={`mt-1 ${isMobile ? 'text-base py-3' : ''}`}
                />
                <p className="text-xs text-gray-500 mt-1">Around the fullest part</p>
              </div>
            </div>

            {/* Optional measurements */}
            <div className={isMobile ? 'mx-0' : 'max-w-2xl mx-auto'}>
              <details className="border rounded-lg p-4">
                <summary className="cursor-pointer font-medium text-sm text-gray-700 mb-3">
                  + Optional measurements for better accuracy
                </summary>
                
                <div className={`grid ${isMobile ? 'grid-cols-1 gap-4' : 'grid-cols-1 md:grid-cols-2 gap-4'} mt-4`}>
                  <div>
                    <Label htmlFor="shoulders">Shoulders ({useMetric ? 'cm' : 'inches'})</Label>
                    <Input
                      id="shoulders"
                      type="number"
                      value={formData.shoulders}
                      onChange={(e) => handleInputChange('shoulders', e.target.value)}
                      placeholder={useMetric ? "45" : "18"}
                      className="mt-1"
                    />
                    <p className="text-xs text-gray-500 mt-1">Point to point across back</p>
                  </div>
                  
                  <div>
                    <Label htmlFor="inseam">Inseam ({useMetric ? 'cm' : 'inches'})</Label>
                    <Input
                      id="inseam"
                      type="number"
                      value={formData.inseam}
                      onChange={(e) => handleInputChange('inseam', e.target.value)}
                      placeholder={useMetric ? "80" : "32"}
                      className="mt-1"
                    />
                    <p className="text-xs text-gray-500 mt-1">Inside leg to ankle</p>
                  </div>
                </div>
              </details>
            </div>
          </div>
        );

      case 'photos':
        return (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <Camera size={isMobile ? 64 : 48} className="mx-auto mb-4 text-purple-600" />
              <h2 className="text-2xl font-bold mb-2">Photos (Optional)</h2>
              <p className="text-gray-600 text-base">{isMobile ? 'Photos help improve accuracy. You can skip this.' : 'Photos help improve fit accuracy, but you can skip this step'}</p>
            </div>

            <div className={isMobile ? 'mx-0' : 'max-w-md mx-auto'}>
              <Alert>
                <Shield size={16} />
                <AlertDescription>
                  All photos are processed locally on your device for privacy. You can delete them anytime.
                </AlertDescription>
              </Alert>

              <div className="mt-6 space-y-6">
                {/* Front photo */}
                {!photos.front ? (
                  <div>
                    <h3 className="font-medium mb-3">Front Photo</h3>
                    <GuidedPhotoCapture
                      position="front"
                      onCapture={(imageData) => handlePhotoCapture('front', imageData)}
                    />
                  </div>
                ) : (
                  <div className="text-center">
                    <h3 className="font-medium mb-3">Front Photo ✓</h3>
                    <img 
                      src={photos.front} 
                      alt="Front photo"
                      className="w-32 h-40 object-cover rounded-lg mx-auto border"
                    />
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="mt-2"
                      onClick={() => setPhotos(prev => ({ ...prev, front: null }))}
                    >
                      Remove
                    </Button>
                  </div>
                )}

                {/* Photo progress */}
                <div className="flex justify-center gap-2 text-xs">
                  <Badge variant={photos.front ? "default" : "outline"}>
                    Front {photos.front ? '✓' : ''}
                  </Badge>
                  <Badge variant="outline" className="text-gray-400">
                    Side (coming soon)
                  </Badge>
                  <Badge variant="outline" className="text-gray-400">
                    Back (coming soon)
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        );

      case 'review':
        return (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <CheckCircle size={isMobile ? 64 : 48} className="mx-auto mb-4 text-green-600" />
              <h2 className="text-2xl font-bold mb-2">Almost Done!</h2>
              <p className="text-gray-600 text-base">{isMobile ? 'Review your profile and save' : 'Review your profile and save to continue'}</p>
            </div>

            <div className={`${isMobile ? 'mx-0' : 'max-w-2xl mx-auto'} space-y-6`}>
              {/* Basic Info Summary */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium mb-3">Basic Information</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><strong>Name:</strong> {formData.name}</div>
                  {formData.age && <div><strong>Age:</strong> {formData.age}</div>}
                  {formData.gender && <div><strong>Gender:</strong> {formData.gender}</div>}
                  {formData.weight && <div><strong>Weight:</strong> {formData.weight} {useMetric ? 'kg' : 'lbs'}</div>}
                </div>
              </div>

              {/* Measurements Summary */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium mb-3">Key Measurements</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><strong>Height:</strong> {formData.height} {useMetric ? 'cm' : 'in'}</div>
                  <div><strong>Chest:</strong> {formData.chest} {useMetric ? 'cm' : 'in'}</div>
                  <div><strong>Waist:</strong> {formData.waist} {useMetric ? 'cm' : 'in'}</div>
                  <div><strong>Hips:</strong> {formData.hips} {useMetric ? 'cm' : 'in'}</div>
                </div>
              </div>

              {/* Photos Summary */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium mb-3">Photos</h3>
                <div className="flex justify-center">
                  {photos.front ? (
                    <div className="text-center">
                      <img 
                        src={photos.front} 
                        alt="Profile photo"
                        className="w-20 h-24 object-cover rounded border mx-auto"
                      />
                      <Badge variant="default" className="text-xs mt-2">
                        Front photo added ✓
                      </Badge>
                    </div>
                  ) : (
                    <Badge variant="outline" className="text-gray-500">
                      No photos added
                    </Badge>
                  )}
                </div>
              </div>

              {/* Privacy reminder */}
              <div className="text-center text-sm text-gray-600">
                <Shield size={14} className="inline mr-1" />
                Data will be stored {onDeviceStorage ? 'locally on your device' : 'securely in the cloud'}
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const isFormValid = formData.name && formData.height && formData.chest && formData.waist && formData.hips;

  // Mobile layout
  if (isMobile) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex flex-col">
        {/* Step Content */}
        <div className="flex-1 px-6 py-6">
          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Alert variant="destructive" className="mb-6">
              <AlertTriangle size={16} />
              <AlertDescription>
                <ul className="list-disc list-inside text-sm">
                  {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {renderStepContent()}
        </div>

        {/* Fixed Bottom Navigation */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 p-6 pb-safe">
          {/* Auto-save indicator */}
          {lastSaved && (
            <div className="flex items-center justify-center gap-1 text-xs text-gray-500 mb-3">
              <Save size={12} />
              <span>Draft saved at {lastSaved}</span>
            </div>
          )}
          
          <div className="flex gap-3">
            {currentStep !== 'basic' && (
              <Button 
                variant="outline" 
                onClick={prevStep}
                className="flex-1 py-3"
              >
                Back
              </Button>
            )}

            {currentStep === 'review' ? (
              <Button
                onClick={handleSubmit}
                disabled={!isFormValid || isSubmitting}
                className="flex-1 py-3"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Saving...
                  </>
                ) : (
                  'Complete Setup'
                )}
              </Button>
            ) : (
              <Button 
                onClick={nextStep}
                className="flex-1 py-3"
              >
                Continue
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Desktop layout (unchanged)
  return (
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <div className="flex items-center justify-between mb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User size={20} />
              Profile Setup
            </CardTitle>
            <CardDescription>
              Step {currentStepIndex + 1} of {steps.length}
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAllData}
            className="text-red-600 hover:text-red-700"
          >
            <Trash2 size={14} />
          </Button>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex justify-between text-xs text-gray-500">
            {steps.map((step, index) => (
              <div key={step.id} className={`flex items-center gap-1 ${index <= currentStepIndex ? 'text-purple-600' : ''}`}>
                <step.icon size={12} />
                <span className="hidden sm:inline">{step.title}</span>
              </div>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pb-8">
        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle size={16} />
            <AlertDescription>
              <ul className="list-disc list-inside text-sm">
                {validationErrors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Step Content */}
        <div className="min-h-[400px]">
          {renderStepContent()}
        </div>

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-6 border-t">
          <Button 
            variant="outline" 
            onClick={prevStep}
            disabled={currentStep === 'basic'}
            className="flex items-center gap-2"
          >
            <ArrowLeft size={16} />
            Back
          </Button>

          {currentStep === 'review' ? (
            <Button
              onClick={handleSubmit}
              disabled={!isFormValid || isSubmitting}
              className="flex items-center gap-2"
              size="lg"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  Saving Profile...
                </>
              ) : (
                <>
                  Complete Setup
                  <CheckCircle size={16} />
                </>
              )}
            </Button>
          ) : (
            <Button 
              onClick={nextStep}
              className="flex items-center gap-2"
            >
              Next Step
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}