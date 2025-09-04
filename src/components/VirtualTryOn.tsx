import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Slider } from './ui/slider';
import { Label } from './ui/label';
import { Zap, CheckCircle, AlertTriangle, XCircle, Ruler, Image, RotateCcw, Target, Move, RotateCw } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { FitEngine } from '../domain/fit-engine';
import { FitAnalysis, UserMeasurements, GarmentMeasurements } from '../domain/types';
import { projectId, publicAnonKey } from '../utils/supabase/info';

interface FitResultsProps {
  userProfile: any;
  clothingData: any;
  isMobile?: boolean;
}

export function FitResults({ userProfile, clothingData, isMobile = false }: FitResultsProps) {
  const [fitAnalysis, setFitAnalysis] = useState<FitAnalysis | null>(null);
  const [virtualImage, setVirtualImage] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [activeView, setActiveView] = useState('analysis');
  const [adjustments, setAdjustments] = useState({
    position: { x: 0, y: 0 },
    scale: 100,
    rotation: 0
  });

  useEffect(() => {
    if (userProfile && clothingData) {
      generateFitAnalysis();
    }
  }, [userProfile, clothingData, selectedSize]);

  const generateFitAnalysis = async () => {
    if (!userProfile || !clothingData) return;

    try {
      const size = selectedSize || 'M';
      const garmentMeasurements = clothingData.sizeChart?.[size];
      
      if (!garmentMeasurements) {
        console.warn('No measurements available for size:', size);
        // Set a fallback fit analysis indicating missing measurements
        setFitAnalysis({
          overallScore: 50,
          overallConfidence: 'low',
          overallFit: 'unknown',
          measurements: [],
          recommendations: ['Add chest width and body length measurements to analyze fit accurately.'],
          selectedSize: size,
          analyzedAt: new Date().toISOString()
        });
        return;
      }

      // Check if we have at least chest or length measurements
      if (!garmentMeasurements.chest && !garmentMeasurements.length) {
        console.warn('No key measurements (chest/length) available for analysis');
        setFitAnalysis({
          overallScore: 50,
          overallConfidence: 'low',
          overallFit: 'unknown',
          measurements: [],
          recommendations: ['This item needs chest width and body length measurements for fit analysis.'],
          selectedSize: size,
          analyzedAt: new Date().toISOString()
        });
        return;
      }

      // Use local fit engine for immediate analysis
      const userMeasurements: UserMeasurements = {
        chest: parseFloat(userProfile.chest),
        waist: parseFloat(userProfile.waist),
        hips: parseFloat(userProfile.hips),
        shoulders: parseFloat(userProfile.shoulders),
        inseam: parseFloat(userProfile.inseam),
        neckSize: parseFloat(userProfile.neckSize),
        height: parseFloat(userProfile.height),
        weight: parseFloat(userProfile.weight),
        unit: userProfile.unit || 'imperial'
      };

      const analysis = FitEngine.analyzeFit(
        userMeasurements,
        garmentMeasurements,
        size,
        clothingData.fabricStretch
      );

      setFitAnalysis(analysis);

      // Also send to server for more advanced analysis if we have local analysis
      try {
        const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/analyze-fit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({
            userProfile,
            clothingData,
            selectedSize: size,
            localAnalysis: analysis
          })
        });

        if (response.ok) {
          const serverAnalysis = await response.json();
          // Merge server analysis if it provides additional insights
          setFitAnalysis(prev => ({
            ...prev,
            ...serverAnalysis,
            measurements: serverAnalysis.measurements || prev.measurements
          }));
        }
      } catch (serverError) {
        console.log('Server analysis failed, using local analysis:', serverError);
        // Keep the local analysis if server fails
      }
    } catch (error) {
      console.error('Error analyzing fit:', error);
      // Set an error state
      setFitAnalysis({
        overallScore: 50,
        overallConfidence: 'low', 
        overallFit: 'unknown',
        measurements: [],
        recommendations: ['Unable to analyze fit at this time. Please try again.'],
        selectedSize: selectedSize || 'M',
        analyzedAt: new Date().toISOString()
      });
    }
  };

  const generateVirtualImage = async () => {
    setIsGenerating(true);
    
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/generate-virtual-tryon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`,
        },
        body: JSON.stringify({
          userProfile,
          clothingData,
          selectedSize: selectedSize || 'M'
        })
      });

      if (response.ok) {
        const result = await response.json();
        setVirtualImage(result.imageUrl);
        setActiveView('virtual');
      }
    } catch (error) {
      console.error('Error generating virtual try-on:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const getFitColor = (score: number) => {
    if (score >= 85) return 'bg-green-500';
    if (score >= 70) return 'bg-yellow-500';
    if (score >= 50) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getFitIcon = (score: number) => {
    if (score >= 85) return <CheckCircle size={16} className="text-green-600" />;
    if (score >= 70) return <AlertTriangle size={16} className="text-yellow-600" />;
    if (score >= 50) return <AlertTriangle size={16} className="text-orange-600" />;
    return <XCircle size={16} className="text-red-600" />;
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'high': return 'text-green-600 bg-green-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const formatMeasurement = (value: number, unit: string = 'cm') => {
    return `${value.toFixed(1)} ${unit}`;
  };

  const formatEase = (ease: number) => {
    const absEase = Math.abs(ease);
    const direction = ease >= 0 ? 'looser' : 'tighter';
    return `${absEase.toFixed(1)}cm ${direction}`;
  };

  const availableSizes = clothingData?.sizeChart ? Object.keys(clothingData.sizeChart) : ['XS', 'S', 'M', 'L', 'XL'];
  const hasPhotos = userProfile?.photos?.front;

  // Mobile layout
  if (isMobile) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex flex-col px-6 py-6">
        {/* Header */}
        <div className="text-center mb-8">
          {hasPhotos ? (
            <Zap size={64} className="mx-auto mb-4 text-purple-600" />
          ) : (
            <Ruler size={64} className="mx-auto mb-4 text-blue-600" />
          )}
          <h2 className="text-2xl font-bold mb-2">
            {hasPhotos ? 'Try-On Results' : 'Fit Assessment'}
          </h2>
          <p className="text-gray-600 text-base">
            {clothingData?.name}
          </p>
          {!hasPhotos && (
            <p className="text-sm text-gray-500 mt-2">
              Based on your measurements
            </p>
          )}
        </div>

        {/* Size Selection */}
        <div className="mb-6">
          <label className="text-base font-medium mb-3 block">Select Size:</label>
          <div className="grid grid-cols-4 gap-2">
            {availableSizes.map((size) => (
              <Button
                key={size}
                variant={selectedSize === size ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedSize(size)}
                className="py-2"
              >
                {size}
              </Button>
            ))}
          </div>
        </div>

        {/* Overall Fit Score */}
        {fitAnalysis && (
          <Card className="mb-6 border-2">
            <CardContent className="p-4 text-center">
              <div className="mb-4">
                <div className="flex items-center justify-center gap-3 mb-2">
                  <span className="text-4xl font-bold">
                    {fitAnalysis.overallScore}%
                  </span>
                  {getFitIcon(fitAnalysis.overallScore)}
                </div>
                <Badge variant="outline" className="capitalize">
                  {fitAnalysis.overallFit.replace('-', ' ')} Fit
                </Badge>
              </div>
              
              <Progress 
                value={fitAnalysis.overallScore} 
                className={`h-3 mb-2 ${getFitColor(fitAnalysis.overallScore).replace('bg-', '')}`}
              />
              
              <div className="grid grid-cols-4 gap-1 text-xs">
                <span className="text-red-600">Poor</span>
                <span className="text-orange-600">Fair</span>
                <span className="text-yellow-600">Good</span>
                <span className="text-green-600">Great</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs for Analysis/Virtual (only show both if photos available) */}
        <div className="flex-1">
          {hasPhotos ? (
            <Tabs value={activeView} onValueChange={setActiveView}>
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="analysis" className="flex items-center gap-2">
                  <Ruler size={16} />
                  Analysis
                </TabsTrigger>
                <TabsTrigger value="virtual" className="flex items-center gap-2">
                  <Image size={16} />
                  Try-On
                </TabsTrigger>
              </TabsList>
          ) : (
            <div className="mb-4">
              <div className="flex items-center justify-center gap-2 py-2 px-4 bg-gray-100 rounded-lg">
                <Ruler size={16} className="text-gray-600" />
                <span className="font-medium text-gray-700">Fit Analysis</span>
              </div>
            </div>
          )}

            {hasPhotos ? <TabsContent value="analysis" className="space-y-4"> : <div className="space-y-4">}
              {fitAnalysis?.measurements && (
                <>
                  {/* Show more measurements when no photos available */}
                  {fitAnalysis.measurements.slice(0, hasPhotos ? 3 : 5).map((measurement, index) => (
                    <Card key={index}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            {getFitIcon(measurement.score)}
                            <div>
                              <p className="font-medium capitalize">{measurement.area}</p>
                              <p className="text-sm text-gray-600">{measurement.score}%</p>
                            </div>
                          </div>
                          <Badge variant="outline" className="capitalize text-xs">
                            {measurement.fit.replace('-', ' ')}
                          </Badge>
                        </div>
                        
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Your:</span>
                            <span>{formatMeasurement(measurement.userMeasurement)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Garment:</span>
                            <span>{formatMeasurement(measurement.garmentMeasurement)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Fit:</span>
                            <span className={measurement.ease >= 0 ? 'text-green-600' : 'text-red-600'}>
                              {formatEase(measurement.ease)}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  
                  {fitAnalysis.recommendations && fitAnalysis.recommendations.length > 0 && (
                    <Card className="border-blue-200 bg-blue-50">
                      <CardContent className="p-4">
                        <h3 className="font-medium mb-3">Recommendations</h3>
                        <div className="space-y-2">
                          {/* Show more recommendations when no photos */}
                          {fitAnalysis.recommendations.slice(0, hasPhotos ? 2 : 4).map((rec, index) => (
                            <p key={index} className="text-sm text-blue-700">• {rec}</p>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Enhanced messaging when no photos */}
                  {!hasPhotos && (
                    <Card className="border-purple-200 bg-purple-50">
                      <CardContent className="p-4 text-center">
                        <Image size={32} className="mx-auto mb-3 text-purple-600" />
                        <h3 className="font-medium mb-2">Want to see how it looks?</h3>
                        <p className="text-sm text-purple-700 mb-3">
                          Add photos to your profile to generate virtual try-ons
                        </p>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="border-purple-300 text-purple-700 hover:bg-purple-100"
                        >
                          Add Photos Later
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}

              {/* Show no-photos message if no fit analysis yet */}
              {!fitAnalysis && !hasPhotos && (
                <Card className="text-center py-8">
                  <CardContent>
                    <Ruler size={48} className="mx-auto mb-4 text-gray-400" />
                    <h3 className="font-semibold mb-2">Analyzing Fit...</h3>
                    <p className="text-sm text-gray-600">
                      Calculating how this item will fit based on your measurements
                    </p>
                  </CardContent>
                </Card>
              )}
            {hasPhotos ? </TabsContent> : </div>}

            {hasPhotos && <TabsContent value="virtual" className="space-y-4">}
              {!virtualImage ? (
                <Card className="text-center py-8">
                  <CardContent>
                    <Image size={48} className="mx-auto mb-4 text-gray-400" />
                    <h3 className="font-semibold mb-2">Virtual Try-On</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      See how this looks on you
                    </p>
                    
                    {!userProfile?.photos?.front ? (
                      <Alert className="mb-4 text-left">
                        <AlertTriangle size={16} />
                        <AlertDescription className="text-sm">
                          Upload a photo in your profile to generate virtual try-ons.
                        </AlertDescription>
                      </Alert>
                    ) : (
                      <Button 
                        onClick={generateVirtualImage}
                        disabled={isGenerating}
                        className="w-full py-3"
                      >
                        {isGenerating ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                            Generating...
                          </>
                        ) : (
                          'Generate Virtual Try-On'
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {/* Original Photo */}
                    {userProfile?.photos?.front && (
                      <div>
                        <h4 className="text-sm font-medium mb-2">Your Photo</h4>
                        <img 
                          src={userProfile.photos.front} 
                          alt="Original"
                          className="w-full rounded border shadow-sm"
                        />
                      </div>
                    )}

                    {/* Virtual Try-On */}
                    <div>
                      <h4 className="text-sm font-medium mb-2">Virtual Try-On</h4>
                      <img 
                        src={virtualImage} 
                        alt="Virtual try-on"
                        className="w-full rounded border shadow-sm"
                        style={{
                          transform: `scale(${adjustments.scale / 100})`,
                          transformOrigin: 'center center'
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      onClick={generateVirtualImage}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <RotateCcw size={16} />
                      Retry
                    </Button>
                  </div>
                </div>
              )}
            {hasPhotos && </TabsContent>}
          {hasPhotos && </Tabs>}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 space-y-3 pt-safe">
          <Button className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700">
            Buy Now
          </Button>
          <Button variant="outline" className="w-full py-3">
            Save to Favorites
          </Button>
        </div>
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="space-y-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {hasPhotos ? <Zap size={20} /> : <Ruler size={20} />}
          {hasPhotos ? 'Virtual Try-On Results' : 'Fit Assessment'}
        </CardTitle>
        <CardDescription>
          {hasPhotos 
            ? `See how "${clothingData?.name}" would fit on you`
            : `Detailed fit analysis for "${clothingData?.name}" based on your measurements`
          }
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Size Selection */}
        <div className="space-y-3">
          <label className="text-sm font-medium">Select Size:</label>
          <div className="flex flex-wrap gap-2">
            {availableSizes.map((size) => (
              <Button
                key={size}
                variant={selectedSize === size ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedSize(size)}
              >
                {size}
              </Button>
            ))}
          </div>
        </div>

        {hasPhotos ? (
          <Tabs value={activeView} onValueChange={setActiveView}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="analysis" className="flex items-center gap-2">
                <Ruler size={16} />
                Fit Analysis
              </TabsTrigger>
              <TabsTrigger value="virtual" className="flex items-center gap-2">
                <Image size={16} />
                Virtual Try-On
              </TabsTrigger>
            </TabsList>
        ) : (
          <div className="mb-6">
            <div className="flex items-center justify-center gap-2 py-3 px-4 bg-gray-50 rounded-lg border">
              <Ruler size={16} className="text-gray-600" />
              <span className="font-medium text-gray-700">Detailed Fit Analysis</span>
            </div>
          </div>
        )}

          {hasPhotos ? <TabsContent value="analysis" className="space-y-6"> : <div className="space-y-6">}
            {fitAnalysis && (
              <>
                {/* Overall Fit Score */}
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center justify-between">
                      <span>Overall Fit Assessment</span>
                      <Badge className={getConfidenceColor(fitAnalysis.overallConfidence)}>
                        Confidence: {fitAnalysis.overallConfidence}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl font-bold">
                            {fitAnalysis.overallScore}%
                          </span>
                          {getFitIcon(fitAnalysis.overallScore)}
                        </div>
                        <div className="text-right">
                          <Badge variant="outline" className="capitalize">
                            {fitAnalysis.overallFit.replace('-', ' ')} Fit
                          </Badge>
                        </div>
                      </div>
                      
                      <Progress 
                        value={fitAnalysis.overallScore} 
                        className={`h-3 ${getFitColor(fitAnalysis.overallScore).replace('bg-', '')}`}
                      />
                      
                      <div className="grid grid-cols-4 gap-2 text-center text-xs">
                        <span className="text-red-600">Poor</span>
                        <span className="text-orange-600">Fair</span>
                        <span className="text-yellow-600">Good</span>
                        <span className="text-green-600">Excellent</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Detailed Measurements */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Target size={20} />
                      Fit Breakdown
                    </CardTitle>
                    <CardDescription>
                      How each measurement compares to your body
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {fitAnalysis.measurements?.map((measurement, index) => (
                        <div key={index} className="p-4 border rounded-lg">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              {getFitIcon(measurement.score)}
                              <div>
                                <p className="font-medium capitalize">{measurement.area}</p>
                                <Badge className={getConfidenceColor(measurement.confidence)} variant="outline">
                                  {measurement.confidence} confidence
                                </Badge>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-semibold">{measurement.score}%</p>
                              <Badge variant="outline" className="capitalize text-xs">
                                {measurement.fit.replace('-', ' ')}
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                            <div>
                              <span className="text-gray-600">Your measurement:</span>
                              <p className="font-medium">{formatMeasurement(measurement.userMeasurement)}</p>
                            </div>
                            <div>
                              <span className="text-gray-600">Garment measurement:</span>
                              <p className="font-medium">{formatMeasurement(measurement.garmentMeasurement)}</p>
                            </div>
                            <div>
                              <span className="text-gray-600">Ease:</span>
                              <p className="font-medium">{formatEase(measurement.ease)}</p>
                            </div>
                          </div>
                          
                          {measurement.recommendation && (
                            <Alert className="mt-3">
                              <AlertTriangle size={14} />
                              <AlertDescription className="text-xs">
                                {measurement.recommendation}
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Size Recommendations */}
                {fitAnalysis.recommendations && fitAnalysis.recommendations.length > 0 && (
                  <Card className="border-blue-200 bg-blue-50">
                    <CardHeader>
                      <CardTitle className="text-lg">Fit Recommendations</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-3">
                        {fitAnalysis.recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                            <span className="text-sm leading-relaxed">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {/* Enhanced messaging when no photos on desktop */}
                {!hasPhotos && (
                  <Card className="border-purple-200 bg-purple-50">
                    <CardContent className="p-6 text-center">
                      <Image size={48} className="mx-auto mb-4 text-purple-600" />
                      <h3 className="text-lg font-semibold mb-2">Want to see how it looks on you?</h3>
                      <p className="text-purple-700 mb-4">
                        Add photos to your profile to generate AI-powered virtual try-ons and see exactly how this item would look on your body.
                      </p>
                      <Button 
                        variant="outline" 
                        className="border-purple-300 text-purple-700 hover:bg-purple-100"
                      >
                        Add Photos to Profile
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
            
            {!fitAnalysis && (
              <Card className="text-center py-12">
                <CardContent>
                  <Ruler size={48} className="mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-semibold mb-2">Analyzing Fit...</h3>
                  <p className="text-gray-600">
                    {hasPhotos 
                      ? 'Please wait while we analyze how this item will fit you'
                      : 'Calculating detailed fit analysis based on your measurements'
                    }
                  </p>
                </CardContent>
              </Card>
            )}
          {hasPhotos ? </TabsContent> : </div>}

          {hasPhotos && <TabsContent value="virtual" className="space-y-6">}
            {!virtualImage ? (
              <Card className="text-center py-12">
                <CardContent>
                  <Image size={48} className="mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-semibold mb-2">Generate Virtual Try-On</h3>
                  <p className="text-gray-600 mb-6">
                    See how this item would look on you with AI-powered visualization
                  </p>
                  
                  {!userProfile?.photos?.front ? (
                    <Alert className="mb-6">
                      <AlertTriangle size={16} />
                      <AlertDescription>
                        You need to upload a front photo in your profile to generate virtual try-ons.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <Button 
                      onClick={generateVirtualImage}
                      disabled={isGenerating}
                      size="lg"
                    >
                      {isGenerating ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                          Generating Image...
                        </>
                      ) : (
                        'Generate Virtual Try-On'
                      )}
                    </Button>
                  )}
                  
                  {isGenerating && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm text-gray-600">
                        Processing your image with AI... This may take 30-60 seconds
                      </p>
                      <Progress value={Math.random() * 100} className="w-full max-w-xs mx-auto" />
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Original Photo */}
                  {userProfile?.photos?.front && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Your Photo</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <img 
                          src={userProfile.photos.front} 
                          alt="Original photo"
                          className="w-full rounded shadow-md"
                        />
                      </CardContent>
                    </Card>
                  )}

                  {/* Virtual Try-On */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Virtual Try-On Result</CardTitle>
                      <CardDescription className="text-xs">
                        {clothingData?.name} in size {selectedSize}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="relative">
                        <img 
                          src={virtualImage} 
                          alt="Virtual try-on"
                          className="w-full rounded shadow-md"
                          style={{
                            transform: `translate(${adjustments.position.x}px, ${adjustments.position.y}px) scale(${adjustments.scale / 100}) rotate(${adjustments.rotation}deg)`,
                            transformOrigin: 'center center'
                          }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Manual Adjustments */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Move size={16} />
                      Fine-tune Fit
                    </CardTitle>
                    <CardDescription>
                      Adjust positioning and scale for better alignment
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs">Horizontal Position</Label>
                        <Slider
                          value={[adjustments.position.x]}
                          onValueChange={(value) => setAdjustments(prev => ({
                            ...prev,
                            position: { ...prev.position, x: value[0] }
                          }))}
                          min={-50}
                          max={50}
                          step={1}
                          className="w-full"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-xs">Vertical Position</Label>
                        <Slider
                          value={[adjustments.position.y]}
                          onValueChange={(value) => setAdjustments(prev => ({
                            ...prev,
                            position: { ...prev.position, y: value[0] }
                          }))}
                          min={-50}
                          max={50}
                          step={1}
                          className="w-full"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-xs">Scale ({adjustments.scale}%)</Label>
                        <Slider
                          value={[adjustments.scale]}
                          onValueChange={(value) => setAdjustments(prev => ({
                            ...prev,
                            scale: value[0]
                          }))}
                          min={80}
                          max={120}
                          step={1}
                          className="w-full"
                        />
                      </div>
                    </div>
                    
                    <div className="flex gap-2 justify-center">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setAdjustments({
                          position: { x: 0, y: 0 },
                          scale: 100,
                          rotation: 0
                        })}
                      >
                        Reset
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <div className="flex gap-3">
                  <Button 
                    onClick={generateVirtualImage}
                    disabled={isGenerating}
                    variant="outline"
                    className="flex-1"
                  >
                    <RotateCcw size={16} />
                    Regenerate
                  </Button>
                  <Button variant="outline" className="flex-1">
                    Save Result
                  </Button>
                </div>
              </div>
            )}
          {hasPhotos && </TabsContent>}
        {hasPhotos && </Tabs>}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button variant="outline" className="flex-1">
            Save to Favorites
          </Button>
          <Button className="flex-1">
            Buy Now
          </Button>
        </div>
      </CardContent>
    </div>
  );
}