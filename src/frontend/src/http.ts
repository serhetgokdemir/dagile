export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

async function responseError(response: Response) {
  const { status } = response;
  if (status === 408 || status === 504) return new ApiError('İstek zaman aşımına uğradı.', status);
  if (status === 503) return new ApiError('Hizmet geçici olarak kullanılamıyor.', status);
  if (status >= 500) return new ApiError('Sunucuda bir hata oluştu.', status);

  if (response.headers.get('content-type')?.includes('application/problem+json')) {
    const problem = await response.json().catch(() => null);
    if (typeof problem?.detail === 'string' && problem.detail.trim()) {
      return new ApiError(problem.detail, status);
    }
  }

  const messages: Record<number, string> = {
    400: 'Gönderilen bilgileri kontrol et.',
    404: 'İstenen kayıt bulunamadı.',
    409: 'Veriler değişmiş. Güncel listeyi yükle.'
  };
  return new ApiError(messages[status] ?? 'İstek reddedildi.', status);
}

type RequestOptions = {
  signal?: AbortSignal;
  method?: 'POST' | 'PUT' | 'DELETE';
  body?: string;
  noContent?: boolean;
};

export async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  const timeout = AbortSignal.timeout(15_000);
  const signal = options?.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  try {
    const response = await fetch(path, {
      method: options?.method,
      body: options?.body,
      headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
      signal
    });

    if (!response.ok) throw await responseError(response);
    if (options?.noContent) {
      if (response.status !== 204) throw new ApiError('Sunucu beklenmeyen bir yanıt verdi.');
      return undefined as T;
    }

    const data = await response.json();
    if (data == null) throw new ApiError('Sunucu boş yanıt verdi.');
    return data;
  } catch (error) {
    if (options?.signal?.aborted || error instanceof ApiError) throw error;
    if (signal.aborted) throw new ApiError('İstek zaman aşımına uğradı.');
    if (error instanceof SyntaxError) throw new ApiError('Sunucu yanıtı okunamadı.');
    throw new ApiError('Sunucuya ulaşılamadı. Bağlantını kontrol et.');
  }
}

export function readError(error: unknown, context: string) {
  return error instanceof ApiError ? `${context} ${error.message}` : context;
}

export function writeError(error: unknown, uncertain: string) {
  if (error instanceof ApiError && error.status && error.status < 500 && error.status !== 408) {
    return error.message;
  }
  return readError(error, uncertain);
}
