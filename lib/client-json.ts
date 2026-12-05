export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function requestJson<T>(url: string, options: RequestInit, fallback: string): Promise<T> {
  const response = await fetch(url, options).catch(() => { throw new ApiError(fallback, 0); });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new ApiError(typeof data?.error === "string" ? data.error : fallback, response.status);
  }
  return data as T;
}
