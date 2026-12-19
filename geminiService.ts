import { GoogleGenAI } from "@google/genai";

export const MODEL_CHAIN = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
] as const;

function getAiClient(): GoogleGenAI {
  const apiKey =
    (import.meta as unknown as { env?: Record<string, string | undefined> })
      ?.env?.VITE_GEMINI_API_KEY || "";

  if (!apiKey) {
    throw new Error("Missing VITE_GEMINI_API_KEY environment variable.");
  }

  return new GoogleGenAI({ apiKey });
}

function extractJsonObject(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }

  return candidate;
}

export async function generateWithFallback(prompt: string): Promise<string> {
  const ai = getAiClient();
  let lastError: unknown;

  for (const model of MODEL_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      if (response.text) {
        return response.text;
      }
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini models in MODEL_CHAIN failed.");
}

export async function generateJsonWithFallback<T>(prompt: string): Promise<T> {
  const raw = await generateWithFallback(
    `${prompt}\n\nRespond strictly with valid JSON.`
  );
  const jsonText = extractJsonObject(raw);
  return JSON.parse(jsonText) as T;
}
