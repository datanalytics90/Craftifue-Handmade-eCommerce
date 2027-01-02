import { afterEach, describe, expect, it, vi } from 'vitest';
import { askGemini } from '../lib/gemini';
import { aiChoice } from '../lib/assistant';
import { askOpenAi } from '../lib/openai';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const input = { model: 'gemini-3.8-flash', system: 'rules', schema: { type: 'object' }, turns: [{ role: 'user' as const, text: 'gift' }, { role: 'assistant' as const, text: 'sure' }, { role: 'user' as const, text: '' }], photo: { data: 'aGk=', type: 'image/png' } };
const reply = (finishReason: string, text: string) => Response.json({ candidates: [{ finishReason, content: { parts: [{ text: 'thinking', thought: true }, { text }] } }] });

describe('gemini', () => {
  it('sends the key in a header and the photo with the last turn', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const fetch = vi.fn().mockResolvedValue(reply('STOP', '{"answer":"ok"}'));
    vi.stubGlobal('fetch', fetch);
    expect(await askGemini(input)).toEqual({ answer: 'ok' });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
    expect(url).not.toContain('test-key');
    expect(init.headers['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(init.body);
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model', 'user']);
    expect(body.contents[2].parts[0].inlineData).toEqual({ mimeType: 'image/png', data: 'aGk=' });
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });
  it('gives nothing when the answer was cut off, and throws on an API error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply('MAX_TOKENS', '{"answ')));
    expect(await askGemini(input)).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('quota', { status: 429 })));
    await expect(askGemini(input)).rejects.toThrow('429');
  });
  it('picks the service from the saved keys and the model setting', () => {
    vi.stubEnv('GEMINI_API_KEY', 'g'); vi.stubEnv('OPENAI_API_KEY', 'o'); vi.stubEnv('ANTHROPIC_API_KEY', 'a');
    expect(aiChoice('')).toEqual({ provider: 'gemini', model: 'gemini-3.8-flash' });
    expect(aiChoice('gpt-6.2-sol')).toEqual({ provider: 'openai', model: 'gpt-6.2-sol' });
    expect(aiChoice('claude-opus-5-6')).toEqual({ provider: 'claude', model: 'claude-opus-5-6' });
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(aiChoice('')).toEqual({ provider: 'openai', model: 'gpt-6-luna' });
    expect(aiChoice('gemini-3.8-flash')).toEqual({ provider: 'openai', model: 'gpt-6-luna' });
  });
});

describe('openai', () => {
  it('also accepts the key names saved in Vercel', () => {
    vi.stubEnv('GEMINI_API_KEY', ''); vi.stubEnv('OPENAI_API_KEY', ''); vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('CHATGPT_API_TOKEN', 'c');
    expect(aiChoice('').provider).toBe('openai');
    vi.stubEnv('GEMINI_API_TOKEN', 'g');
    expect(aiChoice('').provider).toBe('gemini');
  });
  const done = (status: string, text: string) => Response.json({ status, output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] });
  it('sends the key in a header and does not ask OpenAI to store the chat', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    const fetch = vi.fn().mockResolvedValue(done('completed', '{"answer":"ok"}'));
    vi.stubGlobal('fetch', fetch);
    expect(await askOpenAi({ ...input, model: 'gpt-6-luna' })).toEqual({ answer: 'ok' });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(init.headers.authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body);
    expect(body.store).toBe(false);
    expect(body.input[2].content[0].image_url).toBe('data:image/png;base64,aGk=');
    expect(body.text.format.strict).toBe(true);
  });
  it('gives nothing when incomplete, and throws on an API error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(done('incomplete', '{"answ')));
    expect(await askOpenAi(input)).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('quota', { status: 429 })));
    await expect(askOpenAi(input)).rejects.toThrow('429');
  });
});
