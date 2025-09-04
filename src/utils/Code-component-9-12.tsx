import { projectId, publicAnonKey } from './supabase/info';

export interface AIResponse {
  text: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface ClothingAnalysisResponse {
  analysis: string;
  analysisType: string;
  processedAt: string;
}

/**
 * Send a general chat prompt to the AI service
 */
export async function askChat(
  prompt: string, 
  systemPrompt?: string,
  maxTokens?: number
): Promise<AIResponse> {
  const response = await fetch(
    `https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/chat`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify({ 
        prompt,
        systemPrompt,
        maxTokens
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `AI service error: ${response.status}`);
  }

  return await response.json();
}

/**
 * Get AI analysis for clothing items
 */
export async function analyzeClothing(
  clothingData: any,
  userMeasurements?: any,
  analysisType: 'fit' | 'description' | 'measurements' = 'fit'
): Promise<ClothingAnalysisResponse> {
  const response = await fetch(
    `https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/analyze-clothing`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify({
        clothingData,
        userMeasurements,
        analysisType
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `Clothing analysis error: ${response.status}`);
  }

  return await response.json();
}

/**
 * Get enhanced fit recommendations using AI
 */
export async function getEnhancedFitRecommendations(
  clothingData: any,
  userProfile: any,
  selectedSize?: string
): Promise<string> {
  const prompt = `Based on this clothing item and user profile, provide specific fit recommendations:

Clothing: ${clothingData.name} by ${clothingData.brand}
Material: ${clothingData.material}
Category: ${clothingData.category}
Available sizes: ${Object.keys(clothingData.sizeChart || {}).join(', ')}
${selectedSize ? `Selected size: ${selectedSize}` : ''}

User measurements:
${userProfile.measurements ? Object.entries(userProfile.measurements)
  .map(([key, value]) => `${key}: ${value}${userProfile.unit || 'cm'}`)
  .join(', ') : 'Not available'}

Provide 2-3 specific, actionable recommendations about:
1. Size selection
2. Expected fit
3. Styling tips`;

  const response = await askChat(
    prompt,
    "You are a fashion fit expert. Provide clear, practical advice about clothing fit and sizing. Be specific and helpful.",
    200
  );

  return response.text;
}

/**
 * Enhance product descriptions with AI
 */
export async function enhanceProductDescription(clothingData: any): Promise<string> {
  const response = await analyzeClothing(clothingData, null, 'description');
  return response.analysis;
}

/**
 * Get size chart explanations
 */
export async function explainSizeChart(clothingData: any): Promise<string> {
  const response = await analyzeClothing(clothingData, null, 'measurements');
  return response.analysis;
}

/**
 * Error handling wrapper for AI functions
 */
export async function safeAICall<T>(
  aiFunction: () => Promise<T>,
  fallback: T,
  errorCallback?: (error: Error) => void
): Promise<T> {
  try {
    return await aiFunction();
  } catch (error) {
    console.warn('AI service call failed:', error);
    if (errorCallback) {
      errorCallback(error as Error);
    }
    return fallback;
  }
}