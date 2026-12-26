import { env } from './env.js';

// Sticky failover pool across comma-separated NVIDIA NIM API keys.
// Same model, temperature & prompts across every key -> 100% consistent AI output.
let activeKeyIndex = 0;
const keyCooldownUntil = new Map(); // keyIndex -> epoch ms

const RETRYABLE_STATUS = new Set([401, 402, 403, 408, 429]);

function getKeyPool() {
  return Array.isArray(env.llm.apiKeys) && env.llm.apiKeys.length > 0
    ? env.llm.apiKeys
    : env.llm.apiKey
    ? [env.llm.apiKey]
    : [];
}

export function isLlmConfigured() {
  return Boolean(getKeyPool().length > 0 && env.llm.baseUrl && env.llm.model);
}

export function getLlmPoolStatus() {
  const pool = getKeyPool();
  const now = Date.now();
  const cooled = pool.filter((_, idx) => (keyCooldownUntil.get(idx) || 0) > now).length;
  return {
    totalKeys: pool.length,
    activeKeySlot: pool.length > 0 ? activeKeyIndex + 1 : 0,
    availableKeys: Math.max(0, pool.length - cooled),
  };
}

function cooldownForStatus(status) {
  if (status === 401 || status === 403) return 10 * 60 * 1000; // 10 min for invalid/revoked key
  if (status === 402 || status === 429) return 60 * 1000; // 60 s for quota/rate-limit
  return 30 * 1000; // 30 s for transient 5xx / timeout / network error
}

function markCooldown(idx, ms, reason) {
  keyCooldownUntil.set(idx, Date.now() + ms);
  const total = getKeyPool().length;
  console.warn(`[llm:nvidia-nim] key #${idx + 1}/${total} cooling down ${Math.round(ms / 1000)}s (${reason})`);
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
 * NVIDIA NIM Cloud LLM Client with sticky multi-key failover.
 * Endpoint: https://integrate.api.nvidia.com/v1/chat/completions
 * Model:    nvidia/nemotron-3.5-lightning-30b-a3b (configurable via LLM_MODEL)
 * Runs 100% in the cloud — zero local CPU usage.
 */
export async function callLlmChat({ messages, temperature = 0.2, maxTokens = 260, jsonMode = false }) {
  const pool = getKeyPool();
  if (!isLlmConfigured()) {
    return null;
  }

  const doRequest = async (apiKey, useJsonFormat) => {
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
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  const now = Date.now();
  const total = pool.length;
  const startIdx = activeKeyIndex;

  for (let attempt = 0; attempt < total; attempt++) {
    const idx = (startIdx + attempt) % total;
    if ((keyCooldownUntil.get(idx) || 0) > now) {
      continue;
    }

    const apiKey = pool[idx];
    try {
      let res = await doRequest(apiKey, jsonMode);

      // Retry cleanly without response_format if the chosen NVIDIA NIM endpoint rejects json_object
      if (jsonMode && res.status === 400) {
        res = await doRequest(apiKey, false);
      }

      if (res.ok) {
        activeKeyIndex = idx; // stick with working key for consistent latency
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        return typeof content === 'string' && content.trim() ? content.trim() : null;
      }

      const errText = await res.text().catch(() => '');
      if (RETRYABLE_STATUS.has(res.status) || res.status >= 500) {
        markCooldown(idx, cooldownForStatus(res.status), `HTTP ${res.status}`);
        activeKeyIndex = (idx + 1) % total;
        continue;
      }

      console.warn(`[llm:nvidia-nim] key #${idx + 1}/${total} HTTP ${res.status}: ${errText.slice(0, 140)}`);
      return null;
    } catch (err) {
      const reason = err.name === 'AbortError' ? 'timeout' : err.message;
      markCooldown(idx, cooldownForStatus(500), reason);
      activeKeyIndex = (idx + 1) % total;
    }
  }

  return null;
}
