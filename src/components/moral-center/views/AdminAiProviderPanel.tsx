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
  RotateCcw,
  Sparkles,
  Plus,
  Trash2,
  Download,
  ArrowRight
} from 'lucide-react';
import {
  fetchAiProviderConfig,
  saveAiProviderConfig,
  testAiProviderConnection,
  testAiProviderKeyPool,
  fetchProviderAvailableModels,
  recommendAiModelRouting,
  fetchSocialEyeAiSettings,
  testSocialEyeLlmConnection,
  DEFAULT_AI_TASK_ROUTING,
  type AiProviderConfig,
  type AiProviderId,
  type AiKeyPoolTestResult,
  type AiKeyPoolTestItem,
  type AiRoutingRecommendationResult,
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
  defaultModelList: string[];
}

const isLikelyEmbeddingModel = (modelId: string): boolean =>
  /(embed|embedding|bge-|e5-|nomic-embed|text-embedding|jina-embeddings)/i.test(String(modelId || ''));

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
    defaultModelList: [
      'google/gemini-2.0-flash-001',
      'google/gemini-2.5-flash',
      'google/gemini-2.5-pro',
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
      'anthropic/claude-3.5-haiku',
      'anthropic/claude-3.5-sonnet',
      'deepseek/deepseek-chat',
      'google/gemma-4-31b-it:free'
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
    defaultModelList: [
      'gpt-4o-mini',
      'gpt-4.1-mini',
      'gpt-4o',
      'gpt-4.1',
      'o3-mini',
      'o4-mini',
      'text-embedding-3-small'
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
    defaultModelList: [
      'claude-haiku-4-5',
      'claude-sonnet-4-5',
      'claude-opus-4-1',
      'claude-3-5-haiku-latest',
      'claude-3-5-sonnet-latest'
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
    defaultModelList: [
      'gemini-2.0-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash-lite',
      'text-embedding-004'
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
    defaultModelList: [
      'gemma-4-31b-it',
      'gpt-4o-mini',
      'gpt-4o',
      'claude-sonnet-4-5',
      'qwen3-32b',
      'embeded'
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

  // Per-provider editable model list & AI Routing Recommender state
  const [providerModelLists, setProviderModelLists] = useState<Partial<Record<AiProviderId, string[]>>>(() => {
    const init: Partial<Record<AiProviderId, string[]>> = {};
    for (const p of PROVIDER_UI_LIST) init[p.id] = [...p.defaultModelList];
    return init;
  });
  const [newModelInput, setNewModelInput] = useState('');
  const [selectedListModel, setSelectedListModel] = useState('');
  const [selectedTargetTier, setSelectedTargetTier] = useState<ModelTier>('standard');
  const [fetchingProviderModels, setFetchingProviderModels] = useState(false);
  const [fetchModelsNotice, setFetchModelsNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [recommendingRouting, setRecommendingRouting] = useState(false);
  const [aiRecommendResult, setAiRecommendResult] = useState<AiRoutingRecommendationResult | null>(null);

  const currentMeta = PROVIDER_UI_MAP.get(activeProvider) || PROVIDER_UI_LIST[0];
  const currentModelList = providerModelLists[activeProvider] ?? currentMeta.defaultModelList;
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
        const nextModels: Partial<Record<AiProviderId, string[]>> = {};
        for (const p of PROVIDER_UI_LIST) {
          nextUrls[p.id] = c.providerBaseUrls?.[p.id] || (p.id === normalizedActive && c.baseUrl ? c.baseUrl : p.defaultBaseUrl);
          const storedList = c.providerModels?.[p.id];
          nextModels[p.id] = Array.isArray(storedList) && storedList.length > 0 ? [...storedList] : [...p.defaultModelList];
        }
        setProviderUrlDrafts(nextUrls);
        setProviderModelLists(nextModels);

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
    setSelectedListModel('');
    setFetchModelsNotice(null);
    setAiRecommendResult(null);
    setKeyPoolTestResult(null);
    setFeedback(null);
  };

  const handleAddModelsToList = () => {
    const tokens = newModelInput
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    setProviderModelLists((prev) => {
      const existing = prev[activeProvider] ?? [...currentMeta.defaultModelList];
      const next = [...existing];
      const seen = new Set(existing);
      for (const tok of tokens) {
        if (!seen.has(tok)) {
          seen.add(tok);
          next.push(tok);
        }
      }
      return { ...prev, [activeProvider]: next };
    });
    setSelectedListModel(tokens[tokens.length - 1]);
    setNewModelInput('');
    setFetchModelsNotice({ ok: true, msg: `เพิ่ม ${tokens.length} รายการลงใน List ของ ${currentMeta.title} แล้ว (กดบันทึกเพื่อจัดเก็บถาวร)` });
  };

  const handleRemoveModelFromList = (modelId: string) => {
    setProviderModelLists((prev) => {
      const existing = prev[activeProvider] ?? [...currentMeta.defaultModelList];
      return { ...prev, [activeProvider]: existing.filter((m) => m !== modelId) };
    });
    if (selectedListModel === modelId) setSelectedListModel('');
  };

  const handleAssignModelToTier = (modelId: string, tier: ModelTier) => {
    const clean = modelId.trim();
    if (!clean) return;
    if (tier === 'fast') setFastModel(clean);
    else if (tier === 'reasoning') setReasoningModel(clean);
    else setStandardModel(clean);
    const tierLabel = tier === 'fast' ? 'Tier 1 (Fast)' : tier === 'reasoning' ? 'Tier 3 (Reasoning)' : 'Tier 2 (Standard)';
    setFetchModelsNotice({ ok: true, msg: `นำ "${clean}" ไปใส่ใน ${tierLabel} แล้ว` });
  };

  const handleFetchModelsFromApi = async () => {
    setFetchingProviderModels(true);
    setFetchModelsNotice(null);
    try {
      const res = await fetchProviderAvailableModels({
        provider: activeProvider,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        apiKeysPool: apiKeysInput.trim()
      });
      if (!res.ok || !res.models?.length) {
        setFetchModelsNotice({ ok: false, msg: res.message || 'ไม่พบรายชื่อโมเดลจาก API' });
        return;
      }
      let addedCount = 0;
      setProviderModelLists((prev) => {
        const existing = prev[activeProvider] ?? [...currentMeta.defaultModelList];
        const next = [...existing];
        const seen = new Set(existing);
        for (const m of res.models) {
          if (!seen.has(m)) {
            seen.add(m);
            next.push(m);
            addedCount += 1;
          }
        }
        return { ...prev, [activeProvider]: next };
      });
      setFetchModelsNotice({
        ok: true,
        msg: `${res.message} (เพิ่มโมเดลใหม่เข้า List จำนวน ${addedCount} รายการ)`
      });
    } catch (err: unknown) {
      setFetchModelsNotice({ ok: false, msg: err instanceof Error ? err.message : 'ดึงรายชื่อโมเดลไม่สำเร็จ' });
    } finally {
      setFetchingProviderModels(false);
    }
  };

  const handleRecommendWithAi = async () => {
    if (currentModelList.length === 0) {
      setFetchModelsNotice({ ok: false, msg: 'กรุณาเพิ่มรายชื่อโมเดลใน List ด้านซ้ายอย่างน้อย 1 โมเดลก่อนให้ AI คิดให้' });
      return;
    }
    setRecommendingRouting(true);
    setAiRecommendResult(null);
    try {
      const res = await recommendAiModelRouting({
        provider: activeProvider,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        apiKeysPool: apiKeysInput.trim(),
        models: currentModelList
      });
      setAiRecommendResult(res);
      if (res.ok && res.recommendation) {
        const rec = res.recommendation;
        setFastModel(rec.fastModel);
        setStandardModel(rec.standardModel);
        setReasoningModel(rec.reasoningModel);
        if (rec.embeddingModel) {
          setSocialEyeEmbeddingModel(rec.embeddingModel);
        }
        const nextRouting: AiTaskRoutingMap = {
          unstructured_ingest: { ...DEFAULT_AI_TASK_ROUTING.unstructured_ingest },
          synergy_dashboard: { ...DEFAULT_AI_TASK_ROUTING.synergy_dashboard },
          project_grant: { ...DEFAULT_AI_TASK_ROUTING.project_grant },
          report_copilot: { ...DEFAULT_AI_TASK_ROUTING.report_copilot },
          socialeye_nlp: { ...DEFAULT_AI_TASK_ROUTING.socialeye_nlp },
          agentic_ai: { ...DEFAULT_AI_TASK_ROUTING.agentic_ai }
        };
        const nextCustom: Record<AiTaskKey, boolean> = {
          unstructured_ingest: false,
          synergy_dashboard: false,
          project_grant: false,
          report_copilot: false,
          socialeye_nlp: false,
          agentic_ai: false
        };
        (Object.keys(nextRouting) as AiTaskKey[]).forEach((k) => {
          const item = rec.taskRouting?.[k];
          if (item) {
            const isCust = item.mode === 'custom' && Boolean(item.customModel?.trim());
            nextRouting[k] = {
              tier: item.tier,
              customModel: isCust ? item.customModel.trim() : ''
            };
            nextCustom[k] = isCust;
          }
        });
        setTaskRouting(nextRouting);
        setCustomModeTasks(nextCustom);
        setIsAdvanceOpen(true);
      }
    } catch (err: unknown) {
      setAiRecommendResult({
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถให้ AI แนะนำโมเดลได้'
      });
    } finally {
      setRecommendingRouting(false);
    }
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
        providerModels: providerModelLists,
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

      {/* Section 2 (Full Width): 2-Column Model List + 3-Tier Routing + AI Recommender + Advance Panel */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Cpu size={16} color="#7c3aed" />
            <span>2. Model Routing ตามความซับซ้อนของงาน (3-Tier)</span>
          </div>
          <button
            type="button"
            disabled={recommendingRouting}
            onClick={() => void handleRecommendWithAi()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              borderRadius: '9px',
              border: '1px solid #a78bfa',
              background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: recommendingRouting ? 'wait' : 'pointer',
              boxShadow: '0 2px 6px rgba(124, 58, 237, 0.25)',
              fontFamily: "'Kanit', sans-serif"
            }}
            title="ให้ AI วิเคราะห์รายชื่อโมเดลใน List ด้านซ้าย แล้วจัดสรรใส่ 3-Tier และทั้ง 6 กลุ่มงานใน Advance (รวม Custom) ให้อัตโนมัติ"
          >
            <Sparkles size={14} />
            <span>{recommendingRouting ? 'กำลังให้ AI วิเคราะห์โมเดล...' : 'ให้ AI คิดให้'}</span>
          </button>
        </div>

        {/* AI Recommendation Summary Banner */}
        {aiRecommendResult && (
          <div
            style={{
              marginBottom: '12px',
              padding: '10px 14px',
              borderRadius: '10px',
              backgroundColor: aiRecommendResult.ok
                ? (aiRecommendResult.source === 'ai' ? '#f5f3ff' : '#fffbeb')
                : '#fef2f2',
              border: `1px solid ${
                aiRecommendResult.ok
                  ? (aiRecommendResult.source === 'ai' ? '#c4b5fd' : '#fde68a')
                  : '#fecaca'
              }`,
              fontSize: '12px',
              color: aiRecommendResult.ok
                ? (aiRecommendResult.source === 'ai' ? '#4c1d95' : '#92400e')
                : '#991b1b',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px'
            }}
          >
            {aiRecommendResult.ok && aiRecommendResult.recommendation ? (
              <>
                <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <Sparkles size={13} />
                  <span>
                    {aiRecommendResult.source === 'ai'
                      ? `AI (${aiRecommendResult.usedModel}) จัดสรรโมเดลเรียบร้อย — ยังไม่บันทึกจนกว่าจะกดปุ่ม "บันทึกการตั้งค่า AI ทั้งระบบ"`
                      : 'จัดสรรด้วยกฎอัจฉริยะเบื้องต้นเรียบร้อย — ยังไม่บันทึกจนกว่าจะกดปุ่ม "บันทึกการตั้งค่า AI ทั้งระบบ"'}
                  </span>
                </div>
                {aiRecommendResult.fallbackReason && (
                  <div style={{ fontSize: '11.5px', opacity: 0.9 }}>หมายเหตุ: {aiRecommendResult.fallbackReason}</div>
                )}
                <div style={{ fontSize: '11.5px', lineHeight: 1.5 }}>{aiRecommendResult.recommendation.summary}</div>
                {aiRecommendResult.recommendation.embeddingModel && (
                  <div style={{ fontSize: '11px', color: '#0369a1', fontWeight: 700 }}>
                    • คัดแยกโมเดล Embedding ไปใส่ช่อง Embedding Model ของ SocialEye (ข้อ 5): <code>{aiRecommendResult.recommendation.embeddingModel}</code>
                  </div>
                )}
              </>
            ) : (
              <div style={{ fontWeight: 700 }}>
                {aiRecommendResult.error || 'ไม่สามารถให้ AI แนะนำการจัดสรรโมเดลได้'}
              </div>
            )}
          </div>
        )}

        {/* 2-Column Layout: Left = Provider Model List / Right = 3-Tier Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '14px', alignItems: 'stretch' }}>
          {/* LEFT: Provider Model List Manager */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
              padding: '12px',
              borderRadius: '11px',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                รายชื่อโมเดลของ {currentMeta.title} ({currentModelList.length})
              </div>
              <div style={{ display: 'inline-flex', gap: '5px' }}>
                <button
                  type="button"
                  disabled={fetchingProviderModels}
                  onClick={() => void handleFetchModelsFromApi()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 9px',
                    borderRadius: '7px',
                    border: '1px solid #93c5fd',
                    backgroundColor: '#eff6ff',
                    color: '#1d4ed8',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: fetchingProviderModels ? 'wait' : 'pointer',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                  title="ดึงรายชื่อโมเดลจาก API /models ของผู้ให้บริการที่เลือกเข้ามารวมใน List"
                >
                  <Download size={12} />
                  <span>{fetchingProviderModels ? 'กำลังดึง...' : 'ดึงจาก API'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProviderModelLists((prev) => ({
                      ...prev,
                      [activeProvider]: [...currentMeta.defaultModelList]
                    }));
                    setSelectedListModel('');
                    setFetchModelsNotice({ ok: true, msg: `คืนค่ารายชื่อโมเดลเริ่มต้นของ ${currentMeta.title} แล้ว` });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 9px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                  title="คืนค่ารายชื่อโมเดล Default ของ Provider นี้"
                >
                  <RotateCcw size={11} />
                  <span>ค่าเริ่มต้น</span>
                </button>
              </div>
            </div>

            {/* Add Model Row */}
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                value={newModelInput}
                onChange={(e) => setNewModelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddModelsToList();
                  }
                }}
                placeholder="พิมพ์ชื่อโมเดล (คั่น , หรือ Enter เพื่อเพิ่ม)"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  fontFamily: 'monospace',
                  fontSize: '12px'
                }}
              />
              <button
                type="button"
                onClick={handleAddModelsToList}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                <Plus size={14} />
                <span>เพิ่ม</span>
              </button>
            </div>

            {fetchModelsNotice && (
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: fetchModelsNotice.ok ? '#047857' : '#b91c1c',
                  backgroundColor: fetchModelsNotice.ok ? '#ecfdf5' : '#fef2f2',
                  border: `1px solid ${fetchModelsNotice.ok ? '#a7f3d0' : '#fecaca'}`,
                  padding: '5px 9px',
                  borderRadius: '7px'
                }}
              >
                {fetchModelsNotice.msg}
              </div>
            )}

            {/* Scrollable List */}
            <div
              style={{
                flex: 1,
                minHeight: '170px',
                maxHeight: '265px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                padding: '4px',
                borderRadius: '8px',
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0'
              }}
            >
              {currentModelList.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: '#94a3b8' }}>
                  ยังไม่มีรายชื่อโมเดล — พิมพ์เพิ่มด้านบนหรือกด "ดึงจาก API"
                </div>
              ) : (
                currentModelList.map((mId) => {
                  const isSelected = selectedListModel === mId;
                  const isFast = fastModel.trim() === mId;
                  const isStd = standardModel.trim() === mId;
                  const isReas = reasoningModel.trim() === mId;
                  const isEmbed = isLikelyEmbeddingModel(mId);

                  return (
                    <div
                      key={mId}
                      onClick={() => setSelectedListModel(mId)}
                      onDoubleClick={() => {
                        setSelectedListModel(mId);
                        handleAssignModelToTier(mId, selectedTargetTier);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        padding: '6px 9px',
                        borderRadius: '7px',
                        backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                        border: isSelected ? '1.5px solid #3b82f6' : '1px solid transparent',
                        cursor: 'pointer',
                        transition: 'all 0.12s ease'
                      }}
                      title="คลิกเพื่อเลือก • ดับเบิลคลิกเพื่อใส่ลง Tier เป้าหมายทันที"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flexWrap: 'wrap' }}>
                        <code style={{ fontSize: '11.5px', fontWeight: isSelected ? 700 : 500, color: isSelected ? '#1d4ed8' : '#0f172a', wordBreak: 'break-all' }}>
                          {mId}
                        </code>
                        {isFast && <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '0 5px', borderRadius: '999px' }}>Fast</span>}
                        {isStd && <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '0 5px', borderRadius: '999px' }}>Standard</span>}
                        {isReas && <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#6d28d9', background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '0 5px', borderRadius: '999px' }}>Reasoning</span>}
                        {isEmbed && <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#0369a1', background: '#e0f2fe', border: '1px solid #bae6fd', padding: '0 5px', borderRadius: '999px' }}>Embed</span>}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveModelFromList(mId);
                        }}
                        style={{
                          padding: '3px',
                          borderRadius: '5px',
                          border: 'none',
                          background: 'transparent',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                        title={`ลบ ${mId} ออกจาก List`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Assign Selected Model to Target Tier Button */}
            <button
              type="button"
              disabled={!selectedListModel}
              onClick={() => handleAssignModelToTier(selectedListModel, selectedTargetTier)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '9px',
                border: selectedListModel ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                backgroundColor: selectedListModel ? '#2563eb' : '#e2e8f0',
                color: selectedListModel ? '#ffffff' : '#64748b',
                fontSize: '12px',
                fontWeight: 700,
                cursor: selectedListModel ? 'pointer' : 'not-allowed',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <span>
                {selectedListModel
                  ? `เลือก "${selectedListModel}"`
                  : 'คลิกเลือกโมเดลจาก List'}
              </span>
              <ArrowRight size={14} />
              <span>
                {selectedTargetTier === 'fast'
                  ? 'ใส่ใน Tier 1 (Fast)'
                  : selectedTargetTier === 'reasoning'
                    ? 'ใส่ใน Tier 3 (Reasoning)'
                    : 'ใส่ใน Tier 2 (Standard)'}
              </span>
            </button>
          </div>

          {/* RIGHT: 3-Tier Selectable Target Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', justifyContent: 'space-between' }}>
            {([
              {
                tier: 'fast' as ModelTier,
                title: 'Tier 1: Fast Model (จำแนก NLP / สรุปสั้น / ต้นทุนต่ำ)',
                value: fastModel,
                onChange: setFastModel,
                accent: '#059669',
                activeBg: '#ecfdf5',
                activeBorder: '#059669'
              },
              {
                tier: 'standard' as ModelTier,
                title: 'Tier 2: Standard Model (โมเดลหลัก — ประเมินโครงการ, Hackathon, Dashboard & Report)',
                value: standardModel,
                onChange: setStandardModel,
                accent: '#2563eb',
                activeBg: '#eff6ff',
                activeBorder: '#2563eb'
              },
              {
                tier: 'reasoning' as ModelTier,
                title: 'Tier 3: Reasoning Model (Agentic AI / สังเคราะห์นโยบาย A1)',
                value: reasoningModel,
                onChange: setReasoningModel,
                accent: '#7c3aed',
                activeBg: '#f5f3ff',
                activeBorder: '#7c3aed'
              }
            ]).map((tc) => {
              const isTarget = selectedTargetTier === tc.tier;
              return (
                <div
                  key={tc.tier}
                  onClick={() => setSelectedTargetTier(tc.tier)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '12px 14px',
                    borderRadius: '11px',
                    backgroundColor: isTarget ? tc.activeBg : '#f8fafc',
                    border: isTarget ? `2px solid ${tc.activeBorder}` : '1px solid #cbd5e1',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: tc.accent, cursor: 'pointer' }}>
                      {tc.title}
                    </label>
                    {isTarget ? (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          color: '#ffffff',
                          backgroundColor: tc.accent,
                          padding: '1px 8px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        เป้าหมายที่เลือก
                      </span>
                    ) : (
                      <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>
                        คลิกเพื่อเลือกเป็นเป้าหมาย
                      </span>
                    )}
                  </div>
                  <input
                    value={tc.value}
                    onFocus={() => setSelectedTargetTier(tc.tier)}
                    onChange={(e) => tc.onChange(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: isTarget ? `1.5px solid ${tc.activeBorder}` : '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      fontFamily: 'monospace',
                      fontSize: '12.5px'
                    }}
                  />
                </div>
              );
            })}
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

                      {aiRecommendResult?.recommendation?.taskRouting?.[item.key]?.reason && (
                        <div
                          style={{
                            fontSize: '11px',
                            color: '#5b21b6',
                            backgroundColor: '#f5f3ff',
                            border: '1px solid #ddd6fe',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            lineHeight: 1.4
                          }}
                        >
                          ✨ เหตุผลที่ AI เลือก: {aiRecommendResult.recommendation.taskRouting[item.key].reason}
                        </div>
                      )}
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
