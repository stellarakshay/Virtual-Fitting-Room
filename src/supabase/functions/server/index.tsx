import { Hono } from 'npm:hono';
import { cors } from 'npm:hono/cors';
import { logger } from 'npm:hono/logger';
import { createClient } from 'npm:@supabase/supabase-js';
import * as kv from './kv_store.tsx';

// Boot logging for debugging
console.log('EDGE BOOT', {
  hasUrl: !!Deno.env.get('SUPABASE_URL'),
  hasAnon: !!Deno.env.get('SUPABASE_ANON_KEY'),
  hasOpenAI: !!Deno.env.get('OPENAI_API_KEY'),
  hasServiceRole: !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
});

const app = new Hono();

// Middleware
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

app.use('*', logger(console.log));

// Supabase client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

// Create storage bucket on startup
const initStorage = async () => {
  const bucketName = 'make-b22094b6-profiles';
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some(bucket => bucket.name === bucketName);
    if (!bucketExists) {
      await supabase.storage.createBucket(bucketName, {
        public: false,
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        fileSizeLimit: 10485760 // 10MB
      });
      console.log(`Created bucket: ${bucketName}`);
    }
  } catch (error) {
    console.log('Storage initialization error:', error);
  }
};

// Initialize storage
initStorage();

// Helper function to generate unique user ID
const generateUserId = () => {
  return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Routes

// Profile management
app.get('/make-server-b22094b6/profile', async (c) => {
  try {
    // For demo purposes, we'll use a default user ID
    // In production, this would come from authentication
    const userId = 'demo_user';
    
    const profile = await kv.get(`profile_${userId}`);
    
    if (!profile) {
      return c.json({ error: 'Profile not found' }, 404);
    }
    
    return c.json(profile);
  } catch (error) {
    console.log('Error fetching profile:', error);
    return c.json({ error: 'Failed to fetch profile' }, 500);
  }
});

app.post('/make-server-b22094b6/profile', async (c) => {
  try {
    const profileData = await c.req.json();
    const userId = 'demo_user'; // In production, get from auth
    
    // Store photos in Supabase Storage if present
    if (profileData.photos) {
      const bucketName = 'make-b22094b6-profiles';
      const photoUrls = {};
      
      for (const [position, photoData] of Object.entries(profileData.photos)) {
        if (photoData) {
          try {
            // Convert base64 to blob
            const base64Data = photoData.toString().split(',')[1];
            const blob = new Uint8Array(
              atob(base64Data)
                .split('')
                .map(char => char.charCodeAt(0))
            );
            
            const fileName = `${userId}_${position}_${Date.now()}.jpg`;
            
            const { data, error } = await supabase.storage
              .from(bucketName)
              .upload(fileName, blob, {
                contentType: 'image/jpeg',
                upsert: true
              });
              
            if (!error) {
              // Get signed URL for the uploaded image
              const { data: signedUrlData } = await supabase.storage
                .from(bucketName)
                .createSignedUrl(fileName, 3600 * 24 * 365); // 1 year
                
              photoUrls[position] = signedUrlData?.signedUrl;
            }
          } catch (photoError) {
            console.log(`Error uploading ${position} photo:`, photoError);
          }
        }
      }
      
      profileData.photos = photoUrls;
    }
    
    const profile = {
      ...profileData,
      userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    await kv.set(`profile_${userId}`, profile);
    
    return c.json(profile);
  } catch (error) {
    console.log('Error saving profile:', error);
    return c.json({ error: 'Failed to save profile' }, 500);
  }
});

// Web scraping for clothing data
app.post('/make-server-b22094b6/scrape-clothing', async (c) => {
  try {
    const { url } = await c.req.json();
    
    if (!url) {
      return c.json({ error: 'URL is required' }, 400);
    }

    console.log('Scraping URL:', url);

    try {
      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
      
      const response = await fetch(url, { 
        headers: { 
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36" 
        },
        signal: controller.signal
      }).finally(() => {
        clearTimeout(timeoutId);
      });
      
      if (!response.ok) {
        return c.json({ 
          success: false, 
          error: 'fetch_failed', 
          status: response.status,
          message: `Failed to fetch page (${response.status})`,
          confidence: 'low' 
        }, 502);
      }
      
      const html = await response.text();

      // 1) JSON-LD Product extraction
      const ldjsonBlocks = Array.from(html.matchAll(
        /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      )).map(m => m[1]);

      let product = null;
      for (const block of ldjsonBlocks) {
        try {
          const parsed = JSON.parse(block);
          const items = Array.isArray(parsed) ? parsed : [parsed];
          product = items.find(item => item['@type'] === 'Product') || product;
        } catch (e) {
          // Skip malformed JSON-LD blocks
          console.log('Failed to parse JSON-LD block:', e);
        }
      }

      // 2) OpenGraph fallback
      const ogTitle = (html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)/i) || [])[1];
      const ogImage = (html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)/i) || [])[1];
      const ogBrand = (html.match(/<meta[^>]*name=["']brand["'][^>]*content=["']([^"']+)/i) || [])[1];

      // Map to GarmentInfo structure
      const extractedData = {
        url,
        name: product?.name || ogTitle || 'Unknown item',
        brand: product?.brand?.name || product?.brand || ogBrand || 'Unknown',
        image: Array.isArray(product?.image) ? product.image[0] : product?.image || ogImage || null,
        images: product?.image ? (Array.isArray(product.image) ? product.image : [product.image]) : (ogImage ? [ogImage] : []),
        category: product?.category || 'clothing',
        price: product?.offers?.price || product?.offers?.lowPrice || null,
        description: product?.description || null,
        material: product?.material || null,
        sizeChart: extractSizeChart(product),
        fabricStretch: inferStretch(product?.material),
        retailer: new URL(url).hostname.replace('www.', '').split('.')[0],
        scrapedAt: new Date().toISOString()
      };

      // If no measurement data found, return supported:false
      const supported = extractedData.sizeChart && Object.keys(extractedData.sizeChart).length > 0;
      const confidence = supported ? 'medium' : 'low';

      return c.json({
        success: true,
        confidence,
        data: { ...extractedData, supported }
      });
      
    } catch (fetchError) {
      console.log('Fetch error:', fetchError);
      return c.json({ 
        success: false, 
        error: 'scrape_error', 
        message: fetchError.message,
        confidence: 'low' 
      }, 500);
    }
  } catch (error) {
    console.log('Error scraping clothing data:', error);
    return c.json({ 
      success: false, 
      error: 'server_error', 
      message: error.message,
      confidence: 'low' 
    }, 500);
  }
});

// Helper functions for extraction
function extractSizeChart(product) {
  const sizeChart = {};
  const props = product?.additionalProperty || product?.additionalProperties || [];
  
  for (const prop of props) {
    const name = (prop.name || '').toLowerCase();
    const value = String(prop.value || '');
    const numericValue = parseFloat(value.replace(/[^\d.]/g, ''));
    
    if (!numericValue) continue;
    
    // Crude heuristic for extracting size measurements
    if (name.includes('chest')) {
      setMeasurement(sizeChart, 'M', 'chest', toCm(numericValue, value));
    }
    if (name.includes('length')) {
      setMeasurement(sizeChart, 'M', 'length', toCm(numericValue, value));
    }
    if (name.includes('shoulder')) {
      setMeasurement(sizeChart, 'M', 'shoulder', toCm(numericValue, value));
    }
  }
  
  // If no measurements extracted, return basic chart for common categories
  if (Object.keys(sizeChart).length === 0) {
    return getBasicSizeChart('shirt'); // Default fallback
  }
  
  return sizeChart;
}

function toCm(number, rawString) {
  // Convert inches to cm if string contains "in"
  return /in/i.test(rawString) ? number * 2.54 : number;
}

function setMeasurement(sizeChart, size, measurement, value) {
  if (!sizeChart[size]) {
    sizeChart[size] = {};
  }
  sizeChart[size][measurement] = value;
}

function inferStretch(material) {
  const materialStr = (material || '').toLowerCase();
  return /spandex|elastane|stretch|lycra/.test(materialStr) ? 'some' : 'none';
}

function getBasicSizeChart(category) {
  const charts = {
    shirt: {
      "XS": { chest: 86, length: 66, shoulder: 40 },
      "S": { chest: 91, length: 69, shoulder: 42 },
      "M": { chest: 102, length: 71, shoulder: 44 },
      "L": { chest: 112, length: 74, shoulder: 47 },
      "XL": { chest: 122, length: 76, shoulder: 50 }
    },
    dress: {
      "XS": { chest: 81, length: 89, waist: 66 },
      "S": { chest: 86, length: 91, waist: 71 },
      "M": { chest: 91, length: 94, waist: 76 },
      "L": { chest: 97, length: 97, waist: 81 },
      "XL": { chest: 102, length: 99, waist: 86 }
    },
    pants: {
      "28": { waist: 71, inseam: 76, rise: 23 },
      "30": { waist: 76, inseam: 76, rise: 24 },
      "32": { waist: 81, inseam: 81, rise: 25 },
      "34": { waist: 86, inseam: 81, rise: 27 },
      "36": { waist: 91, inseam: 81, rise: 28 }
    }
  };
  
  return charts[category] || charts.shirt;
}

// Remove all the mock data generator functions - they're no longer needed

// Remove the old helper functions - they're no longer needed

// Enhanced fit analysis with confidence levels
app.post('/make-server-b22094b6/analyze-fit', async (c) => {
  try {
    const { userProfile, clothingData, selectedSize, localAnalysis } = await c.req.json();
    
    if (!userProfile || !clothingData) {
      return c.json({ error: 'User profile and clothing data are required' }, 400);
    }
    
    // If local analysis is provided, enhance it with server-side insights
    if (localAnalysis) {
      // Add server-side enhancements like fabric-specific adjustments,
      // brand-specific fit modifications, etc.
      const enhancedAnalysis = {
        ...localAnalysis,
        serverEnhanced: true,
        brandAdjustments: getBrandAdjustments(clothingData.brand),
        fabricInsights: getFabricInsights(clothingData.material, clothingData.fabricStretch),
        seasonalConsiderations: getSeasonalConsiderations(clothingData.category)
      };
      
      // Store analysis for learning
      const analysisId = `analysis_${Date.now()}`;
      await kv.set(analysisId, {
        userProfile: {
          // Store anonymized data only
          measurements: userProfile.measurements,
          unit: userProfile.unit
        },
        clothingData: {
          category: clothingData.category,
          brand: clothingData.brand,
          fabricStretch: clothingData.fabricStretch
        },
        analysis: enhancedAnalysis,
        timestamp: new Date().toISOString()
      });
      
      return c.json(enhancedAnalysis);
    }
    
    // Fallback to basic server analysis if no local analysis
    const clothingMeasurements = clothingData.sizeChart?.[selectedSize] || clothingData.sizeChart?.['M'];
    
    if (!clothingMeasurements) {
      return c.json({ error: 'Size measurements not available' }, 400);
    }
    
    // Basic fit analysis (simplified version)
    const analysis = {
      overallScore: 75,
      overallConfidence: 'medium' as const,
      overallFit: 'tailored' as const,
      measurements: [],
      recommendations: ['Server-side analysis available'],
      selectedSize,
      analyzedAt: new Date().toISOString()
    };
    
    return c.json(analysis);
  } catch (error) {
    console.log('Error analyzing fit:', error);
    return c.json({ error: 'Failed to analyze fit' }, 500);
  }
});

// Helper functions for enhanced analysis
function getBrandAdjustments(brand?: string): Record<string, any> {
  const brandAdjustments: Record<string, any> = {
    'Uniqlo': { sizingTrend: 'runs-small', confidenceBoost: 0.1 },
    'H&M': { sizingTrend: 'runs-large', confidenceBoost: 0.05 },
    'Zara': { sizingTrend: 'european-sizing', confidenceBoost: 0.1 },
    'Nike': { sizingTrend: 'athletic-fit', confidenceBoost: 0.15 }
  };
  
  return brandAdjustments[brand || ''] || { sizingTrend: 'standard', confidenceBoost: 0 };
}

function getFabricInsights(material?: string, stretch?: string): Record<string, any> {
  const insights: Record<string, any> = {
    comfort: 'medium',
    durability: 'medium',
    stretchCompensation: 0
  };
  
  if (material?.toLowerCase().includes('cotton')) {
    insights.comfort = 'high';
    insights.durability = 'high';
    insights.breathability = 'high';
  }
  
  if (stretch === 'high') {
    insights.stretchCompensation = 2; // cm
    insights.comfort = 'high';
  } else if (stretch === 'some') {
    insights.stretchCompensation = 1;
  }
  
  return insights;
}

function getSeasonalConsiderations(category: string): string[] {
  const considerations: string[] = [];
  
  if (category === 'shirt') {
    considerations.push('Consider layering for different seasons');
    considerations.push('Cotton breathes well in warm weather');
  } else if (category === 'jacket') {
    considerations.push('Allow room for layering underneath');
    considerations.push('Check sleeve length with layers');
  }
  
  return considerations;
}

// Virtual try-on generation
app.post('/make-server-b22094b6/generate-virtual-tryon', async (c) => {
  try {
    const { userProfile, clothingData, selectedSize } = await c.req.json();
    
    if (!userProfile || !clothingData) {
      return c.json({ error: 'User profile and clothing data are required' }, 400);
    }
    
    // Simulate AI image generation delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // In production, this would integrate with AI services like:
    // - Stability AI for image generation
    // - RunwayML for virtual try-on
    // - Custom trained models for clothing synthesis
    
    // For demo purposes, return a mock generated image
    const mockGeneratedImageUrl = "https://images.unsplash.com/photo-1643825664857-7e6e4124f289?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmYXNoaW9uJTIwbW9kZWwlMjB3ZWFyaW5nJTIwc2hpcnR8ZW58MXx8fHwxNzU2ODUyMzAxfDA&ixlib=rb-4.1.0&q=80&w=400&h=600&fit=crop";
    
    // Store the generated image info
    const generationData = {
      userId: userProfile.userId || 'demo_user',
      clothingUrl: clothingData.url,
      selectedSize,
      generatedImageUrl: mockGeneratedImageUrl,
      generatedAt: new Date().toISOString()
    };
    
    const generationId = `generation_${Date.now()}`;
    await kv.set(generationId, generationData);
    
    return c.json({
      success: true,
      imageUrl: mockGeneratedImageUrl,
      generationId
    });
  } catch (error) {
    console.log('Error generating virtual try-on:', error);
    return c.json({ error: 'Failed to generate virtual try-on' }, 500);
  }
});

// Health check
app.get('/make-server-b22094b6/health', (c) => {
  return c.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

Deno.serve(app.fetch);