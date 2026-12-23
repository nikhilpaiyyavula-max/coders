import { GoogleGenAI } from '@google/genai';

const TEXT_MODEL = 'gemini-helium';
const EMBEDDING_MODEL = 'gemini-embedding-2';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 5 && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI features.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const statusFromErr = (error as { status?: number })?.status;

  if (statusFromErr === 503 || raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'AI service is not configured yet. Please add a valid GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || statusFromErr === 403) {
    return {
      status: 403,
      message:
        'The configured Gemini API key was rejected. Please verify it in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || statusFromErr === 429) {
    return {
      status: 429,
      message:
        'AI rate limit or quota reached. Please wait a moment and try again, or check quota in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || statusFromErr === 404) {
    return {
      status: 502,
      message: 'The requested AI model endpoint was unavailable. Please retry shortly.',
    };
  }
  return {
    status: statusFromErr && statusFromErr >= 400 && statusFromErr < 600 ? statusFromErr : 500,
    message: raw.length > 0 && raw.length < 240 ? raw : 'AI request failed. Please try again.',
  };
}

export async function generateText(params: {
  prompt: string;
  systemInstruction?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<string> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: TEXT_MODEL,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: params.thinkingLevel
      ? { thinking_level: params.thinkingLevel }
      : undefined,
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI model returned an empty response. Please rephrase and try again.');
  }
  return text;
}

export async function generateJson<T>(params: {
  prompt: string;
  systemInstruction?: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: TEXT_MODEL,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: params.thinkingLevel
      ? { thinking_level: params.thinkingLevel }
      : undefined,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI model returned an empty structured response.');
  }
  try {
    return JSON.parse(rawText) as T;
  } catch {
    // Strip accidental markdown fences if any
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  }
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (!isGeminiConfigured() || texts.length === 0) return null;
  const ai = getGeminiClient();

  const vectors: number[][] = [];
  const batchSize = 20;
  for (let i = 0; i < texts.length; i += batchSize) {
    const slice = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: slice,
    });
    const list = result.embeddings ?? [];
    if (list.length !== slice.length) {
      throw new Error('Embedding response size mismatch.');
    }
    for (const item of list) {
      vectors.push(item.values ?? []);
    }
  }
  return vectors;
}

export async function embedSingleQuery(query: string): Promise<number[] | null> {
  const res = await embedTexts([query]);
  return res && res[0] ? res[0] : null;
}

export { TEXT_MODEL, EMBEDDING_MODEL };
