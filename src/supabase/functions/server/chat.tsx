import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import OpenAI from "npm:openai@^4";

const app = new Hono();

// Middleware
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

app.use('*', logger(console.log));

// Create OpenAI client
const openai = new OpenAI({
  apiKey: Deno.env.get("OPENAI_API_KEY"),
});

// Rate limiting - simple in-memory store for demo
const rateLimitMap = new Map();
const RATE_LIMIT = 50; // 50 requests per day per IP
const RATE_WINDOW = 24 * 60 * 60 * 1000; // 24 hours

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const clientData = rateLimitMap.get(ip) || { count: 0, resetTime: now + RATE_WINDOW };
  
  if (now > clientData.resetTime) {
    // Reset the rate limit window
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW });
    return false;
  }
  
  if (clientData.count >= RATE_LIMIT) {
    return true;
  }
  
  rateLimitMap.set(ip, { count: clientData.count + 1, resetTime: clientData.resetTime });
  return false;
}

// Chat completion endpoint
app.post("/make-server-b22094b6/chat", async (c) => {
  try {
    const clientIP = c.req.header('x-forwarded-for') || 'unknown';
    
    if (isRateLimited(clientIP)) {
      return c.json({ error: 'Rate limit exceeded. Please try again tomorrow.' }, 429);
    }

    const body = await c.req.json().catch(() => ({}));
    const userPrompt: string = body.prompt ?? "Hello!";
    const systemPrompt: string = body.systemPrompt ?? "You are a helpful assistant for a virtual try-on app.";
    const maxTokens: number = body.maxTokens ?? 300;
    
    if (userPrompt.length > 2000) {
      return c.json({ error: 'Prompt too long. Maximum 2000 characters.' }, 400);
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: maxTokens,
      temperature: 0.7,
    });

    const responseText = completion.choices[0]?.message?.content ?? "";
    
    console.log('AI request processed:', {
      prompt_length: userPrompt.length,
      response_length: responseText.length,
      client_ip: clientIP
    });

    return c.json({ 
      text: responseText,
      usage: completion.usage
    });

  } catch (error) {
    console.log('AI chat error:', error);
    
    if (error.message?.includes('API key')) {
      return c.json({ error: 'AI service configuration error. Please check API key.' }, 500);
    }
    
    if (error.message?.includes('rate limit')) {
      return c.json({ error: 'AI service temporarily unavailable. Please try again later.' }, 503);
    }
    
    return c.json({ error: 'Failed to process AI request' }, 500);
  }
});

// Clothing analysis endpoint - specialized for fashion/fit analysis
app.post("/make-server-b22094b6/analyze-clothing", async (c) => {
  try {
    const clientIP = c.req.header('x-forwarded-for') || 'unknown';
    
    if (isRateLimited(clientIP)) {
      return c.json({ error: 'Rate limit exceeded. Please try again tomorrow.' }, 429);
    }

    const { clothingData, userMeasurements, analysisType = "fit" } = await c.req.json();
    
    if (!clothingData) {
      return c.json({ error: 'Clothing data is required' }, 400);
    }

    let systemPrompt = "";
    let userPrompt = "";

    switch (analysisType) {
      case "fit":
        systemPrompt = `You are a fashion fit expert analyzing how clothing will fit a person. Provide clear, actionable insights about fit, size recommendations, and styling tips. Be concise and helpful.`;
        userPrompt = `Analyze the fit for this clothing item:
Name: ${clothingData.name}
Brand: ${clothingData.brand || 'Unknown'}
Category: ${clothingData.category}
Material: ${clothingData.material || 'Not specified'}
Size Chart: ${JSON.stringify(clothingData.sizeChart || {})}
${userMeasurements ? `User measurements: ${JSON.stringify(userMeasurements)}` : ''}

Provide fit analysis including:
1. Recommended size
2. Expected fit (slim/tailored/relaxed/oversized)
3. Key fit considerations
4. Styling suggestions`;
        break;

      case "description":
        systemPrompt = `You are a fashion copywriter who creates engaging, accurate product descriptions. Focus on key features, benefits, and styling possibilities.`;
        userPrompt = `Create a polished product description for:
Name: ${clothingData.name}
Brand: ${clothingData.brand || 'Unknown'}
Category: ${clothingData.category}
Material: ${clothingData.material || 'Not specified'}
Original description: ${clothingData.description || 'None'}

Create a 2-3 sentence description highlighting key features and benefits.`;
        break;

      case "measurements":
        systemPrompt = `You are a clothing measurement expert. Help normalize and explain clothing measurements clearly.`;
        userPrompt = `Normalize these clothing measurements:
${JSON.stringify(clothingData.sizeChart || {})}

Provide:
1. Clear measurement explanations
2. Size recommendations based on body type
3. Any notable sizing characteristics`;
        break;

      default:
        return c.json({ error: 'Invalid analysis type' }, 400);
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 400,
      temperature: 0.3, // Lower temperature for more consistent analysis
    });

    const analysis = completion.choices[0]?.message?.content ?? "";
    
    console.log('Clothing analysis processed:', {
      type: analysisType,
      clothing: clothingData.name,
      client_ip: clientIP
    });

    return c.json({ 
      analysis,
      analysisType,
      processedAt: new Date().toISOString()
    });

  } catch (error) {
    console.log('Clothing analysis error:', error);
    return c.json({ error: 'Failed to analyze clothing' }, 500);
  }
});

Deno.serve(app.fetch);