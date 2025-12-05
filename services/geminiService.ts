import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Lead, ProductContext, GeneratedContent, Prospect, MarketTrends, TrendItem, BusinessSolution } from "../types";

const getAiClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const generateNurturingSequence = async (
  lead: Lead,
  product: ProductContext,
  language: string = "Indonesian" // Added language parameter
): Promise<GeneratedContent[]> => {
  const ai = getAiClient();
  
  const systemInstruction = `
    You are a world-class copywriter and sales strategist. 
    Your goal is to create a highly personalized 7-day nurturing sequence for a specific lead.
    
    The sequence must include:
    1. 7 days of content (Email and WhatsApp mixed).
    2. Educational content relevant to the user's problem.
    3. Storytelling that resonates with their perception.
    4. Two elegant soft-selling messages.
    5. A limited-time offer reminder with a voucher.
    6. An autoresponder-style FAQ.

    IMPORTANT: 
    - Write ALL content in ${language}.
    - Use cultural nuances, slang, and etiquette appropriate for ${language} speakers.
    - Tone: Professional, empathetic, persuasive, yet not pushy.
  `;

  const prompt = `
    Product Context:
    Name: ${product.name}
    Description: ${product.description}
    Audience: ${product.targetAudience}
    Price: ${product.price}

    Lead Data:
    Name: ${lead.name}
    Pain Point: ${lead.responses.problem}
    Motivation (Why they clicked): ${lead.responses.trigger}
    Perception: ${lead.responses.perception}

    Target Language: ${language}

    Generate a 7-day sequence.
  `;

  const responseSchema: Schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        day: { type: Type.INTEGER, description: "Day number (1-7)" },
        type: { type: Type.STRING, enum: ["EMAIL", "WHATSAPP"], description: "Channel type" },
        category: { 
          type: Type.STRING, 
          enum: ["Nurturing", "Education", "Storytelling", "Softsell", "Promo", "FAQ"],
          description: "Purpose of the message"
        },
        subject: { type: Type.STRING, description: "Email subject line (empty if WhatsApp)" },
        content: { type: Type.STRING, description: "The actual message body text" }
      },
      required: ["day", "type", "category", "content"]
    }
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    if (response.text) {
      return JSON.parse(response.text) as GeneratedContent[];
    }
    return [];
  } catch (error) {
    console.error("Error generating sequence:", error);
    throw error;
  }
};

export const analyzeLeadStatus = async (lead: Lead, history: string[]): Promise<string> => {
    const ai = getAiClient();
    const prompt = `
      Lead: ${lead.name}
      Current Status: ${lead.status}
      Interaction History: ${JSON.stringify(history)}
      
      Based on the history, suggest the next best action and whether the status should change. 
      Keep it brief (under 50 words).
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt
        });
        return response.text || "No recommendation available.";
    } catch (e) {
        return "Could not generate recommendation.";
    }
}

/**
 * Searches for potential prospects using Google Search Grounding.
 * Note: responseSchema is NOT allowed with googleSearch, so we parse JSON text manually.
 */
export const findProspectsWithGrounding = async (
  keyword: string, 
  country: string, 
  city: string
): Promise<{prospects: Prospect[], sources: any[]}> => {
    const ai = getAiClient();
    
    const prompt = `
      Find 5-7 real businesses or professionals that match the keyword: "${keyword}" located in ${city}, ${country}.
      Use Google Search to find up-to-date information.
      
      For each result, extract:
      - Business Name
      - Industry/Niche
      - Short Description
      - Website URL (if available)
      - Potential Contact Info (Phone or public Email if visible on search)
      
      IMPORTANT: Return the result as a strict JSON array of objects. 
      Do not include markdown formatting like \`\`\`json. Just the raw JSON string.
      
      JSON Structure per object:
      {
        "name": "string",
        "industry": "string",
        "description": "string",
        "website": "string",
        "contact_info": "string",
        "location": "string"
      }
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }]
            }
        });

        const jsonText = response.text?.replace(/```json|```/g, '').trim() || '[]';
        const prospects = JSON.parse(jsonText) as Prospect[];
        
        // Extract grounding sources
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

        return { prospects, sources };
    } catch (error) {
        console.error("Radar Scan Error:", error);
        throw error;
    }
};

/**
 * NEW: Analyzes market demand using the "Pain -> Hope -> Vehicle" framework.
 */
export const analyzeMarketDemand = async (query: string): Promise<{text: string, sources: any[]}> => {
    const ai = getAiClient();

    const prompt = `
      Act as an expert Market Strategist & Psychologist.
      
      You are analyzing the market for: "${query}" in Indonesia.
      
      FRAMEWORK: "The Golden Bridge"
      1. PAIN (Hell): What specifically are people suffering from? What are their complaints on Social Media?
      2. HOPE (Heaven): What is the ideal state they dream of?
      3. VEHICLE (Solution): What product/service can bridge them from Pain to Hope?

      TASKS:
      - Use Google Search to find real social media discussions (Twitter/X, TikTok, Quora, Reddit Indonesia, Facebook).
      - Find real quotes of complaints or wishes.
      - Analyze the supply vs demand gap.

      OUTPUT FORMAT (Markdown):
      
      ## PHASE 1: THE PAIN (NERAKA) 
      - **Specific Complaints:** List 5 real problems people face regarding "${query}".
      - **Real Social Signals:** Quote 2-3 sentiments found online (e.g., "Susah banget cari yang...").
      - **Emotional Trigger:** What emotion drives this pain? (Fear, Shame, Frustration?)

      ## PHASE 2: THE HOPE (SURGA)
      - **The Dream:** What does the "perfect situation" look like for them?
      - **Keywords of Desire:** What words do they use when searching for a solution? (e.g. "Cepat", "Murah", "Otomatis")

      ## PHASE 3: THE VEHICLE (SOLUSI BISNIS)
      - **Gap Analysis:** Why are current solutions failing?
      - **Product Idea:** Propose a specific product/service that solves the Pain and delivers the Hope.
      - **Unique Angle:** How should this be marketed? (e.g. "Don't sell the drill, sell the hole").

      ## EXECUTION STRATEGY
      - **Target Audience:** Who feels this pain the most?
      - **Pricing:** Estimated acceptable range in IDR.
      - **Marketing Hook:** A catchy headline for an ad.

      Verification Tips: Where to check this data (e.g., specific Google Trends keywords).
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }]
            }
        });

        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        return { text: response.text || "No analysis generated.", sources };

    } catch (e) {
        console.error("Demand Hunter Error", e);
        throw e;
    }
};

/**
 * Gets daily market trends (Top 5) for Products, Services, Complaints, and Wishes.
 */
export const getDailyMarketTrends = async (): Promise<MarketTrends> => {
    const ai = getAiClient();
    const prompt = `
        Act as a Market Analyst for Indonesia. 
        Scan real-time data from Google Search, Social Media, and News.
        Identify the TOP 5 hottest trends right now in these 4 categories:

        1. Barang Terlaris (Best Selling Products)
        2. Jasa Terlaris (Best Selling Services)
        3. Keluhan (Pain Points/Viral Complaints)
        4. Impian (Wishes/What people are asking for)

        For each item, provide:
        - Title
        - Region (e.g., Nationwide, Jakarta, Bali)
        - Volume (e.g., "High", "Viral")
        - Insight (One short sentence why)
        - Source Tip (How to verify, e.g., "Check TikTok Trends")

        IMPORTANT:
        - Return ONLY raw JSON. No markdown code blocks, no introductory text.
        - Structure:
        {
            "products": [{title, region, volume, insight, source_tip}, ...],
            "services": [...],
            "complaints": [...],
            "wishes": [...]
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }]
            }
        });

        const text = response.text || "";
        // Sanitize JSON input
        const cleanJson = text.replace(/```json|```/g, '').trim();

        if (cleanJson) {
            return JSON.parse(cleanJson) as MarketTrends;
        }
        throw new Error("Empty response");
    } catch (e) {
        console.error("Market Trends Error", e);
        throw e;
    }
};

/**
 * Fetches an extended list of 20 items for a specific category.
 */
export const getExtendedTrendList = async (categoryName: string): Promise<TrendItem[]> => {
    const ai = getAiClient();
    const prompt = `
        List the TOP 20 "${categoryName}" in Indonesia right now based on real-time market data.
        
        Return STRICT JSON array:
        [
            {
                "title": "Item Name",
                "region": "Location",
                "volume": "Demand Level",
                "insight": "Why it is trending",
                "source_tip": "Source"
            },
            ... 20 items
        ]
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }],
                // responseMimeType is not allowed when using the googleSearch tool.
            }
        });

        if (response.text) {
            // Sanitize input to ensure valid JSON parsing
            const cleanJson = response.text.replace(/```json|```/g, '').trim();
            return JSON.parse(cleanJson) as TrendItem[];
        }
        return [];
    } catch (e) {
        console.error("Extended List Error", e);
        throw e;
    }
};

/**
 * Generates a comprehensive Business Solution based on a trend item.
 */
export const generateBusinessSolution = async (trend: TrendItem): Promise<BusinessSolution> => {
    const ai = getAiClient();
    const prompt = `
        Act as a Senior Business Architect.
        Design a complete business solution for this market trend:
        
        Trend: ${trend.title}
        Insight: ${trend.insight}
        Region: ${trend.region}

        Create a "Vehicle" (Business) that bridges the customer's Pain to their Hope.

        Return STRICT JSON:
        {
            "productName": "Catchy Brand Name",
            "concept": "The core concept of the product/service",
            "targetMarket": "Specific audience description",
            "usp": "Unique Selling Proposition (Why this wins)",
            "pricingStrategy": "Recommended price point and model (Subscription/One-time)",
            "marketingAngle": "The psychological hook (Pain -> Hope)"
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });

        if (response.text) {
            return JSON.parse(response.text) as BusinessSolution;
        }
        throw new Error("Failed to generate solution");
    } catch (e) {
        console.error("Business Solution Error", e);
        throw e;
    }
};

export const generateProductVariations = async (base64Image: string, category: string): Promise<string[]> => {
    const ai = getAiClient();
    const catLower = category.toLowerCase();
    
    // Determine prompts based on category
    let prompts = [];
    
    // FASHION Logic
    if (['baju', 'kaos', 'kemeja', 'dress', 'shirt', 'jacket', 'hoodie', 'fashion'].some(k => catLower.includes(k))) {
        prompts = [
            "Show this clothing item worn by a realistic Indonesian female model, professional studio lighting, neutral background.",
            "Show this clothing item worn by a realistic Indonesian male model, casual lifestyle setting, high quality.",
            "Show this clothing item worn by a realistic Indonesian female model, side angle pose, fashion lookbook style."
        ];
    } 
    // FOOD Logic
    else if (['makanan', 'minuman', 'food', 'drink', 'snack', 'kopi', 'coffee'].some(k => catLower.includes(k))) {
        prompts = [
            "Professional food photography of this item, appetizing plating, warm lighting, bokeh background.",
            "Commercial advertisement style shot of this food/drink, fresh ingredients around it, dynamic angle.",
            "Minimalist high-end menu photo of this item, clean white background, sharp details."
        ];
    } 
    // GENERAL Logic
    else {
        prompts = [
            "Professional product photography, studio lighting, white background, high resolution.",
            "Lifestyle product shot, placed on a wooden table with relevant props, cozy atmosphere.",
            "Creative product shot with dramatic lighting and reflection, commercial quality."
        ];
    }

    try {
        // Parallel requests for speed
        const promises = prompts.map(prompt => 
            ai.models.generateContent({
                model: "gemini-2.5-flash-image",
                contents: [
                    { inlineData: { mimeType: "image/jpeg", data: base64Image.split(',')[1] } },
                    { text: prompt }
                ]
            })
        );

        const responses = await Promise.all(promises);
        
        const images: string[] = [];
        responses.forEach(res => {
            if (res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
                images.push(`data:image/jpeg;base64,${res.candidates[0].content.parts[0].inlineData.data}`);
            }
        });
        
        return images;
    } catch (e) {
        console.error("Variation Error", e);
        throw e;
    }
};

export const generateProductVideo = async (
    base64Image: string, 
    prompt: string,
    aspectRatio: '16:9' | '9:16'
): Promise<Blob | null> => {
    const ai = getAiClient();
    
    // Auto-detect MIME type from Base64 header
    let mimeType = 'image/jpeg';
    if (base64Image.startsWith('data:image/png')) {
        mimeType = 'image/png';
    } else if (base64Image.startsWith('data:image/webp')) {
        mimeType = 'image/webp';
    }

    // Extract raw base64 string
    const imageBytes = base64Image.split(',')[1];

    try {
        // Step 1: Start Generation
        let operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            image: {
                imageBytes: imageBytes,
                mimeType: mimeType, 
            },
            prompt: prompt,
            config: {
                numberOfVideos: 1,
                aspectRatio: aspectRatio,
            }
        });

        // Step 2: Poll for Completion
        console.log("Veo Operation Started...");
        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
            console.log("Polling Veo status...");
            operation = await ai.operations.getVideosOperation({ operation: operation });
        }

        // Step 3: Fetch Result
        const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (videoUri) {
             // Must append API Key to download
             const downloadUrl = `${videoUri}&key=${process.env.API_KEY}`;
             const res = await fetch(downloadUrl);
             const blob = await res.blob();
             return blob;
        }
        
        return null;
    } catch (error) {
        console.error("Veo Video Generation Failed:", error);
        throw error;
    }
};