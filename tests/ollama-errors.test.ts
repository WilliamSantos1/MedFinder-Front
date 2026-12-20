import { describe, expect, it, vi } from 'vitest';
import { readConfig } from '../server/config.js';
import { createOllamaProvider } from '../server/ai/ollama.js';

const cfg = readConfig({ NODE_ENV: 'test', AI_PROVIDER: 'ollama' });
const data = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const show = () => data({ details: { format: 'gguf' }, capabilities: ['completion'] });
const input = { message: 'Relato de teste', history: [] };
const ok = { urgency: 'routine', specialty: null, questions: [], reply: 'Obrigado por contar.' };
const done = (content: unknown, reason?: string) =>
  data({
    done: true,
    done_reason: reason,
    message: { role: 'assistant', content: JSON.stringify(content) },
  });
describe('Falhas do Ollama com API ativa e fora do ar', () => {
  it.each([
    [400, 'invalid parameter', 'incompatible'],
    [404, 'not found', 'missing_model'],
    [429, 'too many requests', 'busy'],
    [503, 'overload', 'busy'],
    [500, 'out of memory', 'memory'],
    [500, 'unexpected error', 'http'],
  ] as const)('diferencia HTTP %d (%s)', async (status, message, code) => {
    const transport = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('/show') ? show() : data({ error: message + ' PRIVATE' }, status),
    );
    const result = createOllamaProvider(cfg, transport).generate(input);
    await expect(result).rejects.toMatchObject({ code });
    await expect(result).rejects.not.toThrow('PRIVATE');
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it('sinaliza conexão recusada ou tempo esgotado sem mandar uma segunda mensagem', async () => {
    for (const [error, code] of [
      [new Error('ECONNREFUSED'), 'offline'],
      [new DOMException('tempo', 'TimeoutError'), 'timeout'],
    ] as const) {
      const transport = vi.fn<typeof fetch>(async () => {
        throw error;
      });
      await expect(createOllamaProvider(cfg, transport).generate(input)).rejects.toMatchObject({
        code,
      });
      expect(transport).toHaveBeenCalledOnce();
    }
  });
  it('aceita uma conclusão válida sem done_reason, recusa geração parcial', async () => {
    await expect(
      createOllamaProvider(cfg, async (url) =>
        String(url).endsWith('/show') ? show() : done(ok),
      ).generate(input),
    ).resolves.toEqual(ok);
    await expect(
      createOllamaProvider(cfg, async (url) =>
        String(url).endsWith('/show') ? show() : done(ok, 'length'),
      ).generate(input),
    ).rejects.toMatchObject({ code: 'truncated' });
  });
  it('tenta recuperar JSON cortado uma única vez e aumenta apenas o limite da resposta', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(show())
      .mockResolvedValueOnce(done(ok, 'length'))
      .mockResolvedValueOnce(done(ok, 'stop'));
    expect(await createOllamaProvider(cfg, transport).generate(input)).toEqual(ok);
    expect(transport).toHaveBeenCalledTimes(3);
    const before = JSON.parse(String(transport.mock.calls[1][1]?.body));
    const after = JSON.parse(String(transport.mock.calls[2][1]?.body));
    expect(after.options.num_predict).toBeGreaterThan(before.options.num_predict);
    expect(after.messages[1]).toEqual(before.messages[1]);
  });
  it('recupera incompatibilidade explícita de think sem mudar para a nuvem', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(show())
      .mockResolvedValueOnce(data({ error: 'model does not support thinking' }, 400))
      .mockResolvedValueOnce(done(ok, 'stop'));
    expect(await createOllamaProvider(cfg, transport).generate(input)).toEqual(ok);
    expect(JSON.parse(String(transport.mock.calls[2][1]?.body))).not.toHaveProperty('think');
    expect(transport.mock.calls.every(([url]) => String(url).startsWith(cfg.OLLAMA_BASE_URL))).toBe(
      true,
    );
  });
  it('JSON fora do contrato não é confundido com conexão recusada', async () => {
    const transport = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('/show') ? show() : done({ invalid: true }, 'stop'),
    );
    await expect(createOllamaProvider(cfg, transport).generate(input)).rejects.toMatchObject({
      code: 'invalid_output',
    });
    expect(transport).toHaveBeenCalledTimes(3);
  });
});
