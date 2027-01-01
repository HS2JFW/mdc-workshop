import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Server,
  Save,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Lock,
  ExternalLink,
  Key,
  Cpu,
  Eye,
  EyeOff,
  RefreshCw,
  FileText,
  ChevronDown,
  Zap,
  Check
} from 'lucide-react';
import {
  fetchAiProviderConfig,
  saveAiProviderConfig,
  testAiProviderConnection,
  testAiProviderKeyPool,
  type AiProviderConfig,
  type AiProviderId,
  type AiKeyPoolTestResult,
  type AiKeyPoolTestItem
} from '../../../services/aiGovernanceService';
import {
  fetchAiConfigFromDb,
  openRouterKeyPoolManager
} from '../data/pilotHackathonService';
import {
  parseApiKeyPool,
  maskApiKey
} from '../data/openRouterKeyPoolService';

interface ProviderUiMeta {
  id: AiProviderId;
  title: string;
  sub: string;
  defaultBaseUrl: string;
  portalLabel?: string;
  portalUrl?: string;
  keyPlaceholder: string;
  defaults: {
    fast: string;
    standard: string;
    reasoning: string;
  };
  popularModels: Array<{ id: string; name: string; desc: string }>;
}

const PROVIDER_UI_LIST: ProviderUiMeta[] = [
  {
    id: 'openrouter',
    title: 'OpenRouter Multi-Model',
    sub: 'รองรับ 200+ โมเดล + ZDR Header',
    defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    portalLabel: 'รับ API Key จาก OpenRouter',
    portalUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-xxxxxxxxxxxxxxxx...\nsk-or-v1-yyyyyyyyyyyyyyyy...',
    defaults: {
      fast: 'google/gemini-2.0-flash-001',
      standard: 'openai/gpt-4o-mini',
      reasoning: 'anthropic/claude-3.5-sonnet'
    },
    popularModels: [
      { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', desc: 'แนะนำ: เร็ว ฉลาด ประหยัด' },
      { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)', desc: 'ฟรี: ประมวลผลไว' },
      { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku', desc: 'วิเคราะห์เฉียบคม' },
      { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3', desc: 'แม่นยำสูง' }
    ]
  },
  {
    id: 'openai',
    title: 'OpenAI API Direct',
    sub: 'GPT-4o / o3-mini (Zero-Training API)',
    defaultBaseUrl: 'https://api.openai.com/v1/chat/completions',
    portalLabel: 'รับ API Key จาก OpenAI',
    portalUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx...\nsk-proj-yyyyyyyyyyyyyyyy...',
    defaults: {
      fast: 'gpt-4o-mini',
      standard: 'gpt-4o',
      reasoning: 'o3-mini'
    },
    popularModels: [
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini', desc: 'เร็วและประหยัดที่สุด' },
      { id: 'gpt-4o', name: 'GPT-4o', desc: 'สมดุลความฉลาดและคุณภาพภาษาไทย' },
      { id: 'o3-mini', name: 'o3-mini', desc: 'วิเคราะห์เชิงเหตุผลระดับสูง' }
    ]
  },
  {
    id: 'anthropic',
    title: 'Claude AI (Anthropic Direct)',
    sub: 'Claude 4.5 / 4.1 (Messages API)',
    defaultBaseUrl: 'https://api.anthropic.com/v1/messages',
    portalLabel: 'รับ API Key จาก Anthropic Console',
    portalUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-api03-xxxxxxxxxxxxxxxx...\nsk-ant-api03-yyyyyyyyyyyyyyyy...',
    defaults: {
      fast: 'claude-haiku-4-5',
      standard: 'claude-sonnet-4-5',
      reasoning: 'claude-opus-4-1'
    },
    popularModels: [
      { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5', desc: 'ตอบเร็ว ต้นทุนต่ำ' },
      { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5', desc: 'แนะนำ: ฉลาดและเขียนภาษาไทยได้ดีเยี่ยม' },
      { id: 'claude-opus-4-1', name: 'Claude Opus 4.1', desc: 'สังเคราะห์เชิงลึกและนโยบายระดับสูง' }
    ]
  },
  {
    id: 'google_gemini',
    title: 'Google Gemini API',
    sub: 'Gemini 2.5 / 2.0 Flash (Paid ZDR)',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    portalLabel: 'รับ API Key จาก Google AI Studio',
    portalUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxx...\nAIzaSyyyyyyyyyyyyyyyyy...',
    defaults: {
      fast: 'gemini-2.0-flash',
      standard: 'gemini-2.5-flash',
      reasoning: 'gemini-2.5-pro'
    },
    popularModels: [
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', desc: 'ประมวลผลไวมาก' },
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'แนะนำ: สมดุลความเร็วและคุณภาพ' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', desc: 'วิเคราะห์เอกสารยาวและเชิงลึก' }
    ]
  },
  {
    id: 'custom_api_gateway',
    title: 'API Gateway (กำหนดเอง / องค์กร)',
    sub: 'เช่น https://llm.addpay.in.th/v1',
    defaultBaseUrl: 'https://llm.addpay.in.th/v1',
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
    defaults: {
      fast: 'gpt-4o-mini',
      standard: 'gpt-4o',
      reasoning: 'claude-sonnet-4-5'
    },
    popularModels: [
      { id: 'gpt-4o-mini', name: 'gpt-4o-mini', desc: 'โมเดลเร็วผ่าน Gateway' },
      { id: 'gpt-4o', name: 'gpt-4o', desc: 'โมเดลมาตรฐานผ่าน Gateway' },
      { id: 'claude-sonnet-4-5', name: 'claude-sonnet-4-5', desc: 'โมเดลวิเคราะห์เชิงลึกผ่าน Gateway' }
    ]
  },
  {
    id: 'custom_openai_compatible',
    title: 'Self-Hosted (vLLM / Ollama)',
    sub: 'On-Premise 100% / ThaiLLM',
    defaultBaseUrl: 'http://localhost:11434/v1/chat/completions',
    keyPlaceholder: 'optional-local-key (เว้นว่างได้สำหรับ Ollama / vLLM ในเครื่อง)',
    defaults: {
      fast: 'llama3.2',
      standard: 'qwen2.5:14b',
      reasoning: 'deepseek-r1:14b'
    },
    popularModels: [
      { id: 'llama3.2', name: 'Llama 3.2', desc: 'ประมวลผลภายในเครื่องไว' },
      { id: 'qwen2.5:14b', name: 'Qwen 2.5 14B', desc: 'รองรับภาษาไทยดีเยี่ยม' },
      { id: 'deepseek-r1:14b', name: 'DeepSeek R1 14B', desc: 'คิดวิเคราะห์เชิงเหตุผลในองค์กร' }
    ]
  }
];

const PROVIDER_UI_MAP = new Map<AiProviderId, ProviderUiMeta>(
  PROVIDER_UI_LIST.map((p) => [p.id, p])
);

const DEFAULT_EVALUATOR_PROMPT = `You are an expert public policy AI evaluator.
You will evaluate a proposed project for the target: "{targetName}" (Type: {targetType}).

Based on the project description, predict the 5 core virtue scores (0.0 to 10.0) BEFORE and AFTER the project implementation.
The 5 virtues are:
- discipline
- sufficiency
- honesty
- volunteer
- gratitude

You MUST respond with a valid JSON object ONLY, strictly matching this structure (no markdown tags, no extra text):
{
  "beforeScore": number,
  "afterScore": number,
  "beforeVirtues": { "discipline": number, "sufficiency": number, "honesty": number, "volunteer": number, "gratitude": number },
  "afterVirtues": { "discipline": number, "sufficiency": number, "honesty": number, "volunteer": number, "gratitude": number },
  "reasoning": "string explaining the rationale in Thai"
}`;

const DEFAULT_GENERATOR_PROMPT = `You are an expert public policy analyst and creative project planner for Thailand.
You need to recommend an impactful project to improve the 5 core virtues (discipline, sufficiency, honesty, volunteer, gratitude) for the target: "{targetName}" (Type: {targetType}).

Propose ONE highly effective, practical, and realistic project.

You MUST respond with a valid JSON object ONLY, strictly matching this structure (no markdown tags, no extra text):
{
  "name": "string (Short, catchy project name in Thai)",
  "description": "string (Detailed description, why it's needed, and how it improves virtues, in Thai)"
}`;

export const AdminAiProviderPanel: React.FC = () => {
  const [cfg, setCfg] = useState<AiProviderConfig | null>(null);
  const [activeProvider, setActiveProvider] = useState<AiProviderId>('openrouter');
  const [providerUrlDrafts, setProviderUrlDrafts] = useState<Partial<Record<AiProviderId, string>>>(() => {
    const init: Partial<Record<AiProviderId, string>> = {};
    for (const p of PROVIDER_UI_LIST) init[p.id] = p.defaultBaseUrl;
    return init;
  });
  const [providerKeyDrafts, setProviderKeyDrafts] = useState<Partial<Record<AiProviderId, string>>>({});
  const [showApiKey, setShowApiKey] = useState(false);

  const [fastModel, setFastModel] = useState('google/gemini-2.0-flash-001');
  const [standardModel, setStandardModel] = useState('openai/gpt-4o-mini');
  const [reasoningModel, setReasoningModel] = useState('anthropic/claude-3.5-sonnet');
  const [enforceNoTraining, setEnforceNoTraining] = useState(true);
  const [zdrEnabled, setZdrEnabled] = useState(true);
  const [cacheEnabled, setCacheEnabled] = useState(true);
  const [cacheTtlSeconds, setCacheTtlSeconds] = useState(3600);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_EVALUATOR_PROMPT);
  const [generatorPrompt, setGeneratorPrompt] = useState(DEFAULT_GENERATOR_PROMPT);
  const [isPromptsExpanded, setIsPromptsExpanded] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingKeyPool, setTestingKeyPool] = useState(false);
  const [keyPoolTestResult, setKeyPoolTestResult] = useState<AiKeyPoolTestResult | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const currentMeta = PROVIDER_UI_MAP.get(activeProvider) || PROVIDER_UI_LIST[0];
  const baseUrl = providerUrlDrafts[activeProvider] ?? currentMeta.defaultBaseUrl;
  const apiKeysInput = providerKeyDrafts[activeProvider] ?? '';
  const parsedKeys = parseApiKeyPool(apiKeysInput);
  const savedPoolForActive = cfg?.providerKeyPools?.[activeProvider];
  const savedMaskedKeys =
    savedPoolForActive?.maskedKeys || (cfg?.activeProvider === activeProvider ? cfg?.maskedKeys || [] : []);
  const activeKeyCount = parsedKeys.length > 0 ? parsedKeys.length : (savedPoolForActive?.keyCount ?? savedMaskedKeys.length);

  useEffect(() => {
    void Promise.all([
      fetchAiProviderConfig().catch(() => null),
      fetchAiConfigFromDb().catch(() => null)
    ]).then(([c, legacyCfg]) => {
      if (c) {
        const normalizedActive: AiProviderId = PROVIDER_UI_MAP.has(c.activeProvider)
          ? c.activeProvider
          : 'openrouter';
        setCfg(c);
        setActiveProvider(normalizedActive);

        const nextUrls: Partial<Record<AiProviderId, string>> = {};
        for (const p of PROVIDER_UI_LIST) {
          nextUrls[p.id] = c.providerBaseUrls?.[p.id] || (p.id === normalizedActive && c.baseUrl ? c.baseUrl : p.defaultBaseUrl);
        }
        setProviderUrlDrafts(nextUrls);

        setFastModel(c.fastModel);
        setStandardModel(c.standardModel);
        setReasoningModel(c.reasoningModel);
        setEnforceNoTraining(c.enforceNoTraining);
        setZdrEnabled(c.zdrEnabled);
        setCacheEnabled(c.cacheEnabled);
        setCacheTtlSeconds(c.cacheTtlSeconds);
      }

      // Only prefill legacy OpenRouter raw key into OpenRouter draft if user has it in localStorage/legacy DB
      const localKey = typeof window !== 'undefined' ? localStorage.getItem('ai_api_key') || '' : '';
      const resolvedLegacyKey = legacyCfg?.apiKey || localKey || '';
      if (resolvedLegacyKey) {
        setProviderKeyDrafts((prev) => ({
          ...prev,
          openrouter: prev.openrouter || resolvedLegacyKey
        }));
      }

      const localSysPrompt = typeof window !== 'undefined' ? localStorage.getItem('ai_system_prompt') || '' : '';
      const localGenPrompt = typeof window !== 'undefined' ? localStorage.getItem('ai_generator_prompt') || '' : '';
      setSystemPrompt(legacyCfg?.systemPrompt || localSysPrompt || DEFAULT_EVALUATOR_PROMPT);
      setGeneratorPrompt(legacyCfg?.generatorPrompt || localGenPrompt || DEFAULT_GENERATOR_PROMPT);

      if (!c && legacyCfg?.model && legacyCfg.model !== 'openai/gpt-3.5-turbo') {
        setStandardModel(legacyCfg.model);
      }
    });
  }, []);

  const handleSelectProvider = (pid: AiProviderId) => {
    setActiveProvider(pid);
    const meta = PROVIDER_UI_MAP.get(pid);
    if (meta) {
      setProviderUrlDrafts((prev) => ({
        ...prev,
        [pid]: prev[pid] || cfg?.providerBaseUrls?.[pid] || meta.defaultBaseUrl
      }));
      // Switch 3-tier models to recommended defaults when selecting a different provider from saved activeProvider
      if (cfg && pid === cfg.activeProvider) {
        setFastModel(cfg.fastModel);
        setStandardModel(cfg.standardModel);
        setReasoningModel(cfg.reasoningModel);
      } else {
        setFastModel(meta.defaults.fast);
        setStandardModel(meta.defaults.standard);
        setReasoningModel(meta.defaults.reasoning);
      }
    }
    setKeyPoolTestResult(null);
    setFeedback(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    const cleanKey = apiKeysInput.trim().replace(/^["']|["']$/g, '');
    const cleanFastModel = fastModel.trim() || currentMeta.defaults.fast;
    const cleanStandardModel = standardModel.trim() || currentMeta.defaults.standard;
    const cleanReasoningModel = reasoningModel.trim() || currentMeta.defaults.reasoning;

    // Collect any non-empty per-provider key drafts so switching & saving preserves everything
    const providerKeysPools: Partial<Record<AiProviderId, string>> = {};
    for (const p of PROVIDER_UI_LIST) {
      const draft = (providerKeyDrafts[p.id] || '').trim().replace(/^["']|["']$/g, '');
      if (draft) providerKeysPools[p.id] = draft;
    }

    try {
      const updated = await saveAiProviderConfig({
        activeProvider,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        ...(cleanKey ? { apiKeysPool: cleanKey } : {}),
        providerKeysPools,
        providerBaseUrls: providerUrlDrafts,
        fastModel: cleanFastModel,
        standardModel: cleanStandardModel,
        reasoningModel: cleanReasoningModel,
        enforceNoTraining,
        zdrEnabled,
        cacheEnabled,
        cacheTtlSeconds,
        systemPrompt,
        generatorPrompt
      });
      setCfg(updated);

      // Sync runtime frontend state for legacy OpenRouter callers only when activeProvider is OpenRouter
      if (typeof window !== 'undefined') {
        if (activeProvider === 'openrouter' && cleanKey) {
          openRouterKeyPoolManager.setKeys(cleanKey);
          localStorage.setItem('ai_api_key', cleanKey);
        }
        localStorage.setItem('ai_model', cleanStandardModel);
        localStorage.setItem('ai_system_prompt', systemPrompt);
        localStorage.setItem('ai_generator_prompt', generatorPrompt);
        window.dispatchEvent(
          new CustomEvent('openrouter_config_changed', {
            detail: {
              apiKey: activeProvider === 'openrouter' ? cleanKey : undefined,
              model: cleanStandardModel
            }
          })
        );
      }

      const poolSuffix =
        activeKeyCount > 1
          ? ` (Multi-Key Pool ${activeKeyCount} คีย์ + Auto-Failover)`
          : activeKeyCount === 1
            ? ' (Single Key Mode)'
            : '';
      setFeedback({
        ok: true,
        msg: `บันทึกการตั้งค่า ${currentMeta.title} เรียบร้อยแล้ว${poolSuffix} — มีผลกับทั้ง AI Gateway และทุกหน้าวิเคราะห์ทันที`
      });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await testAiProviderConnection('standard');
      setFeedback({ ok: Boolean(res.ok), msg: res.message || (res.ok ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ') });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ' });
    } finally {
      setTesting(false);
    }
  };

  const handleTestKeyPool = async () => {
    const allowNoKey = activeProvider === 'custom_openai_compatible' || activeProvider === 'custom_api_gateway';
    if (!allowNoKey && activeKeyCount === 0) {
      setKeyPoolTestResult({
        ok: false,
        provider: activeProvider,
        model: standardModel.trim() || currentMeta.defaults.standard,
        endpointUrl: baseUrl,
        message: `กรุณากรอก API Key สำหรับ ${currentMeta.title} อย่างน้อย 1 คีย์ก่อนกดทดสอบรายคีย์`,
        poolResults: []
      });
      return;
    }
    setTestingKeyPool(true);
    setKeyPoolTestResult(null);
    try {
      const res = await testAiProviderKeyPool({
        provider: activeProvider,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        apiKeysPool: apiKeysInput.trim(),
        model: standardModel.trim() || currentMeta.defaults.standard,
        modelTier: 'standard'
      });
      setKeyPoolTestResult(res);
    } catch (err: unknown) {
      setKeyPoolTestResult({
        ok: false,
        provider: activeProvider,
        model: standardModel.trim() || currentMeta.defaults.standard,
        endpointUrl: baseUrl,
        message: `ข้อผิดพลาด: ${err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ'}`,
        poolResults: []
      });
    } finally {
      setTestingKeyPool(false);
    }
  };

  const handleResetPrompts = () => {
    setSystemPrompt(DEFAULT_EVALUATOR_PROMPT);
    setGeneratorPrompt(DEFAULT_GENERATOR_PROMPT);
  };

  const preset = cfg?.presets?.[activeProvider];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* Unified Single-Source-of-Truth Compliance Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)',
          border: '1px solid #a7f3d0',
          borderRadius: '14px',
          padding: '16px 18px',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: '#059669', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#065f46' }}>
              ศูนย์กลางตั้งค่า AI ทั้งระบบ (Single Source of Truth) & No-Training Enforcement
            </div>
            <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '3px', lineHeight: 1.5 }}>
              ทุกผู้ให้บริการรองรับ <strong>API Key Pool แยกอิสระ</strong> (Round-Robin Rotation & Auto-Failover เมื่อชน 429) — บันทึกครั้งเดียวซิงค์อัตโนมัติไปยังทั้ง <strong>AI Gateway / Agents</strong> และทุกหน้าวิเคราะห์ พร้อมบังคับ <code>data_collection: "deny"</code>
            </div>
          </div>
        </div>
        {preset?.noTrainingPolicyUrl && (
          <a
            href={preset.noTrainingPolicyUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '7px 12px',
              borderRadius: '8px',
              backgroundColor: '#ffffff',
              border: '1px solid #a7f3d0',
              color: '#047857',
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <span>ดู ToS / Privacy Policy</span>
            <ExternalLink size={13} />
          </a>
        )}
      </div>

      {/* Section 1: Provider Selector (6 Providers) + Base URL + Unified API Key Pool */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Server size={16} color="#2563eb" />
          <span>1. ผู้ให้บริการ AI หลัก (No Vendor Lock-in) และ API Key Pool</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
          {PROVIDER_UI_LIST.map((p) => {
            const active = activeProvider === p.id;
            const draftCount = parseApiKeyPool(providerKeyDrafts[p.id] || '').length;
            const savedCount = cfg?.providerKeyPools?.[p.id]?.keyCount ?? 0;
            const countForBadge = draftCount > 0 ? draftCount : savedCount;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProvider(p.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: '11px',
                  border: active ? '2px solid #2563eb' : '1px solid #e2e8f0',
                  backgroundColor: active ? '#eff6ff' : '#f8fafc',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '3px',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: active ? '#1d4ed8' : '#0f172a' }}>{p.title}</div>
                  {countForBadge > 0 && (
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: active ? '#dbeafe' : '#e2e8f0',
                        color: active ? '#1d4ed8' : '#334155',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      🔑 {countForBadge}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>{p.sub}</div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
              API Endpoint Base URL ({currentMeta.title})
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) =>
                setProviderUrlDrafts((prev) => ({
                  ...prev,
                  [activeProvider]: e.target.value
                }))
              }
              placeholder={currentMeta.defaultBaseUrl}
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }}
            />
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
              {activeProvider === 'anthropic'
                ? 'รองรับ Anthropic Messages API อัตโนมัติ (ระบุ /v1 หรือ /v1/messages ได้)'
                : activeProvider === 'custom_api_gateway'
                  ? 'ระบุ Base URL เช่น https://llm.addpay.in.th/v1 (ระบบต่อท้าย /chat/completions ให้อัตโนมัติ)'
                  : 'ระบบต่อท้าย /chat/completions ให้อัตโนมัติหากระบุลงท้ายด้วย /v1'}
            </div>
          </div>

          {/* Unified Per-Provider API Key Pool Editor */}
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                  <Key size={14} color="#2563eb" />
                  API Key Pool — {currentMeta.title} (Round-Robin & Auto-Failover)
                </label>
                {activeKeyCount > 1 ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 9px', borderRadius: '999px', background: '#eff6ff', color: '#1d4ed8', fontSize: '11px', fontWeight: 700, border: '1px solid #93c5fd' }}>
                    <Layers size={11} />
                    Pool: {activeKeyCount} Keys ({activeKeyCount}x + Auto Failover)
                  </span>
                ) : activeKeyCount === 1 ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 9px', borderRadius: '999px', background: '#f0fdf4', color: '#15803d', fontSize: '11px', fontWeight: 700, border: '1px solid #86efac' }}>
                    <Check size={11} />
                    Single Key Mode (1 Key)
                  </span>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 9px', borderRadius: '999px', background: '#fffbeb', color: '#b45309', fontSize: '11px', fontWeight: 700, border: '1px solid #fde68a' }}>
                    <AlertTriangle size={11} />
                    {activeProvider === 'custom_openai_compatible' || activeProvider === 'custom_api_gateway'
                      ? 'ไม่ระบุ Key (หรือใส่หาก Gateway ต้องใช้)'
                      : 'ยังไม่ได้ระบุ Key'}
                  </span>
                )}
              </div>

              {currentMeta.portalUrl && currentMeta.portalLabel && (
                <a
                  href={currentMeta.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#2563eb', textDecoration: 'none', fontWeight: 700 }}
                >
                  <span>{currentMeta.portalLabel}</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <textarea
                rows={Math.min(Math.max(parsedKeys.length + 1, 3), 7)}
                value={apiKeysInput}
                onChange={(e) =>
                  setProviderKeyDrafts((prev) => ({
                    ...prev,
                    [activeProvider]: e.target.value
                  }))
                }
                placeholder={`${currentMeta.keyPlaceholder}\n(รองรับหลายคีย์: คั่นด้วยขึ้นบรรทัดใหม่ หรือเครื่องหมายจุลภาค , — เว้นว่างเพื่อคงคีย์เดิมของค่ายนี้ในระบบ)`}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 44px 10px 12px',
                  borderRadius: '9px',
                  border: '1.5px solid #cbd5e1',
                  fontFamily: 'monospace',
                  fontSize: '12.5px',
                  lineHeight: 1.6,
                  resize: 'vertical',
                  ...({ WebkitTextSecurity: showApiKey ? 'none' : 'disc' } as React.CSSProperties)
                }}
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                style={{ position: 'absolute', right: '12px', top: '12px', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                title={showApiKey ? 'ซ่อน Key' : 'แสดง Key'}
              >
                {showApiKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {/* Masked Key Slot Chips */}
            {parsedKeys.length > 0 ? (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                {parsedKeys.map((k, idx) => (
                  <span key={idx} style={{ fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', borderRadius: '6px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155' }}>
                    <strong style={{ color: '#2563eb' }}>#{idx + 1}</strong> {maskApiKey(k)}
                  </span>
                ))}
              </div>
            ) : savedMaskedKeys.length > 0 ? (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                {savedMaskedKeys.map((k) => (
                  <span key={k.slot} style={{ fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569' }}>
                    <strong style={{ color: '#2563eb' }}>Slot #{k.slot}:</strong> {k.masked}
                  </span>
                ))}
              </div>
            ) : null}

            <div style={{ marginTop: '8px', padding: '8px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
              <Zap size={14} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                ใส่ได้ทั้งคีย์เดี่ยวหรือหลายคีย์ (คั่นด้วย <code>,</code> หรือ <code>Enter</code>) คีย์ของแต่ละผู้ให้บริการถูกเก็บแยกกันอย่างอิสระ ระบบกระจายโหลดแบบ Round-Robin และสลับคีย์อัตโนมัติเมื่อติด HTTP 429 Rate Limit
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2 & 3: 3-Tier Model Routing + No-Training + Cache + Unified Diagnostics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Cpu size={16} color="#7c3aed" />
            <span>2. Model Routing ตามความซับซ้อนของงาน (3-Tier)</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>Tier 1: Fast Model (จำแนก NLP / สรุปสั้น / ต้นทุนต่ำ)</label>
              <input value={fastModel} onChange={(e) => setFastModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>
                Tier 2: Standard Model (โมเดลหลัก — ประเมินโครงการ, Hackathon, Dashboard & Report)
              </label>
              <input value={standardModel} onChange={(e) => setStandardModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #93c5fd', fontFamily: 'monospace', fontSize: '12.5px' }} />
              {/* Quick Preset Pills for Selected Provider */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                {currentMeta.popularModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setStandardModel(m.id)}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '8px',
                      border: `1.5px solid ${standardModel === m.id ? '#2563eb' : '#e2e8f0'}`,
                      background: standardModel === m.id ? '#eff6ff' : '#ffffff',
                      color: standardModel === m.id ? '#1d4ed8' : '#475569',
                      fontSize: '11.5px',
                      fontWeight: standardModel === m.id ? 700 : 500,
                      cursor: 'pointer'
                    }}
                    title={m.desc}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#7c3aed' }}>Tier 3: Reasoning Model (Agentic AI / สังเคราะห์นโยบาย A1)</label>
              <input value={reasoningModel} onChange={(e) => setReasoningModel(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }} />
            </div>
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Lock size={16} color="#059669" />
              <span>3. ความเป็นส่วนตัว (No-Training) และ Response Caching</span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={enforceNoTraining} onChange={(e) => setEnforceNoTraining(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>บังคับห้ามนำข้อมูลไปฝึกสอนโมเดล (data_collection: "deny")</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={zdrEnabled} onChange={(e) => setZdrEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด Zero Data Retention (ZDR) เมื่อผู้ให้บริการรองรับ</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 10px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={cacheEnabled} onChange={(e) => setCacheEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด AI Response Caching ลดการใช้ Token ซ้ำ</span>
            </label>
            {cacheEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '12.5px' }}>
                <span style={{ color: '#475569' }}>อายุแคช (TTL):</span>
                <input
                  type="number"
                  min={60}
                  max={604800}
                  value={cacheTtlSeconds}
                  onChange={(e) => setCacheTtlSeconds(Number(e.target.value) || 3600)}
                  style={{ width: '96px', padding: '5px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', textAlign: 'right', fontWeight: 700 }}
                />
                <span style={{ color: '#64748b' }}>วินาที ({Math.round(cacheTtlSeconds / 60)} นาที)</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {feedback && (
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: feedback.ok ? '#047857' : '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '6px', background: feedback.ok ? '#f0fdf4' : '#fef2f2', border: `1px solid ${feedback.ok ? '#86efac' : '#fecaca'}`, padding: '8px 12px', borderRadius: '8px' }}>
                {feedback.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                <span>{feedback.msg}</span>
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTestConnection()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  border: '1px solid #a7f3d0',
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: testing ? 'wait' : 'pointer'
                }}
              >
                <CheckCircle2 size={14} />
                <span>{testing ? 'กำลังทดสอบ...' : 'ทดสอบ Provider (Gateway)'}</span>
              </button>

              <button
                type="button"
                disabled={testingKeyPool}
                onClick={() => void handleTestKeyPool()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  border: '1px solid #93c5fd',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: testingKeyPool ? 'wait' : 'pointer'
                }}
              >
                <RefreshCw size={14} className={testingKeyPool ? 'spin-animation' : ''} />
                <span>{testingKeyPool ? 'กำลังทดสอบ Key Pool...' : '⚡ ทดสอบ Key Pool รายคีย์'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer'
                }}
              >
                <Save size={15} />
                <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า AI ทั้งระบบ'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Key Latency Breakdown Box (All 6 Providers via Backend) */}
      {keyPoolTestResult && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: keyPoolTestResult.ok ? '#f0fdf4' : '#fef2f2',
            border: `1.5px solid ${keyPoolTestResult.ok ? '#86efac' : '#fecaca'}`,
            color: keyPoolTestResult.ok ? '#15803d' : '#b91c1c'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13.5px', flexWrap: 'wrap' }}>
            {keyPoolTestResult.ok ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
            <span>{keyPoolTestResult.message}</span>
            {keyPoolTestResult.endpointUrl && (
              <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 500, color: '#64748b' }}>
                ({keyPoolTestResult.endpointUrl})
              </span>
            )}
          </div>
          {keyPoolTestResult.poolResults && keyPoolTestResult.poolResults.length > 0 && (
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: `1px dashed ${keyPoolTestResult.ok ? '#bbf7d0' : '#fecaca'}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={13} color="#2563eb" />
                <span>ผลการทดสอบคีย์ใน Key Pool ({keyPoolTestResult.poolResults.length} คีย์):</span>
              </div>
              {keyPoolTestResult.poolResults.map((r: AiKeyPoolTestItem) => (
                <div
                  key={r.slot}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    padding: '6px 12px',
                    borderRadius: '7px',
                    background: r.success ? '#ffffff' : '#fff1f2',
                    border: `1px solid ${r.success ? '#dcfce7' : '#fecdd3'}`,
                    fontSize: '12px',
                    fontFamily: 'monospace'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ color: '#2563eb' }}>#{r.slot}</strong>
                    <span style={{ color: '#0f172a', fontWeight: 600 }}>{r.maskedKey}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {r.latencyMs !== undefined && (
                      <span style={{ color: '#64748b', fontSize: '11.5px', fontFamily: 'sans-serif' }}>{r.latencyMs} ms</span>
                    )}
                    {r.success ? (
                      <span style={{ color: '#16a34a', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'sans-serif' }}>
                        <CheckCircle2 size={13} /> พร้อมใช้งาน
                      </span>
                    ) : (
                      <span style={{ color: '#dc2626', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'sans-serif' }}>
                        <AlertTriangle size={13} /> {r.message}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 4 (Collapsible): Evaluator & Generator Prompts */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: isPromptsExpanded ? '18px' : '14px 18px' }}>
        <div
          onClick={() => setIsPromptsExpanded((prev) => !prev)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer', userSelect: 'none' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 34, height: 34, borderRadius: '9px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155' }}>
              <FileText size={17} />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                4. Prompt มาตรฐานสำหรับประเมินและแนะนำโครงการ (Evaluator & Generator)
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                คลิกเพื่อเปิดดูหรือแก้ไขคำสั่ง System Prompt และ Generator Prompt ที่ใช้ประเมินคุณธรรม 5 ด้าน
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isPromptsExpanded && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResetPrompts();
                }}
                style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '5px 10px', color: '#2563eb', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                คืนค่าเริ่มต้น
              </button>
            )}
            <ChevronDown
              size={18}
              color="#64748b"
              style={{ transform: isPromptsExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
            />
          </div>
        </div>

        {isPromptsExpanded && (
          <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                System Prompt (JSON Output Required)
              </label>
              <textarea
                rows={8}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.5, resize: 'vertical' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Generator Prompt (AI แนะนำโครงการ)
              </label>
              <textarea
                rows={8}
                value={generatorPrompt}
                onChange={(e) => setGeneratorPrompt(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.5, resize: 'vertical' }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
