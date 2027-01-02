/** ChatGPT through OpenAI's Responses API. Returns the parsed JSON reply, or null when the response did not complete. */
export const OPENAI_MODEL = 'gpt-6-luna';

type Input = {
  model: string; system: string; schema: object;
  turns: { role: 'user' | 'assistant'; text: string }[];
  photo: { data: string; type: string } | null;
};

export async function askOpenAi<T>({ model, system, schema, turns, photo }: Input): Promise<T | null> {
  const input = turns.map((t, i) => (photo && i === turns.length - 1
    ? { role: t.role, content: [
      { type: 'input_image', detail: 'auto', image_url: `data:${photo.type};base64,${photo.data}` },
      { type: 'input_text', text: t.text || 'Find products in the catalogue that look like this photo.' },
    ] }
    : { role: t.role, content: t.text }));
  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', signal: AbortSignal.timeout(25_000),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY || process.env.CHATGPT_API_TOKEN}` },
    body: JSON.stringify({
      model, instructions: system, input, max_output_tokens: 4000, store: false,
      text: { format: { type: 'json_schema', name: 'reply', strict: true, schema } },
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = await res.json() as { status?: string; output?: { type: string; content?: { type: string; text?: string }[] }[] };
  if (data.status !== 'completed') return null;
  const text = (data.output ?? []).filter((o) => o.type === 'message').flatMap((o) => o.content ?? []).filter((c) => c.type === 'output_text').map((c) => c.text ?? '').join('');
  return text ? JSON.parse(text) as T : null;
}
