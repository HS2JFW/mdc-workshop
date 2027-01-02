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
  Zap,
  Check,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw
} from 'lucide-react';
import {
  fetchAiProviderConfig,
  saveAiProviderConfig,
  testAiProviderConnection,
  testAiProviderKeyPool,
  fetchSocialEyeAiSettings,
  testSocialEyeLlmConnection,
  DEFAULT_AI_TASK_ROUTING,
  type AiProviderConfig,
  type AiProviderId,
  type AiKeyPoolTestResult,
  type AiKeyPoolTestItem,
  type AiTaskKey,
  type AiTaskRoutingMap,
  type ModelTier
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
  }
];

const PROVIDER_UI_MAP = new Map<AiProviderId, ProviderUiMeta>(
  PROVIDER_UI_LIST.map((p) => [p.id, p])
);

interface AiTaskMetaItem {
  key: AiTaskKey;
  num: string;
  title: string;
  location: string;
  detail: string;
  defaultTier: ModelTier;
  subItems?: string[];
  note?: string;
}

const AI_TASK_META_LIST: AiTaskMetaItem[] = [
  {
    key: 'unstructured_ingest',
    num: '1',
    title: 'แปลงไฟล์เป็นตาราง (Unstructured Ingest)',
    location: 'Dataset → นำเข้าไฟล์',
    detail: 'Multimodal AI อ่านไฟล์ PDF, รูปภาพ (PNG/JPG/WebP), DOCX, TXT และ HTML ร่วมกับคำสั่งผู้ใช้ แล้วสกัดเป็นคอลัมน์และแถวข้อมูลมาตรฐานเข้าคลัง DuckDB อัตโนมัติ',
    defaultTier: 'standard'
  },
  {
    key: 'synergy_dashboard',
    num: '2',
    title: 'Data Synergy & Dashboard Generator',
    location: 'Dataset → Synergy / วิเคราะห์',
    detail: 'วิเคราะห์สหสัมพันธ์ระหว่างข้อมูลเชิงพื้นที่ ศคธ. × หน่วยงานภายนอก 77 จังหวัด สังเคราะห์ข้อเสนอแนะเชิงนโยบาย และออกแบบ Blueprint กราฟ แผนที่ และ KPI บนหน้าวิเคราะห์',
    defaultTier: 'reasoning'
  },
  {
    key: 'project_grant',
    num: '3',
    title: 'ประเมินโครงการ & ร่างข้อเสนอขอทุน',
    location: 'กิจกรรม / Hackathon / เขียนโครงการ',
    detail: 'ประเมินผลกระทบคุณธรรม 5 ด้าน (ก่อน/หลัง), แนะนำแนวคิดโครงการ, ตรวจข้อเสนอ Hackathon ตามเกณฑ์ Rubric และดึงบริบทแหล่งทุนมาร่างข้อเสนอโครงการ 16 หัวข้อ',
    defaultTier: 'standard'
  },
  {
    key: 'report_copilot',
    num: '4',
    title: 'Report & Chart Copilot',
    location: 'รายงาน (Report Studio)',
    detail: 'รับคำสั่งภาษาไทยเพื่อปรับแต่งโครงสร้างเนื้อหารายงาน สรุปผู้บริหาร สไลด์นำเสนอ รวมถึงปรับชนิดกราฟ หัวข้อ สี คำอธิบาย และชุดข้อมูลในแต่ละบล็อกกราฟ',
    defaultTier: 'standard'
  },
  {
    key: 'socialeye_nlp',
    num: '5',
    title: 'SocialEye & NLP Classifier',
    location: 'Social Eye',
    detail: 'จำแนกข่าวสาร ข้อร้องเรียน และข้อเสนอแนะเป็นความรู้สึกบวก/กลาง/ลบ ให้คะแนนความรุนแรง 1–5 คะแนนความพึงพอใจ และระบุมิติคุณธรรม 5 ด้านอัตโนมัติ',
    defaultTier: 'fast',
    note: 'System Prompts (3 Agents) และเกณฑ์ Rubric ของ SocialEye ยังปรับแต่งได้ที่แท็บ "5. ตั้งค่า Social Eye → Prompts & Rubrics AI"'
  },
  {
    key: 'agentic_ai',
    num: '6',
    title: 'Agentic AI (4 ตัวแทนทำงานอัตโนมัติ)',
    location: 'ตั้งค่า → 2. จัดการตัวแทน AI',
    detail: 'วางแผนหลายขั้นตอนและเรียกใช้เครื่องมือเองได้ (สืบค้น DB ศคธ., External API, SocialEye, เอกสารแนบ) ส่งงานอ่อนไหวเข้าคิวอนุมัติ HITL',
    defaultTier: 'reasoning',
    subItems: [
      'นักวิเคราะห์นโยบายและ Data Synergy (Reasoning • จันทร์ 07:00)',
      'นักวิเคราะห์สัญญาณสังคม & ข้อร้องเรียน NLP (Fast • ทุก 6 ชม.)',
      'ผู้ประเมินและที่ปรึกษาโครงการคุณธรรม (Standard)',
      'ผู้สังเคราะห์รายงานผู้บริหาร Executive Brief (Reasoning • ศุกร์ 08:00)'
    ]
  }
];

const TIER_BADGE_STYLE: Record<ModelTier, { label: string; color: string; bg: string; border: string }> = {
  fast: { label: 'Fast', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0' },
  standard: { label: 'Standard', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
  reasoning: { label: 'Reasoning', color: '#6d28d9', bg: '#f5f3ff', border: '#ddd6fe' }
};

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
  const [taskRouting, setTaskRouting] = useState<AiTaskRoutingMap>(() => ({
    unstructured_ingest: { ...DEFAULT_AI_TASK_ROUTING.unstructured_ingest },
    synergy_dashboard: { ...DEFAULT_AI_TASK_ROUTING.synergy_dashboard },
    project_grant: { ...DEFAULT_AI_TASK_ROUTING.project_grant },
    report_copilot: { ...DEFAULT_AI_TASK_ROUTING.report_copilot },
    socialeye_nlp: { ...DEFAULT_AI_TASK_ROUTING.socialeye_nlp },
    agentic_ai: { ...DEFAULT_AI_TASK_ROUTING.agentic_ai }
  }));
  const [customModeTasks, setCustomModeTasks] = useState<Record<AiTaskKey, boolean>>({
    unstructured_ingest: false,
    synergy_dashboard: false,
    project_grant: false,
    report_copilot: false,
    socialeye_nlp: false,
    agentic_ai: false
  });
  const [isAdvanceOpen, setIsAdvanceOpen] = useState(false);

  // SocialEye AI Gateway & Embedding Model state (inside Advance Row 5)
  const [socialEyeSyncFromPrimary, setSocialEyeSyncFromPrimary] = useState(true);
  const [socialEyeEndpoint, setSocialEyeEndpoint] = useState('https://llm.addpay.in.th/v1');
  const [socialEyeApiKey, setSocialEyeApiKey] = useState('');
  const [socialEyeEmbeddingModel, setSocialEyeEmbeddingModel] = useState('embeded');
  const [socialEyeUpdatedBy, setSocialEyeUpdatedBy] = useState('');
  const [testingSocialEye, setTestingSocialEye] = useState(false);
  const [socialEyeTestResult, setSocialEyeTestResult] = useState<{
    status: string;
    message: string;
    models?: string[];
  } | null>(null);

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
      fetchAiConfigFromDb().catch(() => null),
      fetchSocialEyeAiSettings().catch(() => null)
    ]).then(([c, legacyCfg, seCfg]) => {
      if (seCfg) {
        if (seCfg.llm_endpoint) setSocialEyeEndpoint(seCfg.llm_endpoint);
        if (seCfg.llm_embedding_model) setSocialEyeEmbeddingModel(seCfg.llm_embedding_model);
        if (seCfg.updated_by) setSocialEyeUpdatedBy(seCfg.updated_by);
      }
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
        if (c.taskRouting) {
          const mergedRouting: AiTaskRoutingMap = {
            unstructured_ingest: { ...DEFAULT_AI_TASK_ROUTING.unstructured_ingest, ...c.taskRouting.unstructured_ingest },
            synergy_dashboard: { ...DEFAULT_AI_TASK_ROUTING.synergy_dashboard, ...c.taskRouting.synergy_dashboard },
            project_grant: { ...DEFAULT_AI_TASK_ROUTING.project_grant, ...c.taskRouting.project_grant },
            report_copilot: { ...DEFAULT_AI_TASK_ROUTING.report_copilot, ...c.taskRouting.report_copilot },
            socialeye_nlp: { ...DEFAULT_AI_TASK_ROUTING.socialeye_nlp, ...c.taskRouting.socialeye_nlp },
            agentic_ai: { ...DEFAULT_AI_TASK_ROUTING.agentic_ai, ...c.taskRouting.agentic_ai }
          };
          setTaskRouting(mergedRouting);
          setCustomModeTasks({
            unstructured_ingest: Boolean(mergedRouting.unstructured_ingest.customModel?.trim()),
            synergy_dashboard: Boolean(mergedRouting.synergy_dashboard.customModel?.trim()),
            project_grant: Boolean(mergedRouting.project_grant.customModel?.trim()),
            report_copilot: Boolean(mergedRouting.report_copilot.customModel?.trim()),
            socialeye_nlp: Boolean(mergedRouting.socialeye_nlp.customModel?.trim()),
            agentic_ai: Boolean(mergedRouting.agentic_ai.customModel?.trim())
          });
        }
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
        taskRouting,
        socialEyeGateway: {
          syncFromPrimary: socialEyeSyncFromPrimary,
          endpoint: socialEyeEndpoint.trim(),
          ...(socialEyeApiKey.trim() && !socialEyeApiKey.includes('••')
            ? { apiKey: socialEyeApiKey.trim() }
            : {}),
          embeddingModel: socialEyeEmbeddingModel.trim()
        }
      });
      setCfg(updated);
      if (!socialEyeSyncFromPrimary && socialEyeApiKey.trim()) {
        setSocialEyeApiKey('');
      }

      // Sync runtime frontend state for legacy OpenRouter callers only when activeProvider is OpenRouter
      if (typeof window !== 'undefined') {
        if (activeProvider === 'openrouter' && cleanKey) {
          openRouterKeyPoolManager.setKeys(cleanKey);
          localStorage.setItem('ai_api_key', cleanKey);
        }
        localStorage.setItem('ai_model', cleanStandardModel);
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

  const handleTestSocialEye = async () => {
    setTestingSocialEye(true);
    setSocialEyeTestResult(null);
    try {
      const res = await testSocialEyeLlmConnection();
      setSocialEyeTestResult(res);
    } catch (err: unknown) {
      setSocialEyeTestResult({
        status: 'error',
        message: `ทดสอบการเชื่อมต่อ SocialEye ไม่สำเร็จ: ${err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ'}`,
        models: []
      });
    } finally {
      setTestingSocialEye(false);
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
    const allowNoKey = activeProvider === 'custom_api_gateway';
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

  const preset = cfg?.presets?.[activeProvider];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* Unified Single-Source-of-Truth Compliance Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)',
          border: '1px solid #a7f3d0',
          borderRadius: '14px',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: '#059669', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ShieldCheck size={22} />
          </div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: '#065f46' }}>
            ศูนย์กลางตั้งค่า AI ทั้งระบบ (Single Source of Truth) & No-Training Enforcement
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px', marginBottom: '14px' }}>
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
                    {activeProvider === 'custom_api_gateway'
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

      {/* Section 2 (Full Width): 3-Tier Model Routing + Integrated Advance Panel */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Cpu size={16} color="#7c3aed" />
          <span>2. Model Routing ตามความซับซ้อนของงาน (3-Tier)</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', alignItems: 'start' }}>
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

        {/* Bottom Advance Toggle Bar (Inside the same Section 2 frame) */}
        <div
          style={{
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <button
            type="button"
            onClick={() => setIsAdvanceOpen((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              borderRadius: '9px',
              border: isAdvanceOpen ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
              backgroundColor: isAdvanceOpen ? '#f5f3ff' : '#f8fafc',
              color: isAdvanceOpen ? '#6d28d9' : '#334155',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              fontFamily: "'Kanit', sans-serif"
            }}
            title="เปิดดูรายละเอียดงาน AI ทั้ง 6 กลุ่ม และปรับโมเดลแยกเฉพาะแต่ละงาน"
          >
            <SlidersHorizontal size={14} />
            <span>Advance</span>
            {(() => {
              const overrideCount = AI_TASK_META_LIST.filter((item) => {
                const r = taskRouting[item.key];
                return Boolean(customModeTasks[item.key]) || Boolean(r?.customModel?.trim()) || (r?.tier && r.tier !== item.defaultTier);
              }).length;
              if (overrideCount === 0) return null;
              return (
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '0px 6px',
                    borderRadius: '999px',
                    backgroundColor: '#7c3aed',
                    color: '#ffffff',
                    fontWeight: 800
                  }}
                >
                  {overrideCount}
                </span>
              );
            })()}
            {isAdvanceOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {isAdvanceOpen && (
            <button
              type="button"
              onClick={() => {
                setTaskRouting({
                  unstructured_ingest: { ...DEFAULT_AI_TASK_ROUTING.unstructured_ingest },
                  synergy_dashboard: { ...DEFAULT_AI_TASK_ROUTING.synergy_dashboard },
                  project_grant: { ...DEFAULT_AI_TASK_ROUTING.project_grant },
                  report_copilot: { ...DEFAULT_AI_TASK_ROUTING.report_copilot },
                  socialeye_nlp: { ...DEFAULT_AI_TASK_ROUTING.socialeye_nlp },
                  agentic_ai: { ...DEFAULT_AI_TASK_ROUTING.agentic_ai }
                });
                setCustomModeTasks({
                  unstructured_ingest: false,
                  synergy_dashboard: false,
                  project_grant: false,
                  report_copilot: false,
                  socialeye_nlp: false,
                  agentic_ai: false
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#475569',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <RotateCcw size={13} />
              <span>คืนค่าตาม 3-Tier</span>
            </button>
          )}
        </div>

        {/* Expanded Advance 6-Workload AI Routing Details (Same Frame) */}
        {isAdvanceOpen && (
          <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px dashed #ddd6fe', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: 32, height: 32, borderRadius: '9px', backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', color: '#6d28d9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <SlidersHorizontal size={16} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                  รายละเอียดและการกำหนดโมเดล AI แยกตามกลุ่มงาน (Advance — 6 กลุ่มงานที่ใช้ AI จริง)
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  เลือก Tier (Fast / Standard / Reasoning) หรือกรอกชื่อโมเดลเฉพาะ (Override) แยกตามแต่ละส่วนของระบบได้ทันที • ส่วนคิวอนุมัติ HITL และโควตา Token ไม่เรียก AI วิเคราะห์งาน
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {AI_TASK_META_LIST.map((item) => {
                const rule = taskRouting[item.key] || { tier: item.defaultTier, customModel: '' };
                const tierModelName =
                  rule.tier === 'fast'
                    ? fastModel
                    : rule.tier === 'reasoning'
                      ? reasoningModel
                      : standardModel;
                const effectiveModel = rule.customModel?.trim() || tierModelName || '-';
                const tierStyle = TIER_BADGE_STYLE[rule.tier];
                const isCustomMode = Boolean(customModeTasks[item.key]) || Boolean(rule.customModel?.trim());
                const isCustomOverride = Boolean(rule.customModel?.trim());

                return (
                  <div
                    key={item.key}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      backgroundColor: isCustomMode ? '#faf5ff' : '#f8fafc',
                      border: isCustomMode ? '1.5px solid #c4b5fd' : '1px solid #e2e8f0'
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(280px, 1.45fr) minmax(260px, 1fr)',
                        gap: '14px',
                        alignItems: 'center'
                      }}
                    >
                    {/* Left: Workload Details */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '6px',
                            backgroundColor: tierStyle.bg,
                            color: tierStyle.color,
                            border: `1px solid ${tierStyle.border}`,
                            fontSize: '11.5px',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {item.num}
                        </span>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>{item.title}</span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#475569',
                            backgroundColor: '#ffffff',
                            border: '1px solid #cbd5e1',
                            padding: '1px 8px',
                            borderRadius: '999px'
                          }}
                        >
                          {item.location}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                        {item.detail}
                      </div>

                      {item.subItems && item.subItems.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '3px' }}>
                          {item.subItems.map((sub, i) => (
                            <span
                              key={i}
                              style={{
                                fontSize: '10.5px',
                                color: '#334155',
                                backgroundColor: '#ffffff',
                                border: '1px solid #e2e8f0',
                                padding: '2px 7px',
                                borderRadius: '6px'
                              }}
                            >
                              • {sub}
                            </span>
                          ))}
                        </div>
                      )}

                      {item.note && (
                        <div style={{ fontSize: '11px', color: '#0369a1', fontStyle: 'italic' }}>
                          * {item.note}
                        </div>
                      )}
                    </div>

                    {/* Right: Tier Selector (Fast / Standard / Reasoning / Custom) + Conditional Textbox */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'inline-flex', gap: '4px', flexWrap: 'wrap' }}>
                          {(['fast', 'standard', 'reasoning'] as ModelTier[]).map((t) => {
                            const active = !isCustomMode && rule.tier === t;
                            const st = TIER_BADGE_STYLE[t];
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => {
                                  setCustomModeTasks((prev) => ({ ...prev, [item.key]: false }));
                                  setTaskRouting((prev) => ({
                                    ...prev,
                                    [item.key]: { tier: t, customModel: '' }
                                  }));
                                }}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '7px',
                                  border: active ? `1.5px solid ${st.color}` : '1px solid #cbd5e1',
                                  backgroundColor: active ? st.bg : '#ffffff',
                                  color: active ? st.color : '#64748b',
                                  fontSize: '11.5px',
                                  fontWeight: active ? 800 : 600,
                                  cursor: 'pointer',
                                  fontFamily: "'Kanit', sans-serif"
                                }}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              setCustomModeTasks((prev) => ({ ...prev, [item.key]: true }));
                            }}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '7px',
                              border: isCustomMode ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                              backgroundColor: isCustomMode ? '#f5f3ff' : '#ffffff',
                              color: isCustomMode ? '#6d28d9' : '#64748b',
                              fontSize: '11.5px',
                              fontWeight: isCustomMode ? 800 : 600,
                              cursor: 'pointer',
                              fontFamily: "'Kanit', sans-serif"
                            }}
                          >
                            Custom
                          </button>
                        </div>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: isCustomOverride ? '#6d28d9' : isCustomMode ? '#b45309' : '#047857',
                            backgroundColor: isCustomOverride ? '#ede9fe' : isCustomMode ? '#fffbeb' : '#ecfdf5',
                            border: `1px solid ${isCustomOverride ? '#c4b5fd' : isCustomMode ? '#fde68a' : '#a7f3d0'}`,
                            padding: '2px 7px',
                            borderRadius: '999px'
                          }}
                        >
                          {isCustomOverride ? 'Custom Override' : isCustomMode ? 'กรอกชื่อโมเดล' : 'ตาม 3-Tier'}
                        </span>
                      </div>

                      {isCustomMode && (
                        <input
                          type="text"
                          value={rule.customModel}
                          onChange={(e) =>
                            setTaskRouting((prev) => ({
                              ...prev,
                              [item.key]: { ...prev[item.key], customModel: e.target.value }
                            }))
                          }
                          placeholder={`ระบุชื่อโมเดลเฉพาะ (หากเว้นว่างจะใช้ ${tierModelName || item.defaultTier})`}
                          style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            padding: '7px 10px',
                            borderRadius: '8px',
                            border: '1.5px solid #8b5cf6',
                            backgroundColor: '#ffffff',
                            fontFamily: 'monospace',
                            fontSize: '12px',
                            color: '#0f172a'
                          }}
                        />
                      )}

                      <div style={{ fontSize: '11px', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                        <span>โมเดลที่ใช้งานจริง:</span>
                        <code
                          style={{
                            color: isCustomOverride ? '#6d28d9' : tierStyle.color,
                            backgroundColor: isCustomOverride ? '#f5f3ff' : tierStyle.bg,
                            border: `1px solid ${isCustomOverride ? '#ddd6fe' : tierStyle.border}`,
                            padding: '1px 6px',
                            borderRadius: '5px',
                            fontWeight: 700
                          }}
                        >
                          {effectiveModel}
                        </code>
                      </div>
                    </div>
                    </div>

                    {/* SocialEye AI Model & API Gateway Sub-Panel (Inside Row 5) */}
                    {item.key === 'socialeye_nlp' && (
                      <div
                        style={{
                          marginTop: '2px',
                          paddingTop: '12px',
                          borderTop: '1px dashed #cbd5e1',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#1e3a8a' }}>
                              SocialEye AI Model &amp; API Gateway (มีผลทันทีกับระบบให้คะแนน ถาม-ตอบ และร่างรายงาน)
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              เมื่อกดบันทึกการตั้งค่า AI ด้านล่าง ระบบจะซิงค์ Endpoint, API Key, โมเดลของข้อ 5 และ Embedding Model เข้าไปยัง SocialEye ทันที
                            </div>
                          </div>
                          {socialEyeUpdatedBy && (
                            <span style={{ fontSize: '10.5px', color: '#64748b', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', padding: '2px 8px', borderRadius: '999px' }}>
                              แก้ไขล่าสุดโดย: {socialEyeUpdatedBy}
                            </span>
                          )}
                        </div>

                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 11px',
                            borderRadius: '8px',
                            backgroundColor: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            cursor: 'pointer',
                            width: 'fit-content'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={socialEyeSyncFromPrimary}
                            onChange={(e) => setSocialEyeSyncFromPrimary(e.target.checked)}
                          />
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af' }}>
                            ใช้ Endpoint &amp; API Key จากศูนย์กลาง (ข้อ 1) อัตโนมัติ
                          </span>
                        </label>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                          {!socialEyeSyncFromPrimary && (
                            <>
                              <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                                  API Endpoint URL (SocialEye Override)
                                </label>
                                <input
                                  type="url"
                                  value={socialEyeEndpoint}
                                  onChange={(e) => setSocialEyeEndpoint(e.target.value)}
                                  placeholder="https://llm.addpay.in.th/v1"
                                  style={{
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '7px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: '#ffffff',
                                    fontFamily: 'monospace',
                                    fontSize: '12px'
                                  }}
                                />
                              </div>
                              <div>
                                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                                  API Key (Secret — เว้นไว้หากไม่เปลี่ยน)
                                </label>
                                <input
                                  type="password"
                                  value={socialEyeApiKey}
                                  onChange={(e) => setSocialEyeApiKey(e.target.value)}
                                  placeholder="sk-..."
                                  style={{
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '7px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid #cbd5e1',
                                    backgroundColor: '#ffffff',
                                    fontFamily: 'monospace',
                                    fontSize: '12px'
                                  }}
                                />
                              </div>
                            </>
                          )}
                          <div>
                            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                              Embedding Model
                            </label>
                            <input
                              type="text"
                              value={socialEyeEmbeddingModel}
                              onChange={(e) => setSocialEyeEmbeddingModel(e.target.value)}
                              placeholder="embeded"
                              style={{
                                width: '100%',
                                boxSizing: 'border-box',
                                padding: '7px 10px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                fontFamily: 'monospace',
                                fontSize: '12px'
                              }}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                            <button
                              type="button"
                              disabled={testingSocialEye}
                              onClick={() => void handleTestSocialEye()}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '7px 13px',
                                borderRadius: '8px',
                                border: '1px solid #93c5fd',
                                backgroundColor: '#ffffff',
                                color: '#1d4ed8',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: testingSocialEye ? 'wait' : 'pointer',
                                fontFamily: "'Kanit', sans-serif"
                              }}
                            >
                              <RefreshCw size={13} className={testingSocialEye ? 'spin-animation' : ''} />
                              <span>{testingSocialEye ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ & ดึงรายชื่อโมเดล (SocialEye)'}</span>
                            </button>
                          </div>
                        </div>

                        {socialEyeTestResult && (
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '9px',
                              backgroundColor: socialEyeTestResult.status === 'success' ? '#ecfdf5' : '#fef2f2',
                              border: `1px solid ${socialEyeTestResult.status === 'success' ? '#a7f3d0' : '#fecaca'}`,
                              color: socialEyeTestResult.status === 'success' ? '#065f46' : '#991b1b',
                              fontSize: '12px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px'
                            }}
                          >
                            <div style={{ fontWeight: 700 }}>{socialEyeTestResult.message}</div>
                            {socialEyeTestResult.models && socialEyeTestResult.models.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                <span style={{ fontSize: '11px', color: '#475569' }}>
                                  คลิกเลือกโมเดลเพื่อเปิดโหมด Custom และใส่ในช่องโมเดลของข้อ 5:
                                </span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                  {socialEyeTestResult.models.map((m) => (
                                    <button
                                      key={m}
                                      type="button"
                                      onClick={() => {
                                        setCustomModeTasks((prev) => ({ ...prev, socialeye_nlp: true }));
                                        setTaskRouting((prev) => ({
                                          ...prev,
                                          socialeye_nlp: { ...prev.socialeye_nlp, customModel: m }
                                        }));
                                      }}
                                      style={{
                                        padding: '3px 8px',
                                        borderRadius: '6px',
                                        border: '1px solid #cbd5e1',
                                        backgroundColor: '#ffffff',
                                        color: '#1e293b',
                                        fontSize: '11px',
                                        fontFamily: 'monospace',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      {m}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Section 3 (Full Width): No-Training + Cache + Unified Diagnostics & Save */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Lock size={16} color="#059669" />
            <span>3. ความเป็นส่วนตัว (No-Training) และ Response Caching</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={enforceNoTraining} onChange={(e) => setEnforceNoTraining(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>บังคับห้ามนำข้อมูลไปฝึกสอนโมเดล (data_collection: "deny")</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={zdrEnabled} onChange={(e) => setZdrEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด Zero Data Retention (ZDR) เมื่อผู้ให้บริการรองรับ</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={cacheEnabled} onChange={(e) => setCacheEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด AI Response Caching ลดการใช้ Token ซ้ำ</span>
            </label>
          </div>
          {cacheEnabled && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '12.5px' }}>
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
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
    </div>
  );
};
