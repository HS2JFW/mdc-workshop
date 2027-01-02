import crypto from 'node:crypto';

export const PROVIDER_PRESETS = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter Multi-Model',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    supportsZdrHeader: true,
    noTrainingPolicyUrl: 'https://openrouter.ai/docs/features/privacy-and-logging',
    apiKeyPortalUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-xxxxxxxxxxxxxxxx...\nsk-or-v1-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'google/gemini-2.0-flash-001',
      standard: 'openai/gpt-4o-mini',
      reasoning: 'anthropic/claude-3.5-sonnet'
    }
  },
  openai: {
    id: 'openai',
    label: 'OpenAI API Direct',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://openai.com/enterprise-privacy/',
    apiKeyPortalUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx...\nsk-proj-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gpt-4o-mini',
      standard: 'gpt-4o',
      reasoning: 'o3-mini'
    }
  },
  anthropic: {
    id: 'anthropic',
    label: 'Claude AI (Anthropic Direct)',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://www.anthropic.com/legal/privacy',
    apiKeyPortalUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-api03-xxxxxxxxxxxxxxxx...\nsk-ant-api03-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'claude-haiku-4-5',
      standard: 'claude-sonnet-4-5',
      reasoning: 'claude-opus-4-1'
    }
  },
  google_gemini: {
    id: 'google_gemini',
    label: 'Google Gemini API',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: 'https://ai.google.dev/gemini-api/terms',
    apiKeyPortalUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxx...\nAIzaSyyyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gemini-2.0-flash',
      standard: 'gemini-2.5-flash',
      reasoning: 'gemini-2.5-pro'
    }
  },
  custom_api_gateway: {
    id: 'custom_api_gateway',
    label: 'API Gateway (กำหนดเอง / องค์กร)',
    baseUrl: 'https://llm.addpay.in.th/v1',
    supportsZdrHeader: false,
    noTrainingPolicyUrl: '',
    apiKeyPortalUrl: '',
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
    defaultModels: {
      fast: 'gpt-4o-mini',
      standard: 'gpt-4o',
      reasoning: 'claude-sonnet-4-5'
    }
  }
};

const PROVIDER_IDS = Object.keys(PROVIDER_PRESETS);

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

export function resolveChatEndpoint(providerId, rawBaseUrl = '') {
  const preset = PROVIDER_PRESETS[providerId] || PROVIDER_PRESETS.openrouter;
  let u = String(rawBaseUrl || '').trim() || preset.baseUrl;
  if (!u) return preset.baseUrl;
  u = u.replace(/\/+$/, '');
  if (providerId === 'anthropic') {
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
    if (providerId === 'anthropic') {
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
    task_routing_json TEXT DEFAULT '{}',
    azure_deployment TEXT DEFAULT '',
    azure_api_version TEXT DEFAULT '2024-08-01-preview',
    fast_model TEXT NOT NULL DEFAULT 'google/gemini-2.0-flash-001',
    standard_model TEXT NOT NULL DEFAULT 'openai/gpt-4o-mini',
    reasoning_model TEXT NOT NULL DEFAULT 'anthropic/claude-3.5-sonnet',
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

export function createAiGatewayEngine({
  getPgPool,
  sqliteDb,
  platformLogEngine,
  sendAdminAlertNotification,
  onSyncLegacyAiConfig,
  onSyncSocialEyeAiConfig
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
    let existingModel = 'openai/gpt-4o-mini';
    try {
      const legacy = await dbQueryOne(
        "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        [],
        "SELECT api_key, model FROM pilot_ai_config WHERE id = 'default' LIMIT 1",
        []
      );
      if (legacy?.api_key) existingKeys = String(legacy.api_key);
      if (legacy?.model && String(legacy.model).trim()) existingModel = String(legacy.model).trim();
    } catch {}

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', $1,
         'google/gemini-2.0-flash-001', $2, 'anthropic/claude-3.5-sonnet',
         1, 1, 1, 3600, 'system', $3)
       ON CONFLICT (id) DO NOTHING`,
      [existingKeys, existingModel, now],
      `INSERT OR IGNORE INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, fast_model, standard_model, reasoning_model,
         enforce_no_training, zdr_enabled, cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', 'openrouter', 'https://openrouter.ai/api/v1/chat/completions', ?,
         'google/gemini-2.0-flash-001', ?, 'anthropic/claude-3.5-sonnet',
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

    const rawProvider = String(row?.active_provider || 'openrouter');
    const activeProvider = PROVIDER_PRESETS[rawProvider] ? rawProvider : 'openrouter';

    let storedKeysMap = {};
    let storedUrlsMap = {};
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

    for (const pid of PROVIDER_IDS) {
      const preset = PROVIDER_PRESETS[pid];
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
    }

    const keys = providerRawKeys[activeProvider] || [];
    const activeBaseUrl = providerBaseUrls[activeProvider] || PROVIDER_PRESETS[activeProvider].baseUrl;

    const out = {
      id: 'default',
      activeProvider,
      baseUrl: activeBaseUrl,
      azureDeployment: row?.azure_deployment || '',
      azureApiVersion: row?.azure_api_version || '2024-08-01-preview',
      fastModel: row?.fast_model || PROVIDER_PRESETS[activeProvider].defaultModels.fast,
      standardModel: row?.standard_model || PROVIDER_PRESETS[activeProvider].defaultModels.standard,
      reasoningModel: row?.reasoning_model || PROVIDER_PRESETS[activeProvider].defaultModels.reasoning,
      enforceNoTraining: Boolean(row?.enforce_no_training ?? 1),
      zdrEnabled: Boolean(row?.zdr_enabled ?? 1),
      cacheEnabled: Boolean(row?.cache_enabled ?? 1),
      cacheTtlSeconds: Number(row?.cache_ttl_seconds ?? 3600),
      keyCount: keys.length,
      maskedKeys: keys.map((k, idx) => ({ slot: idx + 1, masked: maskKey(k) })),
      providerKeyPools,
      providerBaseUrls,
      taskRouting: normalizeTaskRouting(row?.task_routing_json),
      updatedBy: row?.updated_by || 'system',
      updatedAt: row?.updated_at || '',
      presets: PROVIDER_PRESETS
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
    const activeProvider = PROVIDER_PRESETS[body.activeProvider]
      ? body.activeProvider
      : current.activeProvider;
    const preset = PROVIDER_PRESETS[activeProvider];
    const baseUrl =
      typeof body.baseUrl === 'string' && body.baseUrl.trim()
        ? body.baseUrl.trim()
        : (current.providerBaseUrls?.[activeProvider] || preset.baseUrl);

    const nextKeysMap = {};
    const nextUrlsMap = {};
    for (const pid of PROVIDER_IDS) {
      nextKeysMap[pid] = (current._providerRawKeys?.[pid] || []).join('\n');
      nextUrlsMap[pid] = current.providerBaseUrls?.[pid] || PROVIDER_PRESETS[pid].baseUrl;
    }

    if (body.providerKeysPools && typeof body.providerKeysPools === 'object') {
      for (const pid of PROVIDER_IDS) {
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
      for (const pid of PROVIDER_IDS) {
        const u = body.providerBaseUrls[pid];
        if (typeof u === 'string' && u.trim()) {
          nextUrlsMap[pid] = u.trim();
        }
      }
    }
    nextUrlsMap[activeProvider] = baseUrl;

    const activePoolStr = nextKeysMap[activeProvider] || '';
    const fastModel = String(body.fastModel || current.fastModel).trim();
    const standardModel = String(body.standardModel || current.standardModel).trim();
    const reasoningModel = String(body.reasoningModel || current.reasoningModel).trim();
    const azureDeployment = String(body.azureDeployment ?? current.azureDeployment).trim();
    const azureApiVersion = String(body.azureApiVersion ?? current.azureApiVersion).trim();
    const enforceNoTraining = body.enforceNoTraining !== undefined ? (body.enforceNoTraining ? 1 : 0) : (current.enforceNoTraining ? 1 : 0);
    const zdrEnabled = body.zdrEnabled !== undefined ? (body.zdrEnabled ? 1 : 0) : (current.zdrEnabled ? 1 : 0);
    const cacheEnabled = body.cacheEnabled !== undefined ? (body.cacheEnabled ? 1 : 0) : (current.cacheEnabled ? 1 : 0);
    const cacheTtlSeconds = Math.max(60, Math.min(86400 * 7, Number(body.cacheTtlSeconds ?? current.cacheTtlSeconds) || 3600));

    const providerKeysJson = JSON.stringify(nextKeysMap);
    const providerUrlsJson = JSON.stringify(nextUrlsMap);
    const nextTaskRouting = normalizeTaskRouting(
      body.taskRouting && typeof body.taskRouting === 'object' ? body.taskRouting : current.taskRouting
    );
    const taskRoutingJson = JSON.stringify(nextTaskRouting);

    await dbExec(
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, provider_keys_json, provider_urls_json,
         task_routing_json, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       ON CONFLICT (id) DO UPDATE SET
         active_provider = EXCLUDED.active_provider,
         base_url = EXCLUDED.base_url,
         api_keys_pool = EXCLUDED.api_keys_pool,
         provider_keys_json = EXCLUDED.provider_keys_json,
         provider_urls_json = EXCLUDED.provider_urls_json,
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
        taskRoutingJson, azureDeployment, azureApiVersion,
        fastModel, standardModel, reasoningModel, enforceNoTraining, zdrEnabled,
        cacheEnabled, cacheTtlSeconds, actorId, now
      ],
      `INSERT INTO ai_provider_config
        (id, active_provider, base_url, api_keys_pool, provider_keys_json, provider_urls_json,
         task_routing_json, azure_deployment, azure_api_version,
         fast_model, standard_model, reasoning_model, enforce_no_training, zdr_enabled,
         cache_enabled, cache_ttl_seconds, updated_by, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active_provider = excluded.active_provider,
         base_url = excluded.base_url,
         api_keys_pool = excluded.api_keys_pool,
         provider_keys_json = excluded.provider_keys_json,
         provider_urls_json = excluded.provider_urls_json,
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
        taskRoutingJson, azureDeployment, azureApiVersion,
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
    const keys = overrideApiKey ? [overrideApiKey] : cfg._rawKeys;
    const allowNoKey = cfg.activeProvider === 'custom_api_gateway';
    if (!allowNoKey && keys.length === 0) {
      return {
        ok: false,
        status: 400,
        error: `ยังไม่ได้ตั้งค่า API Key สำหรับผู้ให้บริการ ${cfg.activeProvider} (กรุณาตั้งค่าที่เมนู ตั้งค่า → แท็บ AI Provider)`
      };
    }

    const endpointUrl = resolveChatEndpoint(cfg.activeProvider, cfg.baseUrl);
    const attemptsMax = Math.max(1, Math.min(keys.length || 1, 6));
    let lastError = 'AI Provider call failed';
    let lastStatus = 502;

    for (let attempt = 1; attempt <= attemptsMax; attempt++) {
      const keyIdx = keys.length > 0 ? (keyRotationIdx++ % keys.length) : -1;
      const activeKey = keyIdx >= 0 ? keys[keyIdx] : '';
      const keySlot = keyIdx >= 0 ? `Slot #${keyIdx + 1} (${maskKey(activeKey)})` : 'No Key (Gateway/Local)';

      const callRes = await callProviderHttp({
        providerId: cfg.activeProvider,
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
    baseUrl = '',
    apiKeysPool = '',
    model = '',
    modelTier = 'standard',
    actorId = 'admin',
    actorRole = 'admin'
  } = {}) {
    const cfg = await getProviderConfig(true);
    const providerId = PROVIDER_PRESETS[provider] ? provider : cfg.activeProvider;
    const preset = PROVIDER_PRESETS[providerId];
    const endpointUrl = resolveChatEndpoint(
      providerId,
      (typeof baseUrl === 'string' && baseUrl.trim()) || cfg.providerBaseUrls?.[providerId] || preset.baseUrl
    );
    const resolvedModel =
      (typeof model === 'string' && model.trim()) ||
      (providerId === cfg.activeProvider
        ? resolveModelForTier(cfg, modelTier)
        : preset.defaultModels[modelTier] || preset.defaultModels.standard);

    const inputKeys = typeof apiKeysPool === 'string' && apiKeysPool.trim() ? parseKeyPool(apiKeysPool) : [];
    const savedKeys = cfg._providerRawKeys?.[providerId] || [];
    const keysToTest = inputKeys.length > 0 ? inputKeys : savedKeys;
    const allowNoKey = providerId === 'custom_api_gateway';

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

    if (req.method === 'POST' && pathname === '/api/admin/ai-providers/test-pool') {
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const result = await testKeyPool({
          provider: body?.provider || '',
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
    buildQuarterlyReport,
    build15DayNoticeDraft,
    clearResponseCache,
    handleHttpRequest
  };
}
