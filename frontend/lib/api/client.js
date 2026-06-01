export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export async function apiClient(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  
  const defaultOptions = {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  };

  if (options.body && typeof options.body !== "string") {
    defaultOptions.body = JSON.stringify(options.body);
  }

  // Include credentials for cookies
  defaultOptions.credentials = "include";

  const response = await fetch(url, defaultOptions);
  
  if (response.status === 204) {
    return { success: true };
  }

  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.message || "An error occurred");
  }

  return data;
}
