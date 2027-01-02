/** Google Gemini through its REST API. Returns the parsed JSON reply, or null when Gemini stopped for any reason but a normal finish. */
export const GEMINI_MODEL = 'gemini-3.8-flash';

type Input = {
  model: string; system: string; schema: object;
  turns: { role: 'user' | 'assistant'; text: string }[];
  photo: { data: string; type: string } | null;
};

export async function askGemini<T>({ model, system, schema, turns, photo }: Input): Promise<T | null> {
  const contents = turns.map((t, i) => {
    const withPhoto = photo && i === turns.length - 1;
    const text = t.text || (withPhoto ? 'Find products in the catalogue that look like this photo.' : '');
    return { role: t.role === 'assistant' ? 'model' : 'user', parts: [...(withPhoto ? [{ inlineData: { mimeType: photo.type, data: photo.data } }] : []), { text }] };
  });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(25_000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': (process.env.GEMINI_API_KEY || process.env.GEMINI_API_TOKEN)! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] }, contents,
      generationConfig: { maxOutputTokens: 4000, responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel: 'LOW' } },
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  const first = (await res.json() as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }).candidates?.[0];
  if (first?.finishReason !== 'STOP') return null;
  const text = (first.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  return text ? JSON.parse(text) as T : null;
}
