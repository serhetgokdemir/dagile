import { describe, expect, it, vi } from 'vitest';
import { deleteAgendaNote, fetchTags } from '../src/api';
import { ApiError, writeError } from '../src/http';

describe('HTTP error handling', () => {
  it('does not expose a server exception from a problem response', async () => {
    const response = Response.json({ detail: 'private SQL error' }, {
      status: 500, headers: { 'Content-Type': 'application/problem+json' }
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response));

    await expect(fetchTags()).rejects.toMatchObject({ status: 500, message: 'Sunucuda bir hata oluştu.' });
  });

  it('uses a safe fallback when a proxy sends HTML instead of a problem response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<html>Proxy error</html>', { status: 404 })));

    await expect(fetchTags()).rejects.toMatchObject({ status: 404, message: 'İstenen kayıt bulunamadı.' });
  });

  it.each(['null', '<html>Proxy error</html>'])('rejects unusable success bodies (%s)', async body => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(body)));

    await expect(fetchTags()).rejects.toBeInstanceOf(ApiError);
  });

  it('handles a bodyless delete only when the API returns 204', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response('<html>Proxy error</html>')));

    await expect(deleteAgendaNote('a', 'v1')).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith('/api/notes/a?version=v1', expect.objectContaining({ method: 'DELETE' }));
    await expect(deleteAgendaNote('b', 'v2')).rejects.toBeInstanceOf(ApiError);
  });

  it('reports an expired request without waiting for a real timeout', async () => {
    const signal = AbortSignal.abort();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal);
    const fetch = vi.fn().mockRejectedValueOnce(signal.reason);
    vi.stubGlobal('fetch', fetch);

    await expect(fetchTags()).rejects.toThrow(/zaman aşımına/);
    expect(fetch).toHaveBeenCalledWith('/api/tags', expect.objectContaining({ signal }));
  });

  it.each([408, 500, 503, 504])('treats HTTP %i as an uncertain write outcome', status => {
    expect(writeError(new ApiError('Hata', status), 'Sonuç belirsiz.')).toContain('Sonuç belirsiz.');
  });
});
