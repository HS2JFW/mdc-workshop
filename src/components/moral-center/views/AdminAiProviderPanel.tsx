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
  type AiProviderConfig,
  type AiProviderId
} from '../../../services/aiGovernanceService';
import {
  fetchAiConfigFromDb,
  testOpenRouterConnection,
  openRouterKeyPoolManager,
  type OpenRouterTestResult
} from '../data/pilotHackathonService';
import {
  parseApiKeyPool,
  maskApiKey,
  type KeyTestResult
} from '../data/openRouterKeyPoolService';

const POPULAR_AI_MODELS = [
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', desc: 'แนะนำ: เร็ว ฉลาด ประหยัด' },
  { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)', desc: 'ฟรี: ประมวลผลไว' },
  { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku', desc: 'วิเคราะห์เฉียบคม' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3', desc: 'แม่นยำสูง' }
];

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
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKeysInput, setApiKeysInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [azureDeployment, setAzureDeployment] = useState('');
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
  const [keyPoolTestResult, setKeyPoolTestResult] = useState<OpenRouterTestResult | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const parsedKeys = parseApiKeyPool(apiKeysInput);

  useEffect(() => {
    void Promise.all([
      fetchAiProviderConfig().catch(() => null),
      fetchAiConfigFromDb().catch(() => null)
    ]).then(([c, legacyCfg]) => {
      if (c) {
        setCfg(c);
        setActiveProvider(c.activeProvider);
        setBaseUrl(c.baseUrl);
        setAzureDeployment(c.azureDeployment || '');
        setFastModel(c.fastModel);
        setStandardModel(c.standardModel);
        setReasoningModel(c.reasoningModel);
        setEnforceNoTraining(c.enforceNoTraining);
        setZdrEnabled(c.zdrEnabled);
        setCacheEnabled(c.cacheEnabled);
        setCacheTtlSeconds(c.cacheTtlSeconds);
      }

      const localKey = typeof window !== 'undefined' ? localStorage.getItem('ai_api_key') || '' : '';
      const resolvedKey = legacyCfg?.apiKey || localKey || '';
      if (resolvedKey) {
        setApiKeysInput(resolvedKey);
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
    if (cfg?.presets?.[pid]?.baseUrl) {
      setBaseUrl(cfg.presets[pid].baseUrl);
    }
    setKeyPoolTestResult(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    const cleanKey = apiKeysInput.trim().replace(/^["']|["']$/g, '');
    const cleanStandardModel = standardModel.trim() || 'openai/gpt-4o-mini';
    try {
      const updated = await saveAiProviderConfig({
        activeProvider,
        baseUrl,
        ...(cleanKey ? { apiKeysPool: cleanKey } : {}),
        azureDeployment,
        fastModel: fastModel.trim() || 'google/gemini-2.0-flash-001',
        standardModel: cleanStandardModel,
        reasoningModel: reasoningModel.trim() || 'anthropic/claude-3.5-sonnet',
        enforceNoTraining,
        zdrEnabled,
        cacheEnabled,
        cacheTtlSeconds,
        systemPrompt,
        generatorPrompt
      });
      setCfg(updated);

      // Immediately sync runtime frontend state for all 14 direct-caller modules
      if (typeof window !== 'undefined') {
        if (cleanKey) {
          openRouterKeyPoolManager.setKeys(cleanKey);
          localStorage.setItem('ai_api_key', cleanKey);
        }
        localStorage.setItem('ai_model', cleanStandardModel);
        localStorage.setItem('ai_system_prompt', systemPrompt);
        localStorage.setItem('ai_generator_prompt', generatorPrompt);
        window.dispatchEvent(
          new CustomEvent('openrouter_config_changed', {
            detail: { apiKey: cleanKey, model: cleanStandardModel }
          })
        );
      }

      const poolSuffix =
        parsedKeys.length > 1
          ? ` (Multi-Key Pool ${parsedKeys.length} คีย์ + Auto-Failover)`
          : parsedKeys.length === 1
            ? ' (Single Key Mode)'
            : '';
      setFeedback({
        ok: true,
        msg: `บันทึกและซิงค์การตั้งค่า AI ทั้งระบบเรียบร้อยแล้ว${poolSuffix} — มีผลกับทั้ง AI Gateway และทุกหน้าวิเคราะห์ทันที`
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
    if (!apiKeysInput.trim()) {
      setKeyPoolTestResult({
        success: false,
        message: 'กรุณากรอก OpenRouter API Key อย่างน้อย 1 คีย์ก่อนกดทดสอบรายคีย์'
      });
      return;
    }
    setTestingKeyPool(true);
    setKeyPoolTestResult(null);
    try {
      const res = await testOpenRouterConnection(apiKeysInput.trim(), standardModel.trim() || 'openai/gpt-4o-mini');
      setKeyPoolTestResult(res);
    } catch (err: unknown) {
      setKeyPoolTestResult({
        success: false,
        message: `ข้อผิดพลาด: ${err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ'}`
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
  const activeKeyCount = parsedKeys.length > 0 ? parsedKeys.length : (cfg?.keyCount ?? 0);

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
              ตั้งค่าเพียงจุดเดียวที่หน้านี้ — บันทึกครั้งเดียวซิงค์อัตโนมัติไปยังทั้ง <strong>AI Gateway / Agents</strong> และ
              <strong> ระบบประเมินโครงการ, Hackathon, Dashboard/Synergy Generator และ Report Copilot</strong> พร้อมบังคับ <code>data_collection: "deny"</code>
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

      {/* Section 1: Provider Selector + Base URL + Unified API Key Pool */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Server size={16} color="#2563eb" />
          <span>1. ผู้ให้บริการ AI หลัก (No Vendor Lock-in) และ API Key Pool</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
          {(
            [
              ['openrouter', 'OpenRouter Multi-Model', 'รองรับ 200+ โมเดล + ZDR Header'],
              ['openai', 'OpenAI API Direct', 'GPT-4o / o3-mini (Zero-Training API)'],
              ['azure_openai', 'Azure OpenAI Service', 'องค์กรภาครัฐ + Data Residency'],
              ['google_gemini', 'Google Gemini API', 'Gemini 2.5 / 2.0 Flash (Paid ZDR)'],
              ['custom_openai_compatible', 'Self-Hosted (vLLM / Ollama)', 'On-Premise 100% / ThaiLLM']
            ] as Array<[AiProviderId, string, string]>
          ).map(([id, title, sub]) => {
            const active = activeProvider === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectProvider(id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: '11px',
                  border: active ? '2px solid #2563eb' : '1px solid #e2e8f0',
                  backgroundColor: active ? '#eff6ff' : '#f8fafc',
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 800, color: active ? '#1d4ed8' : '#0f172a' }}>{title}</div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{sub}</div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
              API Endpoint Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://openrouter.ai/api/v1/chat/completions"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: '12.5px' }}
            />
          </div>

          {activeProvider === 'azure_openai' && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Azure Deployment Name
              </label>
              <input
                type="text"
                value={azureDeployment}
                onChange={(e) => setAzureDeployment(e.target.value)}
                placeholder="gpt-4o-mini-prod"
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              />
            </div>
          )}

          {/* Unified API Key Pool Editor */}
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
                  <Key size={14} color="#2563eb" />
                  API Key Pool (Round-Robin Rotation & Auto-Failover)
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
                    ยังไม่ได้ระบุ Key
                  </span>
                )}
              </div>

              {activeProvider === 'openrouter' && (
                <a
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#2563eb', textDecoration: 'none', fontWeight: 700 }}
                >
                  <span>รับ API Key จาก OpenRouter</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <textarea
                rows={Math.min(Math.max(parsedKeys.length + 1, 3), 7)}
                value={apiKeysInput}
                onChange={(e) => setApiKeysInput(e.target.value)}
                placeholder={'sk-or-v1-xxxxxxxxxxxxxxxx...\nsk-or-v1-yyyyyyyyyyyyyyyy...\n(รองรับหลายคีย์: คั่นด้วยขึ้นบรรทัดใหม่ หรือเครื่องหมายจุลภาค , — เว้นว่างเพื่อคงคีย์เดิมในระบบ)'}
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
            ) : cfg && cfg.maskedKeys.length > 0 ? (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                {cfg.maskedKeys.map((k) => (
                  <span key={k.slot} style={{ fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#f1f5f9', color: '#475569' }}>
                    Slot #{k.slot}: {k.masked}
                  </span>
                ))}
              </div>
            ) : null}

            <div style={{ marginTop: '8px', padding: '8px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
              <Zap size={14} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                ใส่ได้ทั้งคีย์เดี่ยวหรือหลายคีย์ (คั่นด้วย <code>,</code> หรือ <code>Enter</code>) ระบบกระจายโหลดแบบ Round-Robin และสลับคีย์อัตโนมัติเมื่อติด HTTP 429 Rate Limit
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
              {/* Quick Preset Pills for Standard Model */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                {POPULAR_AI_MODELS.map((m) => (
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

              {activeProvider === 'openrouter' && (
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
              )}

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

      {/* Per-Key Latency Breakdown Box (OpenRouter) */}
      {keyPoolTestResult && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: keyPoolTestResult.success ? '#f0fdf4' : '#fef2f2',
            border: `1.5px solid ${keyPoolTestResult.success ? '#86efac' : '#fecaca'}`,
            color: keyPoolTestResult.success ? '#15803d' : '#b91c1c'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13.5px' }}>
            {keyPoolTestResult.success ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
            <span>{keyPoolTestResult.message}</span>
          </div>
          {keyPoolTestResult.poolResults && keyPoolTestResult.poolResults.length > 0 && (
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: `1px dashed ${keyPoolTestResult.success ? '#bbf7d0' : '#fecaca'}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={13} color="#2563eb" />
                <span>ผลการทดสอบคีย์ใน Key Pool ({keyPoolTestResult.poolResults.length} คีย์):</span>
              </div>
              {keyPoolTestResult.poolResults.map((r: KeyTestResult, idx: number) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 12px',
                    borderRadius: '7px',
                    background: r.success ? '#ffffff' : '#fff1f2',
                    border: `1px solid ${r.success ? '#dcfce7' : '#fecdd3'}`,
                    fontSize: '12px',
                    fontFamily: 'monospace'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ color: '#2563eb' }}>#{idx + 1}</strong>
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
