// Centralized access to Vite environment variables
// Note: Only variables prefixed with VITE_ are exposed to the client.

export type EnvironmentConfig = {
  alphaVantageApiKey?: string
  openaiApiKey?: string
}

export const ENV: EnvironmentConfig = {
  alphaVantageApiKey: (import.meta as any).env?.VITE_ALPHA_VANTAGE_API_KEY,
  openaiApiKey: (import.meta as any).env?.VITE_OPENAI_API_KEY,
}

