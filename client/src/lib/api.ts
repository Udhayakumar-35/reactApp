import { ApiError, handleLocalRequest, TOKEN_KEY } from './localBackend';

export { TOKEN_KEY };

const api = {
  get: <T = unknown>(url: string, _config?: unknown) => handleLocalRequest<T>('GET', url),
  post: <T = unknown>(url: string, data?: unknown, _config?: unknown) =>
    handleLocalRequest<T>('POST', url, data),
  put: <T = unknown>(url: string, data?: unknown, _config?: unknown) =>
    handleLocalRequest<T>('PUT', url, data),
  patch: <T = unknown>(url: string, data?: unknown, _config?: unknown) =>
    handleLocalRequest<T>('PATCH', url, data),
  delete: <T = unknown>(url: string, _config?: unknown) => handleLocalRequest<T>('DELETE', url),
};

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    return err.response.data.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export default api;
