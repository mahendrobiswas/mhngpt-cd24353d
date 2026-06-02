// ============================================================================
// MHN GPT — API Configuration
// ----------------------------------------------------------------------------
// Swap API_BASE_URL with your public URL (ngrok / VPS / domain) when ready.
// The endpoint is expected to accept GET /ai?prompt=<text> and return text.
// ============================================================================

export const API_BASE_URL = "http://10.249.248.203:5000";

export const buildAiUrl = (prompt: string) =>
  `${API_BASE_URL}/ai?prompt=${encodeURIComponent(prompt)}`;
