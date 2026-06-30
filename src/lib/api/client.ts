export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function getApiError(json: ApiResponse<unknown>): string {
  return json.error?.message ?? "Request failed";
}

export async function parseApiResponse<T>(res: Response): Promise<T> {
  const json = (await res.json()) as ApiResponse<T>;

  if (!res.ok || !json.success) {
    throw new Error(getApiError(json));
  }

  return json.data as T;
}
