import { GoogleGenAI } from '@google/genai';

let cachedClient = null;
let cachedKey = null;
let quotaCooldownUntil = 0;

export const GEMINI_MODEL = 'gemini-helium';

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  if (Date.now() < quotaCooldownUntil) {
    return null;
  }

  if (cachedClient && cachedKey === apiKey) {
    return cachedClient;
  }

  cachedKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return cachedClient;
}

function recordIfQuotaError(err) {
  const msg = String(err?.message || '');
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Rate limit')) {
    quotaCooldownUntil = Date.now() + 5 * 60 * 1000; // 5-minute fast-fail cooldown
  }
}

export function isGeminiConfigured() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && Date.now() >= quotaCooldownUntil);
}

/**
 * Generates text using the Interactions API on server side.
 */
export async function generateGeminiText({ input, systemInstruction, thinkingLevel = 'minimal' }) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not available or in quota cooldown');
  }

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      store: false,
    });

    return interaction.output_text?.trim() || '';
  } catch (err) {
    recordIfQuotaError(err);
    throw err;
  }
}

/**
 * Generates structured JSON using the Interactions API.
 */
export async function generateGeminiJson({ input, systemInstruction, schema, thinkingLevel = 'minimal' }) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not available or in quota cooldown');
  }

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    return JSON.parse(raw);
  } catch (err) {
    recordIfQuotaError(err);
    throw err;
  }
}
