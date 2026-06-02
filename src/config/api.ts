// ============================================================================
// MHN GPT — API Configuration
// ----------------------------------------------------------------------------
// Calls the in-app server route /api/ai which proxies to Groq (llama-3.3-70b).
// To use an external Flask backend instead, set API_BASE_URL to its origin
// (e.g. "https://your-ngrok.ngrok.io") — it must expose GET /ai?prompt=...
// ============================================================================

export const API_BASE_URL = "/api";

export const buildAiUrl = (prompt: string) =>
  `${API_BASE_URL}/ai?prompt=${encodeURIComponent(prompt)}`;
