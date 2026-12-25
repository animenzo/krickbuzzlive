import { env } from './env.js';

export function isLlmConfigured() {
  return Boolean(env.llm.apiKey && env.llm.baseUrl && env.llm.model);
}

/**
 * Strips optional markdown code fences (```json ... ```) from LLM JSON replies.
 */
export function extractJsonObject(text) {
  if (!text) return null;
  const trimmed = String(text).trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * NVIDIA NIM Cloud LLM Client (OpenAI-compatible REST API).
 * Endpoint: https://integrate.api.nvidia.com/v1/chat/completions
 * Model:    nvidia/nemotron-3.5-lightning-30b-a3b (configurable via LLM_MODEL)
 * Runs 100% in the cloud — zero local CPU usage.
 */
export async function callLlmChat({ messages, temperature = 0.2, maxTokens = 260, jsonMode = false }) {
  if (!isLlmConfigured()) {
    return null;
  }

  const doRequest = async (useJsonFormat) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.llm.timeoutMs);
    try {
      const body = {
        model: env.llm.model,
        messages,
        temperature,
        max_tokens: Math.max(maxTokens, 256),
      };
      // Disable slow reasoning scratchpad on NVIDIA Nemotron so commentary/moderation
      // return instant direct answers with non-null `message.content`.
      if (env.llm.model.includes('nemotron')) {
        body.chat_template_kwargs = { enable_thinking: false };
      }
      if (useJsonFormat) {
        body.response_format = { type: 'json_object' };
      }

      return await fetch(`${env.llm.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.llm.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await doRequest(jsonMode);

    // Retry cleanly without response_format if the chosen NVIDIA NIM endpoint rejects json_object
    if (jsonMode && res.status === 400) {
      res = await doRequest(false);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[llm:nvidia-nim] HTTP ${res.status}: ${errText.slice(0, 180)}`);
      return null;
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch (err) {
    console.warn(`[llm:nvidia-nim] call failed (${err.name === 'AbortError' ? 'timeout' : err.message})`);
    return null;
  }
}
