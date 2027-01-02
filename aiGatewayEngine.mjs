import crypto from 'node:crypto';

export const PROVIDER_PRESETS = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter Multi-Model',
    sub: 'รองรับ 200+ โมเดล + ZDR Header',
    protocol: 'openai_compatible',
    isBuiltin: true,
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    supportsZdrHeader: true,
    noTrainingPolicyUrl: 'https://openrouter.ai/docs/features/privacy-and-logging',
    apiKeyPortalUrl: 'https://openrouter.ai/keys',
    portalLabel: 'รับ API Key จาก OpenRouter',
    keyPlaceholder: 'sk-or-v1-xxxxxxxxxxxxxxxx...\nsk-or-v1-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'google/gemini-3.8-flash',
      standard: 'google/gemini-helium',
      reasoning: 'google/gemini-4-neon'
    },
    defaultModelList: [
      'google/gemini-3.8-flash',
      'google/gemini-4-neon',
      'google/gemini-helium',
      'google/gemini-4-argon',
      'google/gemma-4-31b-it:free',
      'moonshotai/kimi-k3.1-pro',
      'deepseek/deepseek-v4.1-flash',
      'deepseek/deepseek-v4-pro',
      'qwen/qwen4-max',
      'z-ai/glm-5.4',
      'z-ai/glm-5.3'
    ]
  },
  openai: {
    id: 'openai',
    label: 'OpenAI API Direct',
    sub: 'GPT-6 Luna / Sol / Astra',
    protocol: 'openai_compatible',
    isBuiltin: true,
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://openai.com/enterprise-privacy/',
    apiKeyPortalUrl: 'https://platform.openai.com/api-keys',
    portalLabel: 'รับ API Key จาก OpenAI',
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx...\nsk-proj-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gpt-6-luna',
      standard: 'gpt-6.2-sol',
      reasoning: 'gpt-6.3-astra'
    },
    defaultModelList: [
      'gpt-6-luna',
      'gpt-6.1-sol',
      'gpt-6.2-sol',
      'gpt-6.2-astra',
      'gpt-6.3-astra',
      'text-embedding-3-small'
    ]
  },
  anthropic: {
    id: 'anthropic',
    label: 'Claude AI (Anthropic Direct)',
    sub: 'Claude 5.5 / 5.6 (Messages API)',
    protocol: 'anthropic',
    isBuiltin: true,
    baseUrl: 'https://api.anthropic.com/v1/messages',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://www.anthropic.com/legal/privacy',
    apiKeyPortalUrl: 'https://console.anthropic.com/settings/keys',
    portalLabel: 'รับ API Key จาก Anthropic Console',
    keyPlaceholder: 'sk-ant-api03-xxxxxxxxxxxxxxxx...\nsk-ant-api03-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'claude-haiku-5-5',
      standard: 'claude-sonnet-5-6',
      reasoning: 'claude-opus-5-6'
    },
    defaultModelList: [
      'claude-haiku-5-5',
      'claude-sonnet-5-6',
      'claude-opus-5-6',
      'claude-fable-5-2'
    ]
  },
  google_gemini: {
    id: 'google_gemini',
    label: 'Google Gemini API',
    sub: 'Gemini 3.8 / Gemini 4 (Paid ZDR)',
    protocol: 'openai_compatible',
    isBuiltin: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://ai.google.dev/gemini-api/terms',
    apiKeyPortalUrl: 'https://aistudio.google.com/apikey',
    portalLabel: 'รับ API Key จาก Google AI Studio',
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxx...\nAIzaSyyyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gemini-3.8-flash',
      standard: 'gemini-helium',
      reasoning: 'gemini-4-neon'
    },
    defaultModelList: [
      'gemini-3.8-flash',
      'gemini-helium',
      'gemini-4-neon',
      'gemini-4-argon',
      'gemini-4-carbon',
      'gemini-4-hydrogen',
      'text-embedding-004'
    ]
  },
  custom_api_gateway: {
    id: 'custom_api_gateway',
    label: 'API Gateway (กำหนดเอง / องค์กร)',
    sub: 'เช่น https://llm.addpay.in.th/v1',
    protocol: 'openai_compatible',
    isBuiltin: true,
    baseUrl: 'https://llm.addpay.in.th/v1',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: '',
    apiKeyPortalUrl: '',
    portalLabel: '',
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gemma-4-31b-it',
      standard: 'gemini-helium',
      reasoning: 'gemini-4-neon'
    },
    defaultModelList: [
      'gemma-4-31b-it',
      'gemini-3.8-flash',
      'gemini-helium',
      'gemini-4-neon',
      'gpt-6.2-sol',
      'claude-sonnet-5-6',
      'embeded'
    ]
  }
};

const PROVIDER_IDS = Object.keys(PROVIDER_PRESETS);

const LEGACY_DEFAULT_TIER_MODELS = new Set([
  'google/gemini-2.0-flash-001',
  'openai/gpt-4o-mini',
  'openai/gpt-3.5-turbo',
  'anthropic/claude-3.5-sonnet',
  'gpt-4o-mini',
  'gpt-4o',
  'o3-mini',
  'claude-haiku-4-5',
  'claude-sonnet-4-5',
  'claude-opus-4-1',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-2.5-pro'
]);

const LEGACY_PROVIDER_MODEL_LISTS = {
  openrouter: new Set([
    'google/gemini-2.0-flash-001',
    'google/gemini-2.5-flash',
    'google/gemini-2.5-pro',
    'openai/gpt-4o-mini',
    'openai/gpt-4o',
    'anthropic/claude-3.5-haiku',
    'anthropic/claude-3.5-sonnet',
    'deepseek/deepseek-chat',
    'google/gemma-4-31b-it:free'
  ]),
  openai: new Set([
    'gpt-4o-mini',
    'gpt-4.1-mini',
    'gpt-4o',
    'gpt-4.1',
    'o3-mini',
    'o4-mini',
    'text-embedding-3-small'
  ]),
  anthropic: new Set([
    'claude-haiku-4-5',
    'claude-sonnet-4-5',
    'claude-opus-4-1',
    'claude-3-5-haiku-latest',
    'claude-3-5-sonnet-latest'
  ]),
  google_gemini: new Set([
    'gemini-2.0-flash',
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.0-flash-lite',
    'text-embedding-004'
  ]),
  custom_api_gateway: new Set([
    'gemma-4-31b-it',
    'gpt-4o-mini',
    'gpt-4o',
    'claude-sonnet-4-5',
    'qwen3-32b',
    'embeded'
  ])
};

function normalizeModelList(rawList, fallbackList = []) {
  if (!Array.isArray(rawList)) return [...fallbackList];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const clean = String(item || '').trim().slice(0, 160);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 100) break;
  }
  return out.length > 0 ? out : [...fallbackList];
}

function sanitizeProviderId(raw = '') {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 48);
}

function cloneBuiltinPreset(pid) {
  const b = PROVIDER_PRESETS[pid];
  return {
    ...b,
    isBuiltin: true,
    protocol: b.protocol === 'anthropic' ? 'anthropic' : 'openai_compatible',
    defaultModels: { ...(b.defaultModels || { fast: '', standard: '', reasoning: '' }) },
    defaultModelList: [...(b.defaultModelList || [])]
  };
}

function normalizeProviderRegistry(raw = null) {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  if (!Array.isArray(list) || list.length === 0) {
    return PROVIDER_IDS.map((pid) => cloneBuiltinPreset(pid));
  }
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const id = sanitizeProviderId(item.id);
    if (!id || id.length < 2 || seen.has(id)) continue;
    seen.add(id);

    if (PROVIDER_PRESETS[id]) {
      const b = cloneBuiltinPreset(id);
      const customLabel = typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 80) : b.label;
      const customSub = typeof item.sub === 'string' && item.sub.trim() ? item.sub.trim().slice(0, 140) : b.sub;
      const customBaseUrl = typeof item.baseUrl === 'string' && item.baseUrl.trim() ? item.baseUrl.trim().slice(0, 300) : b.baseUrl;
      out.push({
        ...b,
        label: customLabel,
        sub: customSub,
        baseUrl: customBaseUrl,
        isBuiltin: true
      });
    } else {
      const protocol = item.protocol === 'anthropic' ? 'anthropic' : 'openai_compatible';
      const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 80) : id;
      const sub =
        typeof item.sub === 'string' && item.sub.trim()
          ? item.sub.trim().slice(0, 140)
          : protocol === 'anthropic'
            ? 'Anthropic Messages Custom Provider'
            : 'OpenAI-Compatible Custom Provider';
      const baseUrl = typeof item.baseUrl === 'string' ? item.baseUrl.trim().slice(0, 300) : '';
      if (!baseUrl) continue;
      const defaultModelList = Array.isArray(item.defaultModelList)
        ? normalizeModelList(item.defaultModelList, [])
        : [];
      const firstChat = defaultModelList.find((m) => !isLikelyEmbeddingModel(m)) || defaultModelList[0] || '';
      const rawDefs = item.defaultModels && typeof item.defaultModels === 'object' ? item.defaultModels : {};
      const defaultModels = {
        fast: String(rawDefs.fast || firstChat || '').trim().slice(0, 160),
        standard: String(rawDefs.standard || firstChat || '').trim().slice(0, 160),
        reasoning: String(rawDefs.reasoning || firstChat || '').trim().slice(0, 160)
      };
      out.push({
        id,
        label,
        sub,
        baseUrl,
        protocol,
        supportsZdrHeader: false,
        noTrainingPolicyUrl: '',
        apiKeyPortalUrl: '',
        portalLabel: '',
        keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
        isBuiltin: false,
        defaultModels,
        defaultModelList
      });
    }
    if (out.length >= 30) break;
  }
  return out.length > 0 ? out : PROVIDER_IDS.map((pid) => cloneBuiltinPreset(pid));
}

function resolvePresetForRequest(cfg, provider = '', rawBaseUrl = '', rawProtocol = '') {
  const cleanId = sanitizeProviderId(provider);
  if (cleanId && cfg?.presets?.[cleanId]) {
    return cfg.presets[cleanId];
  }
  if (cleanId && PROVIDER_PRESETS[cleanId]) {
    return cloneBuiltinPreset(cleanId);
  }
  if (cleanId && String(rawBaseUrl || '').trim()) {
    const protocol = rawProtocol === 'anthropic' ? 'anthropic' : 'openai_compatible';
    return {
      id: cleanId,
      label: String(provider || cleanId).trim(),
      sub: protocol === 'anthropic' ? 'Anthropic Messages Custom Provider' : 'OpenAI-Compatible Custom Provider',
      baseUrl: String(rawBaseUrl).trim(),
      protocol,
      supportsZdrHeader: false,
      noTrainingPolicyUrl: '',
      apiKeyPortalUrl: '',
      portalLabel: '',
      keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
      isBuiltin: false,
      defaultModels: { fast: '', standard: '', reasoning: '' },
      defaultModelList: []
    };
  }
  return cfg?.presets?.[cfg?.activeProvider] || cfg?.providerRegistry?.[0] || cloneBuiltinPreset('openrouter');
}

function isLikelyEmbeddingModel(modelId = '') {
  return /(embed|embedding|bge-|e5-|nomic-embed|text-embedding|jina-embeddings)/i.test(String(modelId || ''));
}

export const DEFAULT_AI_TASK_ROUTING = {
  unstructured_ingest: { tier: 'standard', customModel: '' },
  synergy_dashboard: { tier: 'reasoning', customModel: '' },
  project_grant: { tier: 'standard', customModel: '' },
  report_copilot: { tier: 'standard', customModel: '' },
  socialeye_nlp: { tier: 'fast', customModel: '' },
  agentic_ai: { tier: 'reasoning', customModel: '' }
};

const AI_TASK_KEYS = Object.keys(DEFAULT_AI_TASK_ROUTING);
const VALID_MODEL_TIERS = new Set(['fast', 'standard', 'reasoning']);

function normalizeTaskRouting(raw = null) {
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = {};
    }
  }
  const out = {};
  for (const key of AI_TASK_KEYS) {
    const def = DEFAULT_AI_TASK_ROUTING[key];
    const incoming = obj && typeof obj === 'object' ? obj[key] : null;
    const tierRaw = String(incoming?.tier || def.tier).trim().toLowerCase();
    const tier = VALID_MODEL_TIERS.has(tierRaw) ? tierRaw : def.tier;
    const customModel = String(incoming?.customModel || '').trim().slice(0, 140);
    out[key] = { tier, customModel };
  }
  return out;
}

export function toSocialEyeBaseEndpoint(rawUrl = '') {
  let u = String(rawUrl || '').trim();
  if (!u) return '';
  u = u.replace(/\/+$/, '');
  u = u.replace(/\/chat\/completions$/i, '');
  u = u.replace(/\/messages$/i, '');
  return u.replace(/\/+$/, '');
}

export function resolveChatEndpoint(providerId, rawBaseUrl = '', protocol = '') {
  const preset = PROVIDER_PRESETS[providerId] || null;
  let u = String(rawBaseUrl || '').trim() || preset?.baseUrl || PROVIDER_PRESETS.openrouter.baseUrl;
  if (!u) return PROVIDER_PRESETS.openrouter.baseUrl;
  u = u.replace(/\/+$/, '');
  const isAnthropic = protocol === 'anthropic' || providerId === 'anthropic';
  if (isAnthropic) {
    if (u.endsWith('/messages')) return u;
    if (u.endsWith('/v1')) return `${u}/messages`;
    return `${u}/v1/messages`;
  }
  if (u.endsWith('/chat/completions')) return u;
  if (u.endsWith('/v1') || u.endsWith('/openai') || u.endsWith('/v1beta/openai')) {
    return `${u}/chat/completions`;
  }
  return u;
}

function normalizeAnthropicMessages(messages = []) {
  const systemParts = [];
  const out = [];
  for (const m of Array.isArray(messages) ? messages : []) {
    const role = String(m?.role || 'user').toLowerCase();
    const content =
      typeof m?.content === 'string'
        ? m.content
        : Array.isArray(m?.content)
          ? m.content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('\n')
          : String(m?.content ?? '');
    if (role === 'system') {
      if (content.trim()) systemParts.push(content.trim());
    } else if (role === 'assistant') {
      out.push({ role: 'assistant', content: content || ' ' });
    } else {
      out.push({ role: 'user', content: content || ' ' });
    }
  }
  if (out.length === 0) {
    out.push({ role: 'user', content: 'ping' });
  }
  return { system: systemParts.join('\n\n'), messages: out };
}

function normalizeAnthropicResponseToOpenAi(raw = {}, fallbackModel = '') {
  const contentBlocks = Array.isArray(raw?.content) ? raw.content : [];
  const text = contentBlocks
    .filter((b) => !b?.type || b.type === 'text')
    .map((b) => b?.text || '')
    .join('');
  const pt = Number(raw?.usage?.input_tokens || 0);
  const ct = Number(raw?.usage?.output_tokens || 0);
  return {
    id: raw?.id || `msg_${Date.now()}`,
    object: 'chat.completion',
    model: raw?.model || fallbackModel,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: text },
        finish_reason: raw?.stop_reason === 'max_tokens' ? 'length' : 'stop'
      }
    ],
    usage: {
      prompt_tokens: pt,
      completion_tokens: ct,
      total_tokens: pt + ct
    }
  };
}

async function callProviderHttp({
  providerId,
  protocol = '',
  endpointUrl,
  apiKey,
  model,
  messages,
  temperature = 0.2,
  maxTokens = 1800,
  timeoutMs = 45000,
  plugins = undefined,
  responseFormat = undefined,
  tools = undefined,
  toolChoice = undefined,
  feature = 'MDC AI Gateway',
  enforceNoTraining = true,
  zdrEnabled = true
}) {
  const safeTimeout = Math.max(8000, Math.min(120000, Number(timeoutMs) || 45000));
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), safeTimeout);

  try {
    const isAnthropic = protocol === 'anthropic' || providerId === 'anthropic';
    if (isAnthropic) {
      const headers = {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01'
      };
      if (apiKey) headers['x-api-key'] = apiKey;

      const norm = normalizeAnthropicMessages(messages);
      const bodyObj = {
        model,
        max_tokens: Math.max(1, Number(maxTokens) || 1024),
        temperature,
        messages: norm.messages
      };
      if (norm.system) bodyObj.system = norm.system;

      const resp = await fetch(endpointUrl, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(bodyObj)
      });
      clearTimeout(timeoutId);
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return { ok: false, status: resp.status, error: errText.slice(0, 400) || `HTTP ${resp.status}` };
      }
      const rawJson = await resp.json();
      return {
        ok: true,
        status: 200,
        data: normalizeAnthropicResponseToOpenAi(rawJson, model)
      };
    }

    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
    if (providerId === 'openrouter') {
      headers['HTTP-Referer'] = 'https://synergy.addpay.in.th';
      headers['X-Title'] = feature;
    }

    const payload = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens
    };
    if (responseFormat) payload.response_format = responseFormat;
    if (Array.isArray(tools) && tools.length > 0) {
      payload.tools = tools;
      if (toolChoice) payload.tool_choice = toolChoice;
    }
    if (providerId === 'openrouter' && Array.isArray(plugins) && plugins.length > 0) {
      payload.plugins = plugins;
    }
    if (providerId === 'openrouter' && enforceNoTraining) {
      payload.provider = {
        data_collection: 'deny',
        ...(zdrEnabled ? { zdr: true } : {})
      };
    }

    let resp = await fetch(endpointUrl, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify(payload)
    });

    // If ZDR strict routing had no matching endpoint on OpenRouter, retry once without zdr=true while KEEPING data_collection='deny'
    if (!resp.ok && providerId === 'openrouter' && resp.status === 404 && payload.provider?.zdr) {
      payload.provider = { data_collection: 'deny' };
      resp = await fetch(endpointUrl, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(payload)
      });
    }

    clearTimeout(timeoutId);
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return { ok: false, status: resp.status, error: errText.slice(0, 400) || `HTTP ${resp.status}` };
    }
    const data = await resp.json();
    return { ok: true, status: 200, data };
  } catch (err) {
    clearTimeout(timeoutId);
    const msg = err?.name === 'AbortError' ? `Timeout (${Math.round(safeTimeout / 1000)}s)` : String(err?.message || err);
    return { ok: false, status: 504, error: msg };
  }
}

export const AI_GOVERNANCE_DDL_PG = `
  CREATE TABLE IF NOT EXISTS ai_provider_config (
    id TEXT PRIMARY KEY,
    active_provider TEXT NOT NULL DEFAULT 'openrouter',
    base_url TEXT DEFAULT 'https://openrouter.ai/api/v1/chat/completions',
    api_keys_pool TEXT DEFAULT '',
    provider_keys_json TEXT DEFAULT '{}',
    provider_urls_json TEXT DEFAULT '{}',
    provider_models_json TEXT DEFAULT '{}',
    provider_registry_json TEXT DEFAULT '[]',
    task_routing_json TEXT DEFAULT '{}',
    azure_deployment TEXT DEFAULT '',
    azure_api_version TEXT DEFAULT '2024-08-01-preview',
    fast_model TEXT NOT NULL DEFAULT 'google/gemini-3.8-flash',
    standard_model TEXT NOT NULL DEFAULT 'google/gemini-helium',
    reasoning_model TEXT NOT NULL DEFAULT 'google/gemini-4-neon',
    enforce_no_training INTEGER NOT NULL DEFAULT 1,
    zdr_enabled INTEGER NOT NULL DEFAULT 1,
    cache_enabled INTEGER NOT NULL DEFAULT 1,
    cache_ttl_seconds INTEGER NOT NULL DEFAULT 3600,
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    description TEXT DEFAULT '',
    system_prompt TEXT NOT NULL,
    model_tier TEXT NOT NULL DEFAULT 'standard',
    allowed_tools_json TEXT NOT NULL DEFAULT '[]',
    allowed_datasets_json TEXT NOT NULL DEFAULT '["*"]',
    require_hitl INTEGER NOT NULL DEFAULT 1,
    sensitivity_level TEXT NOT NULL DEFAULT 'medium',
    schedule_cron TEXT DEFAULT '',
    max_steps INTEGER NOT NULL DEFAULT 4,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT DEFAULT 'system'
  );

  CREATE TABLE IF NOT EXISTS ai_agent_workflows (
    task_key TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 0,
    graph_json TEXT NOT NULL DEFAULT '{}',
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    trace_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    agent_name TEXT DEFAULT '',
    trigger_type TEXT NOT NULL DEFAULT 'manual',
    actor_id TEXT DEFAULT 'admin',
    goal_prompt TEXT NOT NULL,
    plan_json TEXT DEFAULT '[]',
    tool_calls_json TEXT DEFAULT '[]',
    reasoning_steps_json TEXT DEFAULT '[]',
    data_sources_json TEXT DEFAULT '[]',
    final_output_json TEXT DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'completed',
    hitl_item_id TEXT DEFAULT '',
    model_used TEXT DEFAULT '',
    provider_used TEXT DEFAULT '',
    prompt_tokens INTEGER DEFAULT 0,
    completion_tokens INTEGER DEFAULT 0,
    cache_hit INTEGER DEFAULT 0,
    no_training_enforced INTEGER DEFAULT 1,
    duration_ms INTEGER DEFAULT 0,
    error_message TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_agent_runs_created ON agent_runs (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_agent_runs_agent ON agent_runs (agent_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS hitl_approval_queue (
    id TEXT PRIMARY KEY,
    run_id TEXT DEFAULT '',
    trace_id TEXT DEFAULT '',
    agent_id TEXT NOT NULL,
    agent_name TEXT DEFAULT '',
    task_type TEXT NOT NULL DEFAULT 'analysis_publish',
    sensitivity_level TEXT NOT NULL DEFAULT 'high',
    title TEXT NOT NULL,
    target_scope TEXT DEFAULT 'public_dashboard',
    ai_output_json TEXT NOT NULL DEFAULT '{}',
    edited_output_json TEXT DEFAULT NULL,
    reasoning_summary TEXT DEFAULT '',
    data_sources_json TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'pending_approval',
    submitted_by TEXT DEFAULT 'agentic_ai',
    reviewer_id TEXT DEFAULT '',
    reviewer_name TEXT DEFAULT '',
    reviewer_notes TEXT DEFAULT '',
    reviewed_at TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_hitl_status_created ON hitl_approval_queue (status, created_at DESC);

  CREATE TABLE IF NOT EXISTS ai_token_budgets (
    month_key TEXT PRIMARY KEY,
    monthly_token_limit BIGINT NOT NULL DEFAULT 30000000,
    alert_threshold_pct INTEGER NOT NULL DEFAULT 80,
    per_user_rpm_limit INTEGER NOT NULL DEFAULT 20,
    per_user_hourly_token_limit INTEGER NOT NULL DEFAULT 250000,
    assumptions_json TEXT NOT NULL DEFAULT '{}',
    alert_80_sent_at TEXT DEFAULT '',
    forecast_15d_alert_sent_at TEXT DEFAULT '',
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_response_cache (
    cache_key TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    response_json TEXT NOT NULL,
    prompt_tokens INTEGER DEFAULT 0,
    completion_tokens INTEGER DEFAULT 0,
    tokens_saved BIGINT DEFAULT 0,
    hit_count INTEGER DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_cache_expires ON ai_response_cache (expires_at);

  CREATE TABLE IF NOT EXISTS nlp_social_signals (
    id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL DEFAULT 'complaint',
    source_name TEXT DEFAULT '',
    source_url TEXT DEFAULT '',
    province TEXT DEFAULT 'ภาพรวมประเทศ',
    virtue_dimension TEXT DEFAULT 'สุจริต',
    raw_text TEXT NOT NULL,
    summary_th TEXT DEFAULT '',
    sentiment TEXT NOT NULL DEFAULT 'neutral',
    sentiment_score REAL DEFAULT 0.5,
    severity_level INTEGER NOT NULL DEFAULT 2,
    satisfaction_score REAL DEFAULT 60,
    keywords_json TEXT DEFAULT '[]',
    reasoning_text TEXT DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'approved',
    hitl_item_id TEXT DEFAULT '',
    agent_run_id TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_nlp_signals_created ON nlp_social_signals (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_nlp_signals_sentiment ON nlp_social_signals (sentiment, severity_level);
`;

export const AI_GOVERNANCE_DDL_SQLITE = AI_GOVERNANCE_DDL_PG.replace(/\bBIGINT\b/g, 'INTEGER');

export const DEFAULT_TOKEN_ASSUMPTIONS = {
  estimatedMonthlyUsers: 1200,
  avgRequestsPerUserPerMonth: 8,
  avgPromptTokensPerRequest: 1800,
  avgCompletionTokensPerRequest: 900,
  scheduledAgentRunsPerMonth: 180,
  safetyBufferPercent: 20,
  primaryModels: 'Gemini 2.0 Flash (Fast), GPT-4o-mini (Standard), Claude 3.5 Sonnet (Reasoning)',
  estimatedCostNote: 'อยู่ภายใต้ความรับผิดชอบของผู้ให้บริการตลอดระยะเวลาโครงการ'
};

function currentMonthKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function maskKey(k = '') {
  const s = String(k || '').trim();
  if (!s) return '';
  if (s.length <= 12) return s.slice(0, 4) + '***';
  return `${s.slice(0, 8)}...${s.slice(-4)}`;
}

function parseKeyPool(raw = '') {
  return String(raw || '')
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().replace(/^Bearer\s+/i, '').trim())
    .filter(Boolean);
}

export function inferTaskKeyFromFeature(feature = '') {
  const f = String(feature || '').toLowerCase();
  if (!f || f.includes('diagnostic') || f.includes('key pool') || f.includes('recommender') || f.includes('agentic ai:') || f.includes('workflow:')) {
    return '';
  }
  if (f.includes('unstructured') || f.includes('table') || f.includes('แปลงไฟล์')) return 'unstructured_ingest';
  if (f.includes('synergy') || f.includes('dashboard') || f.includes('blueprint')) return 'synergy_dashboard';
  if (f.includes('hackathon') || f.includes('grant') || f.includes('proposal') || f.includes('project') || f.includes('โครงการ') || f.includes('ขอทุน')) return 'project_grant';
  if (f.includes('report') || f.includes('copilot') || f.includes('chart') || f.includes('slide') || f.includes('รายงาน')) return 'report_copilot';
  if (f.includes('socialeye') || f.includes('nlp') || f.includes('sentiment')) return 'socialeye_nlp';
  return '';
}

export function createAiGatewayEngine({
  getPgPool,
  sqliteDb,
  platformLogEngine,
  sendAdminAlertNotification,
  onSyncLegacyAiConfig,
  onSyncSocialEyeAiConfig,
  getWorkflowRunner
}) {
  const isPg = () => Boolean(typeof getPgPool === 'function' && getPgPool());

  // Per-user sliding-window rate limiter state (in-memory)
  const userRpmWindows = new Map(); // actorId -> number[] (timestamps ms within 60s)
  const userHourlyTokens = new Map(); // actorId -> Array<{ ts: number, tokens: number }>
  let keyRotationIdx = 0;

  async function dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      return (await pg.query(pgSql, pgParams)).rows;
    }
    return sqliteDb.prepare(sqliteSql).all(...sqliteParams);
  }

  async function dbQueryOne(pgSql, pgParams, sqliteSql, sqliteParams) {
    const rows = await dbQueryAll(pgSql, pgParams, sqliteSql, sqliteParams);
    return rows[0] || null;
  }

  async function dbExec(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      await pg.query(pgSql, pgParams);
      return;
    }
    sqliteDb.prepare(sqliteSql).run(...sqliteParams);
  }

  async function seedDefaults() {
    const now = new Date().toISOString();
    const mKey = currentMonthKey();

    // Try to seed OpenRouter key and model from existing pilot_ai_config if present
    let existingKeys = '';
    let existingModel = 'google/gemini-helium';
    try {
      const legacy = await dbQueryOne(
        "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        [],
        "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        []
      );
      if (legacy?.api_key) existingKeys = String(legacy.api_key);
      if (legacy?.model && String(legacy.model).trim() && !LEGACY_DEFAULT_TIER_MODELS.has(String(legacy.model).trim())) {
        existingModel = String(legacy.model).trim();
      }
    } catch {}

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', $1,
         'google/gemini-3.8-flash', $2, 'google/gemini-4-neon',
         1, 1, 1, 3600, 'system', $3)
       ON CONFLICT (id) DO NOTHING`,
      [existingKeys, existingModel, now],
      `INSERT OR IGNORE INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', ?,
         'google/gemini-3.8-flash', ?, 'google/gemini-4-neon',
         1, 1, 1, 3600, 'system', ?)`,
      [existingKeys, existingModel, now]
    );

    await dbExec(
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES ($1, 30000000, 80, 20, 250000, $2, 'system', $3)
       ON CONFLICT (month_key) DO NOTHING`,
      [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now],
      `INSERT OR IGNORE INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES (?, 30000000, 80, 20, 250000, ?, 'system', ?)`,
      [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now]
    );
  }

  async function getProviderConfig(includeRawKeys = false) {
    let row = await dbQueryOne(
      "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
      [],
      "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
      []
    );
    if (!row) {
      await seedDefaults();
      row = await dbQueryOne(
        "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
        [],
        "SELECT * FROM ai_provider_config WHERE id = 'default' LIMIT 1",
        []
      );
    }

    // Fallback to legacy pilot_ai_config key pool if ai_provider_config has empty keys
    let keyPoolRaw = row?.api_keys_pool || '';
    if (!keyPoolRaw.trim()) {
      try {
        const legacy = await dbQueryOne(
          "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          [],
          "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          []
        );
        if (legacy?.api_key) keyPoolRaw = String(legacy.api_key);
      } catch {}
    }

    const providerRegistry = normalizeProviderRegistry(row?.provider_registry_json);
    const registryMap = new Map(providerRegistry.map((p) => [p.id, p]));
    const rawProvider = sanitizeProviderId(row?.active_provider || 'openrouter');
    const activeProvider = registryMap.has(rawProvider) ? rawProvider : providerRegistry[0].id;

    let storedKeysMap = {};
    let storedUrlsMap = {};
    let storedModelsMap = {};
    try {
      if (row?.provider_keys_json) {
        const parsed = JSON.parse(row.provider_keys_json);
        if (parsed && typeof parsed === 'object') storedKeysMap = parsed;
      }
    } catch {}
    try {
      if (row?.provider_urls_json) {
        const parsed = JSON.parse(row.provider_urls_json);
        if (parsed && typeof parsed === 'object') storedUrlsMap = parsed;
      }
    } catch {}
    try {
      if (row?.provider_models_json) {
        const parsed = JSON.parse(row.provider_models_json);
        if (parsed && typeof parsed === 'object') storedModelsMap = parsed;
      }
    } catch {}

    // Fallback to legacy api_keys_pool / pilot_ai_config for openrouter / active provider
    let legacyKeyPoolRaw = row?.api_keys_pool || '';
    if (!legacyKeyPoolRaw.trim()) {
      try {
        const legacy = await dbQueryOne(
          "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          [],
          "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
          []
        );
        if (legacy?.api_key) legacyKeyPoolRaw = String(legacy.api_key);
      } catch {}
    }

    const providerRawKeys = {};
    const providerKeyPools = {};
    const providerBaseUrls = {};
    const providerModels = {};

    for (const preset of providerRegistry) {
      const pid = preset.id;
      let rawForPid = typeof storedKeysMap[pid] === 'string' ? storedKeysMap[pid] : '';
      if (!rawForPid.trim() && pid === activeProvider && legacyKeyPoolRaw.trim()) {
        rawForPid = legacyKeyPoolRaw;
      } else if (!rawForPid.trim() && pid === 'openrouter' && row?.active_provider !== 'azure_openai' && legacyKeyPoolRaw.trim() && !storedKeysMap.openrouter) {
        rawForPid = legacyKeyPoolRaw;
      }
      const list = parseKeyPool(rawForPid);
      providerRawKeys[pid] = list;
      providerKeyPools[pid] = {
        keyCount: list.length,
        maskedKeys: list.map((k, idx) => ({ slot: idx + 1, masked: maskKey(k) }))
      };
      const savedUrl = typeof storedUrlsMap[pid] === 'string' ? storedUrlsMap[pid].trim() : '';
      providerBaseUrls[pid] =
        savedUrl || (pid === activeProvider && row?.base_url ? String(row.base_url).trim() : '') || preset.baseUrl;
      const defaultList = preset.defaultModelList || [];
      const legacySet = LEGACY_PROVIDER_MODEL_LISTS[pid];
      if (Array.isArray(storedModelsMap[pid])) {
        if (storedModelsMap[pid].length === 0) {
          providerModels[pid] = [];
        } else {
          const rawSavedList = normalizeModelList(storedModelsMap[pid], defaultList);
          if (legacySet) {
            const newSet = new Set(defaultList);
            const hasLegacyItem = rawSavedList.some((m) => legacySet.has(m));
            const hasNewOnlyItem = rawSavedList.some((m) => newSet.has(m) && !legacySet.has(m));
            if (hasLegacyItem && !hasNewOnlyItem) {
              const userCustomExtras = rawSavedList.filter((m) => !legacySet.has(m));
              providerModels[pid] = normalizeModelList([...defaultList, ...userCustomExtras], defaultList);
            } else {
              providerModels[pid] = rawSavedList;
            }
          } else {
            providerModels[pid] = rawSavedList;
          }
        }
      } else {
        providerModels[pid] = [...defaultList];
      }
    }

    const activePreset = registryMap.get(activeProvider) || providerRegistry[0];
    const presets = Object.fromEntries(providerRegistry.map((p) => [p.id, p]));
    const keys = providerRawKeys[activeProvider] || [];
    const activeBaseUrl = providerBaseUrls[activeProvider] || activePreset.baseUrl;
    const activeDefaultModels = activePreset.defaultModels || { fast: '', standard: '', reasoning: '' };
    const resolvedFastModel =
      row?.fast_model && !LEGACY_DEFAULT_TIER_MODELS.has(String(row.fast_model).trim())
        ? String(row.fast_model).trim()
        : activeDefaultModels.fast;
    const resolvedStandardModel =
      row?.standard_model && !LEGACY_DEFAULT_TIER_MODELS.has(String(row.standard_model).trim())
        ? String(row.standard_model).trim()
        : activeDefaultModels.standard;
    const resolvedReasoningModel =
      row?.reasoning_model && !LEGACY_DEFAULT_TIER_MODELS.has(String(row.reasoning_model).trim())
        ? String(row.reasoning_model).trim()
        : activeDefaultModels.reasoning;

    const out = {
      id: 'default',
      activeProvider,
      baseUrl: activeBaseUrl,
      azureDeployment: row?.azure_deployment || '',
      azureApiVersion: row?.azure_api_version || '2024-08-01-preview',
      fastModel: resolvedFastModel,
      standardModel: resolvedStandardModel,
      reasoningModel: resolvedReasoningModel,
      enforceNoTraining: Boolean(row?.enforce_no_training ?? 1),
      zdrEnabled: Boolean(row?.zdr_enabled ?? 1),
      cacheEnabled: Boolean(row?.cache_enabled ?? 1),
      cacheTtlSeconds: Number(row?.cache_ttl_seconds ?? 3600),
      keyCount: keys.length,
      maskedKeys: keys.map((k, idx) => ({ slot: idx + 1, masked: maskKey(k) })),
      providerKeyPools,
      providerBaseUrls,
      providerModels,
      providerRegistry,
      taskRouting: normalizeTaskRouting(row?.task_routing_json),
      updatedBy: row?.updated_by || 'system',
      updatedAt: row?.updated_at || '',
      presets,
      builtinPresets: PROVIDER_PRESETS
    };
    if (includeRawKeys) {
      out._rawKeys = keys;
      out._providerRawKeys = providerRawKeys;
    }
    return out;
  }

  async function saveProviderConfig(body = {}, actorId = 'admin') {
    const current = await getProviderConfig(true);
    const now = new Date().toISOString();
    const nextRegistry =
      Array.isArray(body.providerRegistry) && body.providerRegistry.length > 0
        ? normalizeProviderRegistry(body.providerRegistry)
        : current.providerRegistry;
    const nextRegistryMap = new Map(nextRegistry.map((p) => [p.id, p]));
    const requestedActive = sanitizeProviderId(body.activeProvider || '');
    const activeProvider =
      requestedActive && nextRegistryMap.has(requestedActive)
        ? requestedActive
        : nextRegistryMap.has(current.activeProvider)
          ? current.activeProvider
          : nextRegistry[0].id;
    const preset = nextRegistryMap.get(activeProvider) || nextRegistry[0];
    const baseUrl =
      typeof body.baseUrl === 'string' && body.baseUrl.trim()
        ? body.baseUrl.trim()
        : (current.providerBaseUrls?.[activeProvider] || preset.baseUrl);

    const nextKeysMap = {};
    const nextUrlsMap = {};
    const nextModelsMap = {};
    for (const p of nextRegistry) {
      const pid = p.id;
      nextKeysMap[pid] = (current._providerRawKeys?.[pid] || []).join('\n');
      nextUrlsMap[pid] = current.providerBaseUrls?.[pid] || p.baseUrl;
      nextModelsMap[pid] = Array.isArray(current.providerModels?.[pid])
        ? [...current.providerModels[pid]]
        : [...(p.defaultModelList || [])];
    }

    if (body.providerModels && typeof body.providerModels === 'object') {
      for (const p of nextRegistry) {
        const pid = p.id;
        if (Array.isArray(body.providerModels[pid])) {
          const seen = new Set();
          const cleaned = [];
          for (const item of body.providerModels[pid]) {
            const m = String(item || '').trim().slice(0, 160);
            if (!m || seen.has(m)) continue;
            seen.add(m);
            cleaned.push(m);
            if (cleaned.length >= 100) break;
          }
          nextModelsMap[pid] = cleaned;
        }
      }
    }

    if (body.providerKeysPools && typeof body.providerKeysPools === 'object') {
      for (const p of nextRegistry) {
        const pid = p.id;
        const val = body.providerKeysPools[pid];
        if (typeof val === 'string' && val.trim()) {
          nextKeysMap[pid] = parseKeyPool(val).join('\n');
        }
      }
    }
    if (typeof body.apiKeysPool === 'string' && body.apiKeysPool.trim()) {
      nextKeysMap[activeProvider] = parseKeyPool(body.apiKeysPool).join('\n');
    }

    if (body.providerBaseUrls && typeof body.providerBaseUrls === 'object') {
      for (const p of nextRegistry) {
        const pid = p.id;
        const u = body.providerBaseUrls[pid];
        if (typeof u === 'string' && u.trim()) {
          nextUrlsMap[pid] = u.trim();
        }
      }
    }
    nextUrlsMap[activeProvider] = baseUrl;

    const activePoolStr = nextKeysMap[activeProvider] || '';
    const fastModel = String(body.fastModel || current.fastModel || '').trim();
    const standardModel = String(body.standardModel || current.standardModel || '').trim();
    const reasoningModel = String(body.reasoningModel || current.reasoningModel || '').trim();
    const azureDeployment = String(body.azureDeployment ?? current.azureDeployment).trim();
    const azureApiVersion = String(body.azureApiVersion ?? current.azureApiVersion).trim();
    const enforceNoTraining = body.enforceNoTraining !== undefined ? (body.enforceNoTraining ? 1 : 0) : (current.enforceNoTraining ? 1 : 0);
    const zdrEnabled = body.zdrEnabled !== undefined ? (body.zdrEnabled ? 1 : 0) : (current.zdrEnabled ? 1 : 0);
    const cacheEnabled = body.cacheEnabled !== undefined ? (body.cacheEnabled ? 1 : 0) : (current.cacheEnabled ? 1 : 0);
    const cacheTtlSeconds = Math.max(60, Math.min(86400 * 7, Number(body.cacheTtlSeconds ?? current.cacheTtlSeconds) || 3600));

    const providerKeysJson = JSON.stringify(nextKeysMap);
    const providerUrlsJson = JSON.stringify(nextUrlsMap);
    const providerModelsJson = JSON.stringify(nextModelsMap);
    const providerRegistryJson = JSON.stringify(nextRegistry);
    const nextTaskRouting = normalizeTaskRouting(
      body.taskRouting && typeof body.taskRouting === 'object' ? body.taskRouting : current.taskRouting
    );
    const taskRoutingJson = JSON.stringify(nextTaskRouting);

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, provider_keys_json, provider_urls_json,
         provider_models_json, provider_registry_json, task_routing_json, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
       ON CONFLICT (id) DO UPDATE SET
         active_provider = EXCLUDED.active_provider,
         base_url = EXCLUDED.base_url,
         api_keys_pool = EXCLUDED.api_keys_pool,
         provider_keys_json = EXCLUDED.provider_keys_json,
         provider_urls_json = EXCLUDED.provider_urls_json,
         provider_models_json = EXCLUDED.provider_models_json,
         provider_registry_json = EXCLUDED.provider_registry_json,
         task_routing_json = EXCLUDED.task_routing_json,
         azure_deployment = EXCLUDED.azure_deployment,
         azure_api_version = EXCLUDED.azure_api_version,
         fast_model = EXCLUDED.fast_model,
         standard_model = EXCLUDED.standard_model,
         reasoning_model = EXCLUDED.reasoning_model,
         enforce_no_training = EXCLUDED.enforce_no_training,
         zdr_enabled = EXCLUDED.zdr_enabled,
         cache_enabled = EXCLUDED.cache_enabled,
         cache_ttl_seconds = EXCLUDED.cache_ttl_seconds,
         updated_by = EXCLUDED.updated_by,
         updated_at = EXCLUDED.updated_at`,
      [
        activeProvider, baseUrl, activePoolStr, providerKeysJson, providerUrlsJson,
        providerModelsJson, providerRegistryJson, taskRoutingJson, azureDeployment, azureApiVersion,
        fastModel, standardModel, reasoningModel, enforceNoTraining, zdrEnabled,
        cacheEnabled, cacheTtlSeconds, actorId, now
      ],
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, provider_keys_json, provider_urls_json,
         provider_models_json, provider_registry_json, task_routing_json, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active_provider = excluded.active_provider,
         base_url = excluded.base_url,
         api_keys_pool = excluded.api_keys_pool,
         provider_keys_json = excluded.provider_keys_json,
         provider_urls_json = excluded.provider_urls_json,
         provider_models_json = excluded.provider_models_json,
         provider_registry_json = excluded.provider_registry_json,
         task_routing_json = excluded.task_routing_json,
         azure_deployment = excluded.azure_deployment,
         azure_api_version = excluded.azure_api_version,
         fast_model = excluded.fast_model,
         standard_model = excluded.standard_model,
         reasoning_model = excluded.reasoning_model,
         enforce_no_training = excluded.enforce_no_training,
         zdr_enabled = excluded.zdr_enabled,
         cache_enabled = excluded.cache_enabled,
         cache_ttl_seconds = excluded.cache_ttl_seconds,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      [
        activeProvider, baseUrl, activePoolStr, providerKeysJson, providerUrlsJson,
        providerModelsJson, providerRegistryJson, taskRoutingJson, azureDeployment, azureApiVersion,
        fastModel, standardModel, reasoningModel, enforceNoTraining, zdrEnabled,
        cacheEnabled, cacheTtlSeconds, actorId, now
      ]
    );

    const activeCount = parseKeyPool(activePoolStr).length;
    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'AI_PROVIDER_CONFIG_UPDATED',
      message: `อัปเดตการตั้งค่า AI Provider → ${activeProvider} (Pool: ${activeCount} keys, Fast: ${fastModel}, Std: ${standardModel}, Reasoning: ${reasoningModel}, No-Training: ${Boolean(enforceNoTraining)})`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { activeProvider, activeKeyCount: activeCount, fastModel, standardModel, reasoningModel, enforceNoTraining: Boolean(enforceNoTraining), zdrEnabled: Boolean(zdrEnabled), cacheEnabled: Boolean(cacheEnabled) }
    });

    if (typeof onSyncLegacyAiConfig === 'function' && !body._skipLegacySync) {
      try {
        await onSyncLegacyAiConfig({
          ...(activeProvider === 'openrouter' ? { apiKey: activePoolStr } : {}),
          model: standardModel,
          systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt : undefined,
          generatorPrompt: typeof body.generatorPrompt === 'string' ? body.generatorPrompt : undefined
        });
      } catch (err) {
        console.warn('[AiGateway] Failed syncing legacy pilot_ai_config:', err?.message || err);
      }
    }

    if (typeof onSyncSocialEyeAiConfig === 'function' && !body._skipSocialEyeSync) {
      try {
        const socialEyeModel = resolveModelForTask(
          { fastModel, standardModel, reasoningModel, taskRouting: nextTaskRouting },
          'socialeye_nlp',
          'fast'
        );
        const seGw = body.socialEyeGateway && typeof body.socialEyeGateway === 'object'
          ? body.socialEyeGateway
          : null;
        const syncFromPrimary = seGw ? seGw.syncFromPrimary !== false : true;
        const rawEndpoint = syncFromPrimary ? baseUrl : (String(seGw?.endpoint || '').trim() || baseUrl);
        const seEndpoint = toSocialEyeBaseEndpoint(rawEndpoint);
        const rawSeKey = syncFromPrimary
          ? (parseKeyPool(activePoolStr)[0] || '')
          : String(seGw?.apiKey || '').trim();
        const safeSeKey = rawSeKey && !rawSeKey.includes('••') ? rawSeKey : '';
        const seEmbeddingModel = String(seGw?.embeddingModel || '').trim();

        await onSyncSocialEyeAiConfig({
          ...(seEndpoint ? { endpoint: seEndpoint } : {}),
          ...(safeSeKey ? { apiKey: safeSeKey } : {}),
          ...(socialEyeModel ? { model: socialEyeModel } : {}),
          ...(seEmbeddingModel ? { embeddingModel: seEmbeddingModel } : {})
        });
      } catch (err) {
        console.warn('[AiGateway] Failed syncing SocialEye AI settings:', err?.message || err);
      }
    }

    return getProviderConfig(false);
  }

  async function getMonthlyBudget(mKey = currentMonthKey()) {
    let row = await dbQueryOne(
      'SELECT * FROM ai_token_budgets WHERE month_key = $1',
      [mKey],
      'SELECT * FROM ai_token_budgets WHERE month_key = ?',
      [mKey]
    );
    if (!row) {
      const now = new Date().toISOString();
      await dbExec(
        `INSERT INTO ai_token_budgets
          (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
           per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
         VALUES ($1, 30000000, 80, 20, 250000, $2, 'system', $3)
         ON CONFLICT (month_key) DO NOTHING`,
        [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now],
        `INSERT OR IGNORE INTO ai_token_budgets
          (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
           per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
         VALUES (?, 30000000, 80, 20, 250000, ?, 'system', ?)`,
        [mKey, JSON.stringify(DEFAULT_TOKEN_ASSUMPTIONS), now]
      );
      row = await dbQueryOne(
        'SELECT * FROM ai_token_budgets WHERE month_key = $1',
        [mKey],
        'SELECT * FROM ai_token_budgets WHERE month_key = ?',
        [mKey]
      );
    }

    let assumptions = { ...DEFAULT_TOKEN_ASSUMPTIONS };
    try {
      if (row?.assumptions_json) assumptions = { ...assumptions, ...JSON.parse(row.assumptions_json) };
      if (typeof assumptions.estimatedCostNote === 'string' && /\bTOR\b/i.test(assumptions.estimatedCostNote)) {
        assumptions.estimatedCostNote = DEFAULT_TOKEN_ASSUMPTIONS.estimatedCostNote;
      }
    } catch {}

    return {
      monthKey: mKey,
      monthlyTokenLimit: Number(row?.monthly_token_limit || 30000000),
      alertThresholdPct: Number(row?.alert_threshold_pct || 80),
      perUserRpmLimit: Number(row?.per_user_rpm_limit || 20),
      perUserHourlyTokenLimit: Number(row?.per_user_hourly_token_limit || 250000),
      assumptions,
      alert80SentAt: row?.alert_80_sent_at || '',
      forecast15dAlertSentAt: row?.forecast_15d_alert_sent_at || '',
      updatedBy: row?.updated_by || 'system',
      updatedAt: row?.updated_at || ''
    };
  }

  async function getTokenQuotaSummary(mKey = currentMonthKey()) {
    const budget = await getMonthlyBudget(mKey);
    const monthStart = `${mKey}-01T00:00:00.000Z`;
    const [yr, mo] = mKey.split('-').map(Number);
    const nextMonthDate = new Date(Date.UTC(yr, mo, 1));
    const monthEnd = nextMonthDate.toISOString();
    const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    const today = new Date();
    const elapsedDays =
      mKey === currentMonthKey(today) ? Math.max(1, today.getUTCDate()) : daysInMonth;

    // Query AI usage from platform_logs for this month
    const usageRow = await dbQueryOne(
      `SELECT
         COUNT(*)::int AS total_calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0)), 0)::bigint AS prompt_tokens,
         COALESCE(SUM(COALESCE(ai_completion_tokens, 0)), 0)::bigint AS completion_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2`,
      [monthStart, monthEnd],
      `SELECT
         COUNT(*) AS total_calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0)), 0) AS prompt_tokens,
         COALESCE(SUM(COALESCE(ai_completion_tokens, 0)), 0) AS completion_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?`,
      [monthStart, monthEnd]
    );

    const byModelRows = await dbQueryAll(
      `SELECT
         COALESCE(NULLIF(ai_model, ''), 'unknown') AS model,
         COUNT(*)::int AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0)::bigint AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2
       GROUP BY COALESCE(NULLIF(ai_model, ''), 'unknown')
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd],
      `SELECT
         COALESCE(NULLIF(ai_model, ''), 'unknown') AS model,
         COUNT(*) AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0) AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?
       GROUP BY COALESCE(NULLIF(ai_model, ''), 'unknown')
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd]
    );

    const byActorRows = await dbQueryAll(
      `SELECT
         actor_id,
         COUNT(*)::int AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0)::bigint AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= $1 AND created_at < $2
       GROUP BY actor_id
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd],
      `SELECT
         actor_id,
         COUNT(*) AS calls,
         COALESCE(SUM(COALESCE(ai_prompt_tokens, 0) + COALESCE(ai_completion_tokens, 0)), 0) AS total_tokens
       FROM platform_logs
       WHERE category = 'ai' AND created_at >= ? AND created_at < ?
       GROUP BY actor_id
       ORDER BY total_tokens DESC
       LIMIT 10`,
      [monthStart, monthEnd]
    );

    const cacheRow = await dbQueryOne(
      `SELECT
         COUNT(*)::int AS cached_entries,
         COALESCE(SUM(hit_count), 0)::bigint AS total_hits,
         COALESCE(SUM(tokens_saved), 0)::bigint AS tokens_saved
       FROM ai_response_cache`,
      [],
      `SELECT
         COUNT(*) AS cached_entries,
         COALESCE(SUM(hit_count), 0) AS total_hits,
         COALESCE(SUM(tokens_saved), 0) AS tokens_saved
       FROM ai_response_cache`,
      []
    );

    const promptTokens = Number(usageRow?.prompt_tokens || 0);
    const completionTokens = Number(usageRow?.completion_tokens || 0);
    const usedTokens = promptTokens + completionTokens;
    const totalCalls = Number(usageRow?.total_calls || 0);
    const usagePct =
      budget.monthlyTokenLimit > 0
        ? Number(((usedTokens / budget.monthlyTokenLimit) * 100).toFixed(2))
        : 0;
    const remainingTokens = Math.max(0, budget.monthlyTokenLimit - usedTokens);
    const dailyBurnRate = Math.round(usedTokens / elapsedDays);
    const projectedMonthEndTokens = dailyBurnRate * daysInMonth;
    const projectedDaysRemaining =
      dailyBurnRate > 0 ? Math.floor(remainingTokens / dailyBurnRate) : 999;

    const alert80Triggered = usagePct >= budget.alertThresholdPct;
    const needs15DayNotice =
      (dailyBurnRate > 0 && projectedDaysRemaining <= 15 && remainingTokens < budget.monthlyTokenLimit) ||
      projectedMonthEndTokens > budget.monthlyTokenLimit;

    return {
      budget,
      usage: {
        monthKey: mKey,
        totalCalls,
        promptTokens,
        completionTokens,
        usedTokens,
        remainingTokens,
        usagePct,
        elapsedDays,
        daysInMonth,
        dailyBurnRate,
        projectedMonthEndTokens,
        projectedDaysRemaining: projectedDaysRemaining >= 999 ? null : projectedDaysRemaining,
        alert80Triggered,
        needs15DayNotice
      },
      cache: {
        cachedEntries: Number(cacheRow?.cached_entries || 0),
        totalHits: Number(cacheRow?.total_hits || 0),
        tokensSaved: Number(cacheRow?.tokens_saved || 0),
        hitRatePct:
          totalCalls + Number(cacheRow?.total_hits || 0) > 0
            ? Number(
                ((Number(cacheRow?.total_hits || 0) / (totalCalls + Number(cacheRow?.total_hits || 0))) * 100).toFixed(1)
              )
            : 0
      },
      byModel: byModelRows.map((r) => ({
        model: r.model,
        calls: Number(r.calls || 0),
        totalTokens: Number(r.total_tokens || 0)
      })),
      byActor: byActorRows.map((r) => ({
        actorId: r.actor_id || 'anonymous',
        calls: Number(r.calls || 0),
        totalTokens: Number(r.total_tokens || 0)
      }))
    };
  }

  async function saveMonthlyBudget(body = {}, actorId = 'admin') {
    const mKey = String(body.monthKey || currentMonthKey()).trim();
    const cur = await getMonthlyBudget(mKey);
    const now = new Date().toISOString();
    const monthlyTokenLimit = Math.max(100000, Number(body.monthlyTokenLimit ?? cur.monthlyTokenLimit) || 30000000);
    const alertThresholdPct = Math.max(50, Math.min(99, Number(body.alertThresholdPct ?? cur.alertThresholdPct) || 80));
    const perUserRpmLimit = Math.max(2, Math.min(300, Number(body.perUserRpmLimit ?? cur.perUserRpmLimit) || 20));
    const perUserHourlyTokenLimit = Math.max(
      10000,
      Number(body.perUserHourlyTokenLimit ?? cur.perUserHourlyTokenLimit) || 250000
    );
    const assumptions =
      body.assumptions && typeof body.assumptions === 'object'
        ? { ...cur.assumptions, ...body.assumptions }
        : cur.assumptions;

    await dbExec(
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (month_key) DO UPDATE SET
         monthly_token_limit = EXCLUDED.monthly_token_limit,
         alert_threshold_pct = EXCLUDED.alert_threshold_pct,
         per_user_rpm_limit = EXCLUDED.per_user_rpm_limit,
         per_user_hourly_token_limit = EXCLUDED.per_user_hourly_token_limit,
         assumptions_json = EXCLUDED.assumptions_json,
         updated_by = EXCLUDED.updated_by,
         updated_at = EXCLUDED.updated_at`,
      [mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit, JSON.stringify(assumptions), actorId, now],
      `INSERT INTO ai_token_budgets
        (month_key, monthly_token_limit, alert_threshold_pct, per_user_rpm_limit,
         per_user_hourly_token_limit, assumptions_json, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(month_key) DO UPDATE SET
         monthly_token_limit = excluded.monthly_token_limit,
         alert_threshold_pct = excluded.alert_threshold_pct,
         per_user_rpm_limit = excluded.per_user_rpm_limit,
         per_user_hourly_token_limit = excluded.per_user_hourly_token_limit,
         assumptions_json = excluded.assumptions_json,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`,
      [mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit, JSON.stringify(assumptions), actorId, now]
    );

    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'TOKEN_QUOTA_UPDATED',
      message: `อัปเดตโควตา Token เดือน ${mKey}: ${monthlyTokenLimit.toLocaleString()} tokens/เดือน (แจ้งเตือนที่ ${alertThresholdPct}%, Rate Limit ${perUserRpmLimit} req/min)`,
      actor_id: actorId,
      actor_role: 'admin',
      metadata: { monthKey: mKey, monthlyTokenLimit, alertThresholdPct, perUserRpmLimit, perUserHourlyTokenLimit }
    });

    return getTokenQuotaSummary(mKey);
  }

  async function evaluateAndFireQuotaAlerts(mKey = currentMonthKey()) {
    const summary = await getTokenQuotaSummary(mKey);
    const now = new Date().toISOString();

    if (summary.usage.alert80Triggered && !summary.budget.alert80SentAt) {
      await dbExec(
        'UPDATE ai_token_budgets SET alert_80_sent_at = $1 WHERE month_key = $2',
        [now, mKey],
        'UPDATE ai_token_budgets SET alert_80_sent_at = ? WHERE month_key = ?',
        [now, mKey]
      );
      platformLogEngine?.enqueue({
        category: 'ai',
        level: 'WARN',
        action: 'TOKEN_QUOTA_80PCT_ALERT',
        message: `⚠️ แจ้งเตือนโควตา Token เดือน ${mKey} ถึง ${summary.usage.usagePct}% (${summary.usage.usedTokens.toLocaleString()} / ${summary.budget.monthlyTokenLimit.toLocaleString()} tokens) — แนะนำเปิดโหมด Fast Model Routing และเพิ่ม Cache TTL`,
        actor_id: 'system',
        actor_role: 'system',
        metadata: summary.usage
      });
      if (typeof sendAdminAlertNotification === 'function') {
        void sendAdminAlertNotification(
          `⚠️ [MDC AI Quota Alert] การใช้ Token ถึง ${summary.usage.usagePct}% ของโควตาเดือน ${mKey}`,
          `ใช้ไปแล้ว: ${summary.usage.usedTokens.toLocaleString()} / ${summary.budget.monthlyTokenLimit.toLocaleString()} tokens\nแนวทางแนะนำ: ปรับงานทั่วไปเป็น Fast Model, เปิด Cache TTL และจัดลำดับความสำคัญงานนโยบาย`
        ).catch(() => {});
      }
    }

    if (summary.usage.needs15DayNotice && !summary.budget.forecast15dAlertSentAt) {
      await dbExec(
        'UPDATE ai_token_budgets SET forecast_15d_alert_sent_at = $1 WHERE month_key = $2',
        [now, mKey],
        'UPDATE ai_token_budgets SET forecast_15d_alert_sent_at = ? WHERE month_key = ?',
        [now, mKey]
      );
      platformLogEngine?.enqueue({
        category: 'ai',
        level: 'WARN',
        action: 'TOKEN_QUOTA_15D_FORECAST_ALERT',
        message: `⚠️ พยากรณ์อัตราใช้ Token เดือน ${mKey} มีแนวโน้มเกินโควตา (คาดสิ้นเดือน ${summary.usage.projectedMonthEndTokens.toLocaleString()} tokens) — ควรจัดทำหนังสือชี้แจงคณะกรรมการฯ ล่วงหน้า 15 วัน`,
        actor_id: 'system',
        actor_role: 'system',
        metadata: summary.usage
      });
    }
    return summary;
  }

  function checkAndRecordUserRateLimit(actorId, budget, tokensDelta = 0) {
    const key = String(actorId || 'anonymous');
    const now = Date.now();

    if (tokensDelta === 0) {
      const rpmArr = (userRpmWindows.get(key) || []).filter((ts) => now - ts < 60000);
      if (rpmArr.length >= budget.perUserRpmLimit) {
        return {
          allowed: false,
          reason: `เกินอัตราเรียกใช้งานต่อผู้ใช้ (${budget.perUserRpmLimit} ครั้ง/นาที) กรุณารอสักครู่`,
          retryAfterSec: 15
        };
      }
      const hrArr = (userHourlyTokens.get(key) || []).filter((x) => now - x.ts < 3600000);
      const hrTokens = hrArr.reduce((s, x) => s + x.tokens, 0);
      if (hrTokens >= budget.perUserHourlyTokenLimit) {
        return {
          allowed: false,
          reason: `เกินโควตา Token รายชั่วโมงต่อผู้ใช้ (${budget.perUserHourlyTokenLimit.toLocaleString()} tokens/ชม.)`,
          retryAfterSec: 300
        };
      }
      rpmArr.push(now);
      userRpmWindows.set(key, rpmArr);
      return { allowed: true };
    }

    const hrArr = (userHourlyTokens.get(key) || []).filter((x) => now - x.ts < 3600000);
    hrArr.push({ ts: now, tokens: tokensDelta });
    userHourlyTokens.set(key, hrArr);
    return { allowed: true };
  }

  function resolveModelForTier(providerCfg, tier = 'standard', explicitModel = '') {
    if (explicitModel && explicitModel.trim()) return explicitModel.trim();
    const clean = String(tier || 'standard').toLowerCase();
    if (clean === 'fast') return providerCfg.fastModel;
    if (clean === 'reasoning') return providerCfg.reasoningModel;
    return providerCfg.standardModel;
  }

  function resolveModelForTask(providerCfg, taskKey = '', fallbackTier = 'standard', explicitModel = '') {
    if (explicitModel && explicitModel.trim()) return explicitModel.trim();
    if (taskKey && providerCfg?.taskRouting && providerCfg.taskRouting[taskKey]) {
      const rule = providerCfg.taskRouting[taskKey];
      if (rule.customModel && String(rule.customModel).trim()) {
        return String(rule.customModel).trim();
      }
      if (rule.tier) {
        return resolveModelForTier(providerCfg, rule.tier, '');
      }
    }
    return resolveModelForTier(providerCfg, fallbackTier, '');
  }

  function computeCacheKey(provider, model, messages, temperature, responseFormat) {
    const raw = JSON.stringify({ provider, model, messages, temperature: temperature ?? 0.2, responseFormat: responseFormat || null });
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  async function lookupCache(cacheKey) {
    const now = new Date().toISOString();
    const row = await dbQueryOne(
      'SELECT * FROM ai_response_cache WHERE cache_key = $1 AND expires_at > $2 LIMIT 1',
      [cacheKey, now],
      'SELECT * FROM ai_response_cache WHERE cache_key = ? AND expires_at > ? LIMIT 1',
      [cacheKey, now]
    );
    if (!row) return null;
    const saved = Number(row.prompt_tokens || 0) + Number(row.completion_tokens || 0);
    await dbExec(
      'UPDATE ai_response_cache SET hit_count = hit_count + 1, tokens_saved = tokens_saved + $1 WHERE cache_key = $2',
      [saved, cacheKey],
      'UPDATE ai_response_cache SET hit_count = hit_count + 1, tokens_saved = tokens_saved + ? WHERE cache_key = ?',
      [saved, cacheKey]
    );
    try {
      return {
        data: JSON.parse(row.response_json),
        tokensSaved: saved
      };
    } catch {
      return null;
    }
  }

  async function storeCache(cacheKey, provider, model, responseObj, promptTokens, completionTokens, ttlSeconds) {
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const serialized = JSON.stringify(responseObj);
    if (serialized.length > 250000) return; // avoid caching huge binary payloads
    await dbExec(
      `INSERT INTO ai_response_cache
        (cache_key, provider, model, response_json, prompt_tokens, completion_tokens, tokens_saved, hit_count, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, 0, $7, $8)
       ON CONFLICT (cache_key) DO UPDATE SET
         response_json = EXCLUDED.response_json,
         expires_at = EXCLUDED.expires_at`,
      [cacheKey, provider, model, serialized, promptTokens, completionTokens, expiresAt, now],
      `INSERT INTO ai_response_cache
        (cache_key, provider, model, response_json, prompt_tokens, completion_tokens, tokens_saved, hit_count, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         response_json = excluded.response_json,
         expires_at = excluded.expires_at`,
      [cacheKey, provider, model, serialized, promptTokens, completionTokens, expiresAt, now]
    );
  }

  /**
   * Unified Server-Side AI Chat Completion Gateway (TOR 4.5.1, 4.5.11, 4.5.12, 4.5.13, 4.5.14)
   */
  async function chatCompletion({
    messages,
    modelTier = 'standard',
    taskKey = '',
    skipWorkflow = false,
    model = '',
    temperature = 0.2,
    maxTokens = 1800,
    timeoutMs = 45000,
    plugins = undefined,
    responseFormat = undefined,
    tools = undefined,
    toolChoice = undefined,
    useCache = true,
    actorId = 'admin',
    actorRole = 'admin',
    feature = 'MDC AI Gateway',
    traceId = '',
    agentId = '',
    overrideApiKey = ''
  }) {
    const startMs = Date.now();

    // Optional Agentic AI Multi-Node Workflow interception when enabled for this taskKey
    if (!skipWorkflow && (!tools || tools.length === 0) && typeof getWorkflowRunner === 'function') {
      const effectiveTaskKey = String(taskKey || inferTaskKeyFromFeature(feature) || '').trim();
      if (effectiveTaskKey) {
        try {
          const runner = getWorkflowRunner();
          if (typeof runner === 'function') {
            const wfResult = await runner({
              taskKey: effectiveTaskKey,
              messages,
              responseFormat,
              actorId,
              actorRole,
              traceId,
              feature
            });
            if (wfResult && wfResult.ok && wfResult.data) {
              return wfResult;
            }
          }
        } catch (wfErr) {
          console.warn('[AiGateway] Workflow runner fallback to single-shot:', wfErr?.message || wfErr);
        }
      }
    }

    const cfg = await getProviderConfig(true);
    const budget = await getMonthlyBudget();
    const resolvedModel = resolveModelForTask(cfg, taskKey, modelTier, model);

    // 1. Per-user rate limit check
    const rl = checkAndRecordUserRateLimit(actorId, budget, 0);
    if (!rl.allowed) {
      platformLogEngine?.enqueue({
        trace_id: traceId || undefined,
        category: 'security',
        level: 'WARN',
        action: 'AI_USER_RATE_LIMITED',
        message: `บล็อกคำขอ AI ของผู้ใช้ "${actorId}": ${rl.reason}`,
        actor_id: actorId,
        actor_role: actorRole,
        ai_model: resolvedModel,
        ai_status: 'user_rate_limited',
        status_code: 429
      });
      return {
        ok: false,
        status: 429,
        retryAfterSec: rl.retryAfterSec,
        error: rl.reason
      };
    }

    // 2. Cache check (only for deterministic non-tool calls)
    const canCache = Boolean(cfg.cacheEnabled && useCache && (!tools || tools.length === 0));
    const cacheKey = canCache
      ? computeCacheKey(cfg.activeProvider, resolvedModel, messages, temperature, responseFormat)
      : '';
    if (canCache) {
      const hit = await lookupCache(cacheKey);
      if (hit) {
        const durationMs = Date.now() - startMs;
        platformLogEngine?.enqueue({
          trace_id: traceId || undefined,
          category: 'ai',
          level: 'INFO',
          action: 'AI_GATEWAY_CACHE_HIT',
          message: `[CACHE HIT] ${feature} ตอบจากแคชภายใน ${durationMs}ms (ประหยัด ${hit.tokensSaved} tokens • Model: ${resolvedModel})`,
          actor_id: actorId,
          actor_role: actorRole,
          ai_model: resolvedModel,
          ai_key_slot: 'CACHE',
          ai_prompt_tokens: 0,
          ai_completion_tokens: 0,
          ai_status: 'cache_hit',
          status_code: 200,
          duration_ms: durationMs,
          metadata: {
            provider: cfg.activeProvider,
            feature,
            agent_id: agentId,
            cache_hit: true,
            tokens_saved: hit.tokensSaved,
            no_training_enforced: cfg.enforceNoTraining
          }
        });
        return {
          ok: true,
          status: 200,
          provider: cfg.activeProvider,
          model: resolvedModel,
          cacheHit: true,
          tokensSaved: hit.tokensSaved,
          noTrainingEnforced: cfg.enforceNoTraining,
          durationMs,
          usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
          data: hit.data
        };
      }
    }

    // 3. Resolve keys & endpoint by provider (No Vendor Lock-in)
    const activePreset = cfg.presets?.[cfg.activeProvider] || cfg.providerRegistry?.[0] || cloneBuiltinPreset('openrouter');
    const activeProtocol = activePreset.protocol || (cfg.activeProvider === 'anthropic' ? 'anthropic' : 'openai_compatible');
    const keys = overrideApiKey ? [overrideApiKey] : cfg._rawKeys;
    const allowNoKey = cfg.activeProvider === 'custom_api_gateway' || activePreset.isBuiltin === false;
    if (!allowNoKey && keys.length === 0) {
      return {
        ok: false,
        status: 400,
        error: `ยังไม่ได้ตั้งค่า API Key สำหรับผู้ให้บริการ ${activePreset.label || cfg.activeProvider} (กรุณาตั้งค่าที่เมนู ตั้งค่า → แท็บ AI Provider)`
      };
    }

    const endpointUrl = resolveChatEndpoint(cfg.activeProvider, cfg.baseUrl, activeProtocol);
    const attemptsMax = Math.max(1, Math.min(keys.length || 1, 6));
    let lastError = 'AI Provider call failed';
    let lastStatus = 502;

    for (let attempt = 1; attempt <= attemptsMax; attempt++) {
      const keyIdx = keys.length > 0 ? (keyRotationIdx++ % keys.length) : -1;
      const activeKey = keyIdx >= 0 ? keys[keyIdx] : '';
      const keySlot = keyIdx >= 0 ? `Slot #${keyIdx + 1} (${maskKey(activeKey)})` : 'No Key (Gateway/Local)';

      const callRes = await callProviderHttp({
        providerId: cfg.activeProvider,
        protocol: activeProtocol,
        endpointUrl,
        apiKey: activeKey,
        model: resolvedModel,
        messages,
        temperature,
        maxTokens,
        timeoutMs,
        plugins,
        responseFormat,
        tools,
        toolChoice,
        feature,
        enforceNoTraining: cfg.enforceNoTraining,
        zdrEnabled: cfg.zdrEnabled
      });
      const durationMs = Date.now() - startMs;

      if (callRes.status === 429) {
        lastStatus = 429;
        lastError = `HTTP 429 Rate Limit on ${keySlot}`;
        platformLogEngine?.enqueue({
          trace_id: traceId || undefined,
          category: 'ai',
          level: 'WARN',
          action: 'AI_GATEWAY_429_FAILOVER',
          message: `${cfg.activeProvider} ${keySlot} ชน Rate Limit (HTTP 429) — กำลังสลับคีย์ (Attempt ${attempt}/${attemptsMax})`,
          actor_id: actorId,
          actor_role: actorRole,
          ai_model: resolvedModel,
          ai_key_slot: keySlot,
          ai_attempts: attempt,
          ai_status: '429_rate_limit',
          status_code: 429,
          duration_ms: durationMs,
          metadata: { provider: cfg.activeProvider, feature, agent_id: agentId, no_training_enforced: cfg.enforceNoTraining }
        });
        continue;
      }

      if (!callRes.ok) {
        lastStatus = callRes.status || 502;
        lastError = callRes.error || `HTTP ${lastStatus}`;
        continue;
      }

      const data = callRes.data;
      const pt = Number(data?.usage?.prompt_tokens || 0);
      const ct = Number(data?.usage?.completion_tokens || 0);
      checkAndRecordUserRateLimit(actorId, budget, pt + ct);

      if (canCache) {
        await storeCache(cacheKey, cfg.activeProvider, resolvedModel, data, pt, ct, cfg.cacheTtlSeconds);
      }

      platformLogEngine?.enqueue({
        trace_id: traceId || undefined,
        category: 'ai',
        level: 'INFO',
        action: 'AI_GATEWAY_COMPLETION',
        message: `${feature} สำเร็จผ่าน ${cfg.activeProvider} (${resolvedModel} • ${durationMs}ms • ${pt}+${ct} tokens • No-Training: ${cfg.enforceNoTraining ? 'ON' : 'OFF'})`,
        actor_id: actorId,
        actor_role: actorRole,
        ai_model: resolvedModel,
        ai_key_slot: keySlot,
        ai_attempts: attempt,
        ai_prompt_tokens: pt,
        ai_completion_tokens: ct,
        ai_status: 'success',
        status_code: 200,
        duration_ms: durationMs,
        metadata: {
          provider: cfg.activeProvider,
          feature,
          agent_id: agentId,
          no_training_enforced: cfg.enforceNoTraining,
          zdr_enabled: cfg.zdrEnabled,
          cache_hit: false
        }
      });

      void evaluateAndFireQuotaAlerts().catch(() => {});

      return {
        ok: true,
        status: 200,
        provider: cfg.activeProvider,
        model: resolvedModel,
        cacheHit: false,
        noTrainingEnforced: cfg.enforceNoTraining,
        durationMs,
        usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct },
        data
      };
    }

    platformLogEngine?.enqueue({
      trace_id: traceId || undefined,
      category: 'ai',
      level: 'ERROR',
      action: 'AI_GATEWAY_FAILED',
      message: `${feature} ล้มเหลวทุกคีย์ (${cfg.activeProvider} / ${resolvedModel}): ${lastError}`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: resolvedModel,
      ai_attempts: attemptsMax,
      ai_status: 'error',
      status_code: lastStatus,
      duration_ms: Date.now() - startMs,
      metadata: { provider: cfg.activeProvider, feature, agent_id: agentId }
    });

    return { ok: false, status: lastStatus, error: lastError };
  }

  async function buildQuarterlyReport() {
    const now = new Date();
    const months = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const mk = currentMonthKey(d);
      months.push(await getTokenQuotaSummary(mk));
    }
    const totalUsed = months.reduce((s, m) => s + m.usage.usedTokens, 0);
    const totalLimit = months.reduce((s, m) => s + m.budget.monthlyTokenLimit, 0);
    const totalSavedByCache = months.reduce((s, m) => s + m.cache.tokensSaved, 0);
    const utilizationPct = totalLimit > 0 ? Number(((totalUsed / totalLimit) * 100).toFixed(2)) : 0;

    return {
      generatedAt: now.toISOString(),
      torReference: 'รายงานทบทวนปริมาณการใช้งานโทเคนรายไตรมาส',
      quarterMonths: months.map((m) => ({
        monthKey: m.usage.monthKey,
        monthlyLimit: m.budget.monthlyTokenLimit,
        usedTokens: m.usage.usedTokens,
        usagePct: m.usage.usagePct,
        totalCalls: m.usage.totalCalls,
        cacheTokensSaved: m.cache.tokensSaved
      })),
      totals: {
        totalLimit,
        totalUsed,
        totalSavedByCache,
        utilizationPct
      },
      assumptions: months[months.length - 1]?.budget?.assumptions || DEFAULT_TOKEN_ASSUMPTIONS,
      recommendation:
        utilizationPct >= 80
          ? 'การใช้งานใกล้เพดานโควตา แนะนำทบทวนเพิ่มโควตาในไตรมาสถัดไป หรือปรับงานวิเคราะห์ทั่วไปเป็น Fast Model และขยายเวลา Cache TTL'
          : 'ปริมาณการใช้งานอยู่ในกรอบสมมติฐานและงบประมาณที่กำหนดอย่างมีประสิทธิภาพ'
    };
  }

  async function build15DayNoticeDraft(mKey = currentMonthKey()) {
    const summary = await getTokenQuotaSummary(mKey);
    const todayTh = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    return {
      generatedAt: new Date().toISOString(),
      torReference: 'หนังสือชี้แจงล่วงหน้าไม่น้อยกว่า 15 วันกรณีแนวโน้มการใช้งานเกินโควตา',
      documentTitle: `หนังสือชี้แจงและขอพิจารณาแนวทางการบริหารโควตา AI Token (ประจำเดือน ${mKey})`,
      dateText: todayTh,
      toRecipient: 'คณะกรรมการตรวจรับพัสดุ โครงการพัฒนาระบบศูนย์กลางข้อมูลสารสนเทศดิจิทัลด้านคุณธรรม (Moral Data Center: MDC) ระยะที่ 3',
      currentUsage: summary.usage,
      monthlyLimit: summary.budget.monthlyTokenLimit,
      bodyParagraphs: [
        `ตามที่ผู้รับจ้างได้ให้บริการระบบประมวลผลและวิเคราะห์ข้อมูลด้วยปัญญาประดิษฐ์ (AI-Centric Data Analysis & Agentic AI) ภายใต้โควตาประจำเดือน ${mKey} จำนวน ${summary.budget.monthlyTokenLimit.toLocaleString()} โทเคน`,
        `จากการติดตามอัตราการใช้งานจริง (Burn-Rate Monitoring) ณ วันที่ ${todayTh} พบว่ามีการใช้งานสะสมแล้วจำนวน ${summary.usage.usedTokens.toLocaleString()} โทเคน (คิดเป็นร้อยละ ${summary.usage.usagePct}) อัตราเฉลี่ย ${summary.usage.dailyBurnRate.toLocaleString()} โทเคน/วัน และพยากรณ์ปริมาณการใช้งานสิ้นเดือนที่ ${summary.usage.projectedMonthEndTokens.toLocaleString()} โทเคน`,
        `ผู้รับจ้างจึงขอเรียนชี้แจงล่วงหน้าไม่น้อยกว่า 15 วัน พร้อมเสนอแนวทางบริหารจัดการร่วมกัน ได้แก่ (1) ปรับจัดลำดับความสำคัญงานวิเคราะห์นโยบายเร่งด่วน (2) เพิ่มสัดส่วนการใช้ Fast Model และระบบ Caching สำหรับคำขอซ้ำ และ (3) พิจารณาปรับสมมติฐานโควตาให้สอดคล้องกับปริมาณผู้ใช้งานจริง`
      ]
    };
  }

  async function testKeyPool({
    provider = '',
    protocol = '',
    baseUrl = '',
    apiKeysPool = '',
    model = '',
    modelTier = 'standard',
    actorId = 'admin',
    actorRole = 'admin'
  } = {}) {
    const cfg = await getProviderConfig(true);
    const preset = resolvePresetForRequest(cfg, provider, baseUrl, protocol);
    const providerId = preset.id;
    const resolvedProtocol = preset.protocol || (providerId === 'anthropic' ? 'anthropic' : 'openai_compatible');
    const endpointUrl = resolveChatEndpoint(
      providerId,
      (typeof baseUrl === 'string' && baseUrl.trim()) || cfg.providerBaseUrls?.[providerId] || preset.baseUrl,
      resolvedProtocol
    );
    const resolvedModel =
      (typeof model === 'string' && model.trim()) ||
      (providerId === cfg.activeProvider
        ? resolveModelForTier(cfg, modelTier)
        : preset.defaultModels?.[modelTier] || preset.defaultModels?.standard || '');

    const inputKeys = typeof apiKeysPool === 'string' && apiKeysPool.trim() ? parseKeyPool(apiKeysPool) : [];
    const savedKeys = cfg._providerRawKeys?.[providerId] || [];
    const keysToTest = inputKeys.length > 0 ? inputKeys : savedKeys;
    const allowNoKey = providerId === 'custom_api_gateway' || preset.isBuiltin === false;

    if (!allowNoKey && keysToTest.length === 0) {
      return {
        ok: false,
        provider: providerId,
        model: resolvedModel,
        endpointUrl,
        message: `กรุณากรอก API Key สำหรับ ${preset.label} อย่างน้อย 1 คีย์ก่อนกดทดสอบรายคีย์`,
        poolResults: []
      };
    }

    const targets = keysToTest.length > 0 ? keysToTest : [''];
    const poolResults = await Promise.all(
      targets.map(async (k, idx) => {
        const t0 = Date.now();
        const res = await callProviderHttp({
          providerId,
          protocol: resolvedProtocol,
          endpointUrl,
          apiKey: k,
          model: resolvedModel,
          messages: [{ role: 'user', content: 'ping (reply OK)' }],
          temperature: 0,
          maxTokens: 16,
          timeoutMs: 25000,
          feature: 'AI Key Pool Diagnostic',
          enforceNoTraining: cfg.enforceNoTraining,
          zdrEnabled: cfg.zdrEnabled
        });
        const latencyMs = Date.now() - t0;
        let msg = res.ok ? 'เชื่อมต่อสำเร็จ' : `HTTP ${res.status}: ${(res.error || '').slice(0, 140)}`;
        if (!res.ok && res.status === 401) msg = 'HTTP 401: API Key ไม่ถูกต้องหรือหมดอายุ';
        else if (!res.ok && res.status === 429) msg = 'HTTP 429: ติด Rate Limit';
        return {
          slot: idx + 1,
          maskedKey: k ? maskKey(k) : 'No Key (Gateway / Local)',
          success: Boolean(res.ok),
          status: res.status,
          latencyMs,
          message: msg
        };
      })
    );

    const passed = poolResults.filter((r) => r.success).length;
    const allOk = passed === poolResults.length && passed > 0;
    const someOk = passed > 0 && passed < poolResults.length;

    platformLogEngine?.enqueue({
      category: 'ai',
      level: allOk ? 'INFO' : someOk ? 'WARN' : 'ERROR',
      action: 'AI_KEY_POOL_TESTED',
      message: `ทดสอบ Key Pool ของ ${providerId} (${resolvedModel}): ผ่าน ${passed}/${poolResults.length} คีย์`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: resolvedModel,
      ai_status: allOk ? 'success' : someOk ? 'partial' : 'error',
      metadata: { provider: providerId, endpointUrl, totalKeys: poolResults.length, passedKeys: passed }
    });

    return {
      ok: passed > 0,
      provider: providerId,
      model: resolvedModel,
      endpointUrl,
      message:
        passed === poolResults.length
          ? `ทดสอบ ${preset.label} (${resolvedModel}) สำเร็จครบทั้ง ${passed}/${poolResults.length} คีย์!`
          : passed > 0
            ? `ทดสอบ ${preset.label} (${resolvedModel}) ใช้งานได้ ${passed}/${poolResults.length} คีย์ (มีคีย์ที่ต้องตรวจสอบ)`
            : `ทดสอบ ${preset.label} (${resolvedModel}) ไม่สำเร็จทั้ง ${poolResults.length} คีย์`,
      poolResults
    };
  }

  async function fetchProviderAvailableModels({ provider = '', protocol = '', baseUrl = '', apiKeysPool = '' } = {}) {
    const cfg = await getProviderConfig(true);
    const preset = resolvePresetForRequest(cfg, provider, baseUrl, protocol);
    const providerId = preset.id;
    const isAnthropic = preset.protocol === 'anthropic' || providerId === 'anthropic';
    const resolvedBase = String(baseUrl || '').trim() || cfg.providerBaseUrls?.[providerId] || preset.baseUrl;
    const draftKeys = parseKeyPool(apiKeysPool || '');
    const storedKeys = cfg._providerRawKeys?.[providerId] || [];
    const apiKey = draftKeys[0] || storedKeys[0] || '';

    let modelsUrl = '';
    const headers = { Accept: 'application/json' };
    if (isAnthropic) {
      let b = resolvedBase.replace(/\/+$/, '').replace(/\/messages$/i, '');
      if (!b.endsWith('/v1')) b = `${b}/v1`;
      modelsUrl = `${b}/models`;
      headers['anthropic-version'] = '2023-06-01';
      if (apiKey) headers['x-api-key'] = apiKey;
    } else {
      const b = toSocialEyeBaseEndpoint(resolvedBase);
      modelsUrl = `${b}/models`;
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    try {
      const resp = await fetch(modelsUrl, { method: 'GET', headers, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return {
          ok: false,
          provider: providerId,
          endpointUrl: modelsUrl,
          count: 0,
          models: [],
          message: `ดึงรายชื่อโมเดลไม่สำเร็จ (HTTP ${resp.status}): ${errText.slice(0, 180)}`
        };
      }
      const json = await resp.json().catch(() => ({}));
      const rawItems = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
          ? json.models
          : Array.isArray(json)
            ? json
            : [];
      const seen = new Set();
      const models = [];
      for (const item of rawItems) {
        let id = '';
        if (typeof item === 'string') id = item;
        else if (item && typeof item === 'object') {
          id = String(item.id || item.name || '').replace(/^models\//i, '');
        }
        id = id.trim().slice(0, 160);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        models.push(id);
        if (models.length >= 100) break;
      }
      return {
        ok: models.length > 0,
        provider: providerId,
        endpointUrl: modelsUrl,
        count: models.length,
        models,
        message:
          models.length > 0
            ? `ดึงรายชื่อโมเดลจาก ${preset.label} สำเร็จ ${models.length} โมเดล`
            : 'ไม่พบรายชื่อโมเดลในคำตอบของ API'
      };
    } catch (err) {
      clearTimeout(timeoutId);
      return {
        ok: false,
        provider: providerId,
        endpointUrl: modelsUrl,
        count: 0,
        models: [],
        message: err?.name === 'AbortError' ? 'หมดเวลาเชื่อมต่อ API (/models)' : String(err?.message || err)
      };
    }
  }

  function buildHeuristicRouting(chatModels, embeddingModels) {
    const scoreFast = (m) => {
      const s = m.toLowerCase();
      let score = 0;
      if (s.includes('3.8-flash') || s.includes('luna') || s.includes('haiku-5-5') || s.includes('flash-lite')) score += 8;
      if (s.includes('v4.1-flash') || s.includes('glm-5.3') || s.includes('nano')) score += 6;
      if (s.includes('mini') || s.includes('flash') || s.includes('haiku') || s.includes('hydrogen') || s.includes('gemma')) score += 4;
      if (s.includes('free')) score += 2;
      if (s.includes('opus') || s.includes('argon') || s.includes('fable') || s.includes('astra') || s.includes('neon') || s.includes('v4-pro') || s.includes('kimi-k3.1-pro') || s.includes('qwen4-max')) score -= 4;
      return score;
    };
    const scoreReasoning = (m) => {
      const s = m.toLowerCase();
      let score = 0;
      if (s.includes('gemini-4-neon') || s.includes('gemini-4-argon') || s.includes('gpt-6.3-astra') || s.includes('claude-opus-5-6') || s.includes('fable-5-2')) score += 8;
      if (s.includes('kimi-k3.1-pro') || s.includes('v4-pro') || s.includes('qwen4-max') || s.includes('glm-5.4') || s.includes('carbon') || s.includes('astra')) score += 6;
      if (s.includes('opus') || s.includes('pro') || s.includes('sonnet') || s.includes('reasoning') || s.includes('o3') || s.includes('o4') || s.includes('r1')) score += 4;
      if (s.includes('luna') || s.includes('haiku') || s.includes('flash-lite') || s.includes('3.8-flash') || s.includes('v4.1-flash')) score -= 3;
      return score;
    };
    const scoreStandard = (m) => {
      const s = m.toLowerCase();
      let score = 0;
      if (s.includes('helium') || s.includes('gpt-6.2-sol') || s.includes('claude-sonnet-5-6') || s.includes('qwen4-max') || s.includes('glm-5.4')) score += 8;
      if (s.includes('sol') || s.includes('sonnet') || s.includes('v4.1-flash') || s.includes('hydrogen') || s.includes('31b') || s.includes('32b')) score += 5;
      if (s.includes('glm-5.3') || s.includes('flash')) score += 3;
      if (s.includes('opus') || s.includes('fable') || s.includes('astra') || s.includes('argon')) score -= 2;
      if (s.includes('luna') || s.includes('haiku') || s.includes('flash-lite')) score -= 1;
      return score;
    };

    const pickBest = (list, scorer, avoid = []) => {
      const filtered = list.filter((m) => !avoid.includes(m));
      const pool = filtered.length > 0 ? filtered : list;
      return [...pool].sort((a, b) => scorer(b) - scorer(a))[0] || list[0];
    };

    const fastModel = pickBest(chatModels, scoreFast);
    const reasoningModel = pickBest(chatModels, scoreReasoning, chatModels.length >= 2 ? [fastModel] : []);
    const standardModel = pickBest(
      chatModels,
      scoreStandard,
      chatModels.length >= 3 ? [fastModel, reasoningModel] : []
    );

    const tierModelSet = new Set([fastModel, standardModel, reasoningModel]);
    const extraModels = chatModels.filter((m) => !tierModelSet.has(m));
    const multimodalExtra = extraModels.find((m) => /(gemini|helium|gpt-6|sonnet|vision|vl)/i.test(m));
    const fastExtra = extraModels.find((m) => /(gemma|v4\.1-flash|glm-5\.3|luna|haiku|flash|free)/i.test(m));
    const deepExtra = extraModels.find((m) => /(argon|kimi|v4-pro|qwen4-max|glm-5\.4|carbon|fable|astra|opus|pro)/i.test(m));
    const embeddingModel = embeddingModels[0] || '';

    const taskRouting = {
      unstructured_ingest: multimodalExtra
        ? {
            mode: 'custom',
            tier: 'standard',
            customModel: multimodalExtra,
            reason: `เลือก Custom (${multimodalExtra}) เพราะเหมาะกับงานสกัดเอกสารหลายรูปแบบ/Multimodal แยกจาก Tier หลัก`
          }
        : {
            mode: 'tier',
            tier: 'standard',
            customModel: '',
            reason: `ใช้ Tier 2 (Standard: ${standardModel}) เพื่อความแม่นยำในการสกัดข้อมูล PDF/ภาพ/DOCX เป็นตาราง`
          },
      synergy_dashboard: deepExtra && deepExtra !== multimodalExtra
        ? {
            mode: 'custom',
            tier: 'reasoning',
            customModel: deepExtra,
            reason: `เลือก Custom (${deepExtra}) เพื่อวิเคราะห์สหสัมพันธ์ 77 จังหวัดและออกแบบ Blueprint กราฟเชิงลึก`
          }
        : {
            mode: 'tier',
            tier: 'reasoning',
            customModel: '',
            reason: `ใช้ Tier 3 (Reasoning: ${reasoningModel}) เหมาะกับการสังเคราะห์ความสัมพันธ์หลายชุดข้อมูล`
          },
      project_grant: {
        mode: 'tier',
        tier: 'standard',
        customModel: '',
        reason: `ใช้ Tier 2 (Standard: ${standardModel}) สมดุลด้านภาษาไทย การประเมินเกณฑ์ Rubric และร่างข้อเสนอโครงการ`
      },
      report_copilot: {
        mode: 'tier',
        tier: 'standard',
        customModel: '',
        reason: `ใช้ Tier 2 (Standard: ${standardModel}) เหมาะกับการปรับแต่งรายงาน สไลด์ และคำสั่งกราฟ`
      },
      socialeye_nlp: fastExtra
        ? {
            mode: 'custom',
            tier: 'fast',
            customModel: fastExtra,
            reason: `เลือก Custom (${fastExtra}) สำหรับงานจำแนก Sentiment/Severity ปริมาณมากให้คุ้มค่าและรวดเร็ว`
          }
        : {
            mode: 'tier',
            tier: 'fast',
            customModel: '',
            reason: `ใช้ Tier 1 (Fast: ${fastModel}) ตอบสนองไวและประหยัดต้นทุนสำหรับงาน NLP จำนวนมาก`
          },
      agentic_ai: {
        mode: 'tier',
        tier: 'reasoning',
        customModel: '',
        reason: `ใช้ Tier 3 (Reasoning: ${reasoningModel}) เพื่อวางแผนหลายขั้นตอนและเรียกใช้เครื่องมือได้แม่นยำ`
      }
    };

    const summary =
      `จัดสรรตามกฎอัจฉริยะจาก ${chatModels.length} Chat Model` +
      (embeddingModel ? ` และคัดแยก ${embeddingModel} ไปช่อง Embedding Model ของ SocialEye อัตโนมัติ` : '');

    return { fastModel, standardModel, reasoningModel, embeddingModel, taskRouting, summary };
  }

  async function recommendRoutingWithAi({ provider = '', protocol = '', baseUrl = '', apiKeysPool = '', models = [], judgeModel = '', actorId = 'admin', actorRole = 'admin' } = {}) {
    const cfg = await getProviderConfig(true);
    const preset = resolvePresetForRequest(cfg, provider, baseUrl, protocol);
    const providerId = preset.id;
    const resolvedProtocol = preset.protocol || (providerId === 'anthropic' ? 'anthropic' : 'openai_compatible');
    const isAnthropic = resolvedProtocol === 'anthropic';
    const resolvedList = normalizeModelList(models, cfg.providerModels?.[providerId] || preset.defaultModelList || []);
    const chatModels = resolvedList.filter((m) => !isLikelyEmbeddingModel(m));
    const embeddingModels = resolvedList.filter((m) => isLikelyEmbeddingModel(m));

    if (chatModels.length === 0) {
      return {
        ok: false,
        provider: providerId,
        error: 'ไม่มีรายชื่อ Chat Model ในรายการของ Provider นี้ กรุณาเพิ่มอย่างน้อย 1 โมเดลก่อน'
      };
    }

    const heuristic = buildHeuristicRouting(chatModels, embeddingModels);
    const resolvedBase = String(baseUrl || '').trim() || cfg.providerBaseUrls?.[providerId] || preset.baseUrl;
    const draftKeys = parseKeyPool(apiKeysPool || '');
    const storedKeys = cfg._providerRawKeys?.[providerId] || [];
    const apiKey = draftKeys[0] || storedKeys[0] || '';
    const allowNoKey = providerId === 'custom_api_gateway' || preset.isBuiltin === false;

    if (!allowNoKey && !apiKey) {
      return {
        ok: true,
        source: 'heuristic',
        provider: providerId,
        fallbackReason: `ยังไม่ได้ระบุ API Key สำหรับ ${preset.label} จึงจัดสรรด้วยกฎอัจฉริยะเบื้องต้นแทน`,
        recommendation: heuristic
      };
    }

    const endpointUrl = resolveChatEndpoint(providerId, resolvedBase, resolvedProtocol);
    const resolvedJudgeModel =
      String(judgeModel || '').trim() || heuristic.reasoningModel || heuristic.standardModel || chatModels[0];
    const systemPrompt =
      'คุณเป็นสถาปนิก AI ของระบบศูนย์คุณธรรม (MDC) หน้าที่ของคุณคือเลือกจัดสรรโมเดลให้ 3-Tier และ 6 กลุ่มงานให้คุ้มค่าและเหมาะสมที่สุด ตอบกลับเป็น JSON เท่านั้น (ห้ามใส่คำอธิบายนอก JSON) และต้องเลือกชื่อโมเดลจากรายการ CHAT_MODELS ที่ให้เท่านั้น ห้ามแต่งชื่อโมเดลใหม่เด็ดขาด';
    const userPrompt = [
      `Provider: ${preset.label}`,
      `CHAT_MODELS (เลือกใช้ได้เฉพาะชื่อเหล่านี้เท่านั้น): ${JSON.stringify(chatModels)}`,
      `EMBEDDING_MODELS (แยกใช้กับ SocialEye Embedding เท่านั้น): ${JSON.stringify(embeddingModels)}`,
      '',
      '6 กลุ่มงานที่ต้องจัดสรร:',
      '1. unstructured_ingest: แปลงไฟล์ PDF/ภาพ/DOCX เป็นตาราง (Multimodal)',
      '2. synergy_dashboard: วิเคราะห์สหสัมพันธ์ 77 จังหวัด & ออกแบบ Blueprint กราฟ',
      '3. project_grant: ประเมินโครงการคุณธรรม 5 ด้าน / Hackathon / ร่างข้อเสนอขอทุน',
      '4. report_copilot: ปรับแต่งรายงาน สไลด์ และกราฟด้วยคำสั่งภาษาไทย',
      '5. socialeye_nlp: จำแนก Sentiment / Severity 1-5 ปริมาณมากใน Social Eye',
      '6. agentic_ai: Agentic AI วางแผนหลายขั้นตอนและเรียกใช้เครื่องมือ',
      '',
      'ให้ตอบ JSON ตามโครงสร้างนี้เท่านั้น:',
      '{',
      '  "fastModel": "<exact id from CHAT_MODELS>",',
      '  "standardModel": "<exact id from CHAT_MODELS>",',
      '  "reasoningModel": "<exact id from CHAT_MODELS>",',
      '  "embeddingModel": "<exact id from EMBEDDING_MODELS or empty string>",',
      '  "summary": "<สรุปเหตุผลภาพรวมภาษาไทยสั้นกระชับ>",',
      '  "taskRouting": {',
      '    "unstructured_ingest": { "mode": "tier|custom", "tier": "fast|standard|reasoning", "customModel": "<exact id when mode=custom else empty>", "reason": "<เหตุผลภาษาไทยสั้น>" },',
      '    "synergy_dashboard": { ... },',
      '    "project_grant": { ... },',
      '    "report_copilot": { ... },',
      '    "socialeye_nlp": { ... },',
      '    "agentic_ai": { ... }',
      '  }',
      '}'
    ].join('\n');

    let callRes = await callProviderHttp({
      providerId,
      protocol: resolvedProtocol,
      endpointUrl,
      apiKey,
      model: resolvedJudgeModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.1,
      maxTokens: 2500,
      timeoutMs: 35000,
      responseFormat: !isAnthropic ? { type: 'json_object' } : undefined,
      feature: 'AI Model Routing Recommender',
      enforceNoTraining: cfg.enforceNoTraining,
      zdrEnabled: cfg.zdrEnabled
    });

    if (!callRes.ok && !isAnthropic && (callRes.status === 400 || callRes.status === 422)) {
      callRes = await callProviderHttp({
        providerId,
        protocol: resolvedProtocol,
        endpointUrl,
        apiKey,
        model: resolvedJudgeModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        maxTokens: 2500,
        timeoutMs: 35000,
        feature: 'AI Model Routing Recommender',
        enforceNoTraining: cfg.enforceNoTraining,
        zdrEnabled: cfg.zdrEnabled
      });
    }

    if (!callRes.ok) {
      return {
        ok: true,
        source: 'heuristic',
        provider: providerId,
        fallbackReason: `เรียก AI (${resolvedJudgeModel}) ไม่สำเร็จ (${String(callRes.error || callRes.status).slice(0, 140)}) — จึงจัดสรรด้วยกฎอัจฉริยะเบื้องต้นแทน`,
        recommendation: heuristic
      };
    }

    const rawText = String(callRes.data?.choices?.[0]?.message?.content || '').trim();
    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed = null;
    try {
      const startIdx = cleanedJson.indexOf('{');
      const endIdx = cleanedJson.lastIndexOf('}');
      parsed = JSON.parse(startIdx >= 0 && endIdx > startIdx ? cleanedJson.slice(startIdx, endIdx + 1) : cleanedJson);
    } catch {
      return {
        ok: true,
        source: 'heuristic',
        provider: providerId,
        fallbackReason: 'ผลลัพธ์จาก AI ไม่ใช่ JSON ที่สมบูรณ์ — จึงจัดสรรด้วยกฎอัจฉริยะเบื้องต้นแทน',
        recommendation: heuristic
      };
    }

    const chatSet = new Set(chatModels);
    const embedSet = new Set(embeddingModels);
    const fastModel = chatSet.has(parsed?.fastModel) ? parsed.fastModel : heuristic.fastModel;
    const standardModel = chatSet.has(parsed?.standardModel) ? parsed.standardModel : heuristic.standardModel;
    const reasoningModel = chatSet.has(parsed?.reasoningModel) ? parsed.reasoningModel : heuristic.reasoningModel;
    const embeddingModel = embedSet.has(parsed?.embeddingModel)
      ? parsed.embeddingModel
      : (embeddingModels[0] || '');

    const taskRouting = {};
    for (const key of AI_TASK_KEYS) {
      const inc = parsed?.taskRouting?.[key];
      const fb = heuristic.taskRouting[key];
      if (!inc || typeof inc !== 'object') {
        taskRouting[key] = fb;
        continue;
      }
      const tierRaw = String(inc.tier || fb.tier).trim().toLowerCase();
      const tier = VALID_MODEL_TIERS.has(tierRaw) ? tierRaw : fb.tier;
      const rawCustom = String(inc.customModel || '').trim();
      const isCustom = String(inc.mode || '').toLowerCase() === 'custom' && chatSet.has(rawCustom);
      taskRouting[key] = {
        mode: isCustom ? 'custom' : 'tier',
        tier,
        customModel: isCustom ? rawCustom : '',
        reason: String(inc.reason || fb.reason).trim().slice(0, 240)
      };
    }

    const recommendation = {
      fastModel,
      standardModel,
      reasoningModel,
      embeddingModel,
      summary: String(parsed?.summary || heuristic.summary).trim().slice(0, 400),
      taskRouting
    };

    platformLogEngine?.enqueue({
      category: 'ai',
      level: 'INFO',
      action: 'AI_ROUTING_RECOMMENDED',
      message: `AI (${resolvedJudgeModel}) แนะนำการจัดสรรโมเดลสำหรับ ${preset.label} (Fast: ${fastModel}, Std: ${standardModel}, Reasoning: ${reasoningModel})`,
      actor_id: actorId,
      actor_role: actorRole,
      ai_model: resolvedJudgeModel,
      ai_status: 'success',
      metadata: { provider: providerId, chatCount: chatModels.length, embeddingModel }
    });

    return {
      ok: true,
      source: 'ai',
      usedModel: resolvedJudgeModel,
      provider: providerId,
      recommendation
    };
  }

  async function clearResponseCache(actorId = 'admin') {
    await dbExec('DELETE FROM ai_response_cache', [], 'DELETE FROM ai_response_cache', []);
    platformLogEngine?.enqueue({
      category: 'audit',
      level: 'INFO',
      action: 'AI_CACHE_CLEARED',
      message: 'ผู้ดูแลระบบล้างแคชผลลัพธ์ AI (ai_response_cache) ทั้งหมด',
      actor_id: actorId,
      actor_role: 'admin'
    });
    return { ok: true, clearedAt: new Date().toISOString() };
  }

  async function handleHttpRequest(req, res, urlObj, readJsonBody) {
    const pathname = decodeURIComponent(urlObj.pathname);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const actorId = String(req.headers['x-mdc-actor'] || 'admin');
    const actorRole = String(req.headers['x-mdc-actor-role'] || 'admin');
    const traceId = String(req.headers['x-request-id'] || '');

    if (req.method === 'POST' && pathname === '/api/ai/gateway') {
      try {
        const body = await readJsonBody(req);
        const result = await chatCompletion({
          messages: Array.isArray(body?.messages) ? body.messages : [],
          modelTier: body?.modelTier || 'standard',
          taskKey: typeof body?.taskKey === 'string' ? body.taskKey.trim() : '',
          skipWorkflow: Boolean(body?.skipWorkflow),
          model: body?.model || '',
          temperature: body?.temperature ?? 0.2,
          maxTokens: body?.maxTokens ?? 1800,
          responseFormat: body?.responseFormat,
          tools: body?.tools,
          toolChoice: body?.toolChoice,
          useCache: body?.useCache !== false,
          actorId: body?.actorId || actorId,
          actorRole: body?.actorRole || actorRole,
          feature: body?.feature || 'MDC AI Gateway',
          traceId: body?.traceId || traceId,
          agentId: body?.agentId || '',
          overrideApiKey: typeof body?.overrideApiKey === 'string' ? body.overrideApiKey.trim() : ''
        });
        res.statusCode = result.ok ? 200 : (result.status || 500);
        res.end(JSON.stringify(result));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/test') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const tier = body?.modelTier || 'fast';
        const result = await chatCompletion({
          messages: [{ role: 'user', content: 'ping (reply OK)' }],
          modelTier: tier,
          maxTokens: 8,
          temperature: 0,
          useCache: false,
          actorId,
          actorRole,
          feature: 'AI Provider Connection Diagnostic',
          traceId
        });
        res.statusCode = result.ok ? 200 : (result.status || 502);
        res.end(
          JSON.stringify({
            ok: Boolean(result.ok),
            provider: result.provider || '',
            model: result.model || '',
            durationMs: result.durationMs || 0,
            noTrainingEnforced: Boolean(result.noTrainingEnforced),
            message: result.ok
              ? `เชื่อมต่อ ${result.provider} (${result.model}) สำเร็จ (${result.durationMs}ms • No-Training: ${result.noTrainingEnforced ? 'ON' : 'OFF'})`
              : String(result.error || 'เชื่อมต่อผู้ให้บริการ AI ไม่สำเร็จ')
          })
        );
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, message: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/fetch-models') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const result = await fetchProviderAvailableModels({
          provider: body?.provider || '',
          protocol: typeof body?.protocol === 'string' ? body.protocol.trim() : '',
          baseUrl: body?.baseUrl || '',
          apiKeysPool: body?.apiKeysPool || ''
        });
        res.statusCode = 200;
        res.end(JSON.stringify(result));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, models: [], count: 0, message: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/recommend-routing') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const result = await recommendRoutingWithAi({
          provider: body?.provider || '',
          protocol: typeof body?.protocol === 'string' ? body.protocol.trim() : '',
          baseUrl: body?.baseUrl || '',
          apiKeysPool: body?.apiKeysPool || '',
          models: Array.isArray(body?.models) ? body.models : [],
          judgeModel: typeof body?.judgeModel === 'string' ? body.judgeModel.trim() : '',
          actorId: body?.actorId || actorId,
          actorRole
        });
        res.statusCode = result.ok ? 200 : 400;
        res.end(JSON.stringify(result));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/test-pool') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const result = await testKeyPool({
          provider: body?.provider || '',
          protocol: typeof body?.protocol === 'string' ? body.protocol.trim() : '',
          baseUrl: body?.baseUrl || '',
          apiKeysPool: body?.apiKeysPool || '',
          model: body?.model || '',
          modelTier: body?.modelTier || 'standard',
          actorId: body?.actorId || actorId,
          actorRole
        });
        res.statusCode = 200;
        res.end(JSON.stringify(result));
        return true;
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, message: String(err?.message || err), poolResults: [] }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/ai-providers') {
      const cfg = await getProviderConfig(false);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, config: cfg }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers') {
      try {
        const body = await readJsonBody(req);
        const updated = await saveProviderConfig(body, body?.actorId || actorId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, config: updated }));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota') {
      const mKey = urlObj.searchParams.get('month') || currentMonthKey();
      const summary = await getTokenQuotaSummary(mKey);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, ...summary }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/token-quota') {
      try {
        const body = await readJsonBody(req);
        const summary = await saveMonthlyBudget(body, body?.actorId || actorId);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, ...summary }));
        return true;
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota/quarterly-report') {
      const report = await buildQuarterlyReport();
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, report }));
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/admin/token-quota/notice-15d') {
      const mKey = urlObj.searchParams.get('month') || currentMonthKey();
      const notice = await build15DayNoticeDraft(mKey);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, notice }));
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/admin/ai-cache/clear') {
      const result = await clearResponseCache(actorId);
      res.statusCode = 200;
      res.end(JSON.stringify(result));
      return true;
    }

    return false;
  }

  return {
    seedDefaults,
    getProviderConfig,
    saveProviderConfig,
    getMonthlyBudget,
    getTokenQuotaSummary,
    saveMonthlyBudget,
    evaluateAndFireQuotaAlerts,
    chatCompletion,
    testKeyPool,
    fetchProviderAvailableModels,
    recommendRoutingWithAi,
    buildQuarterlyReport,
    build15DayNoticeDraft,
    clearResponseCache,
    handleHttpRequest
  };
}
