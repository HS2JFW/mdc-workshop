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
  Sparkles,
  Plus,
  Trash2,
  ArrowRight,
  Loader2
} from 'lucide-react';
import {
  fetchAiProviderConfig,
  saveAiProviderConfig,
  testAiProviderConnection,
  testAiProviderKeyPool,
  recommendAiModelRouting,
  DEFAULT_AI_TASK_ROUTING,
  type AiProviderConfig,
  type AiProviderId,
  type AiProviderProtocol,
  type AiProviderRegistryItem,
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
  protocol: AiProviderProtocol;
  isBuiltin: boolean;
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

const sanitizeProviderSlug = (raw: string): string =>
  String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 40);

const BUILTIN_PROVIDER_UI_LIST: ProviderUiMeta[] = [
  {
    id: 'openrouter',
    title: 'OpenRouter Multi-Model',
    sub: 'รองรับ 200+ โมเดล + ZDR Header',
    defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    protocol: 'openai_compatible',
    isBuiltin: true,
    portalLabel: 'รับ API Key จาก OpenRouter',
    portalUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-v1-xxxxxxxxxxxxxxxx...\nsk-or-v1-yyyyyyyyyyyyyyyy...',
    defaults: {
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
  {
    id: 'openai',
    title: 'OpenAI API Direct',
    sub: 'GPT-6 Luna / Sol / Astra',
    defaultBaseUrl: 'https://api.openai.com/v1/chat/completions',
    protocol: 'openai_compatible',
    isBuiltin: true,
    portalLabel: 'รับ API Key จาก OpenAI',
    portalUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx...\nsk-proj-yyyyyyyyyyyyyyyy...',
    defaults: {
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
  {
    id: 'anthropic',
    title: 'Claude AI (Anthropic Direct)',
    sub: 'Claude 5.5 / 5.6 (Messages API)',
    defaultBaseUrl: 'https://api.anthropic.com/v1/messages',
    protocol: 'anthropic',
    isBuiltin: true,
    portalLabel: 'รับ API Key จาก Anthropic Console',
    portalUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-api03-xxxxxxxxxxxxxxxx...\nsk-ant-api03-yyyyyyyyyyyyyyyy...',
    defaults: {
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
  {
    id: 'google_gemini',
    title: 'Google Gemini API',
    sub: 'Gemini 3.8 / Gemini 4 (Paid ZDR)',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    protocol: 'openai_compatible',
    isBuiltin: true,
    portalLabel: 'รับ API Key จาก Google AI Studio',
    portalUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxx...\nAIzaSyyyyyyyyyyyyyyyyy...',
    defaults: {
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
  {
    id: 'custom_api_gateway',
    title: 'API Gateway (กำหนดเอง / องค์กร)',
    sub: 'เช่น https://llm.addpay.in.th/v1',
    defaultBaseUrl: 'https://llm.addpay.in.th/v1',
    protocol: 'openai_compatible',
    isBuiltin: true,
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
    defaults: {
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
];

const BUILTIN_PROVIDER_UI_MAP = new Map<string, ProviderUiMeta>(
  BUILTIN_PROVIDER_UI_LIST.map((p) => [p.id, p])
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
  const [providers, setProviders] = useState<ProviderUiMeta[]>(BUILTIN_PROVIDER_UI_LIST);
  const [activeProvider, setActiveProvider] = useState<AiProviderId>('openrouter');
  const [isAddingProvider, setIsAddingProvider] = useState(false);
  const [newProviderName, setNewProviderName] = useState('');
  const [newProviderSub, setNewProviderSub] = useState('');
  const [newProviderBaseUrl, setNewProviderBaseUrl] = useState('');
  const [newProviderProtocol, setNewProviderProtocol] = useState<AiProviderProtocol>('openai_compatible');
  const [newProviderModels, setNewProviderModels] = useState('');
  const [addProviderError, setAddProviderError] = useState('');
  const [providerUrlDrafts, setProviderUrlDrafts] = useState<Partial<Record<string, string>>>(() => {
    const init: Partial<Record<string, string>> = {};
    for (const p of BUILTIN_PROVIDER_UI_LIST) init[p.id] = p.defaultBaseUrl;
    return init;
  });
  const [providerKeyDrafts, setProviderKeyDrafts] = useState<Partial<Record<string, string>>>({});
  const [showApiKey, setShowApiKey] = useState(false);

  const [fastModel, setFastModel] = useState('google/gemini-3.8-flash');
  const [standardModel, setStandardModel] = useState('google/gemini-helium');
  const [reasoningModel, setReasoningModel] = useState('google/gemini-4-neon');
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
  const [routingViewMode, setRoutingViewMode] = useState<'tiers' | 'advance'>('tiers');
  const [selectedAdvanceTask, setSelectedAdvanceTask] = useState<AiTaskKey>('unstructured_ingest');
  const [openSections, setOpenSections] = useState({
    provider: false,
    routing: false,
    privacy: false,
    caching: false
  });
  const toggleSection = (key: 'provider' | 'routing' | 'privacy' | 'caching') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [socialEyeEmbeddingModel, setSocialEyeEmbeddingModel] = useState('');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingKeyPool, setTestingKeyPool] = useState(false);
  const [keyPoolTestResult, setKeyPoolTestResult] = useState<AiKeyPoolTestResult | null>(null);
  const [gatewayTestFeedback, setGatewayTestFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Per-provider editable model list & AI Routing Recommender state
  const [providerModelLists, setProviderModelLists] = useState<Partial<Record<string, string[]>>>(() => {
    const init: Partial<Record<string, string[]>> = {};
    for (const p of BUILTIN_PROVIDER_UI_LIST) init[p.id] = [...p.defaultModelList];
    return init;
  });
  const [newModelInput, setNewModelInput] = useState('');
  const [selectedListModel, setSelectedListModel] = useState('');
  const [selectedTargetSlot, setSelectedTargetSlot] = useState<ModelTier | 'judge'>('standard');
  const [advisorModel, setAdvisorModel] = useState('google/gemini-4-neon');
  const [fetchModelsNotice, setFetchModelsNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [recommendingRouting, setRecommendingRouting] = useState(false);
  const [aiRecommendResult, setAiRecommendResult] = useState<AiRoutingRecommendationResult | null>(null);

  const providerMap = new Map<string, ProviderUiMeta>(providers.map((p) => [p.id, p]));
  const deletedBuiltinProviders = BUILTIN_PROVIDER_UI_LIST.filter((b) => !providerMap.has(b.id));
  const currentMeta = providerMap.get(activeProvider) || providers[0] || BUILTIN_PROVIDER_UI_LIST[0];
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
      fetchAiConfigFromDb().catch(() => null)
    ]).then(([c, legacyCfg]) => {
      if (c) {
        let hydratedProviders: ProviderUiMeta[] = BUILTIN_PROVIDER_UI_LIST;
        if (Array.isArray(c.providerRegistry) && c.providerRegistry.length > 0) {
          hydratedProviders = c.providerRegistry.map((item) => {
            const builtin = BUILTIN_PROVIDER_UI_MAP.get(item.id);
            if (builtin) {
              return {
                ...builtin,
                title: item.label || builtin.title,
                sub: item.sub || builtin.sub,
                defaultBaseUrl: item.baseUrl || builtin.defaultBaseUrl,
                isBuiltin: true
              };
            }
            const protocol: AiProviderProtocol = item.protocol === 'anthropic' ? 'anthropic' : 'openai_compatible';
            const modelList = Array.isArray(item.defaultModelList) ? [...item.defaultModelList] : [];
            const firstChat = modelList.find((m) => !isLikelyEmbeddingModel(m)) || modelList[0] || '';
            return {
              id: item.id,
              title: item.label || item.id,
              sub: item.sub || (protocol === 'anthropic' ? 'Anthropic Messages API (กำหนดเอง)' : 'OpenAI-Compatible API (กำหนดเอง)'),
              defaultBaseUrl: item.baseUrl || '',
              protocol,
              isBuiltin: false,
              portalLabel: item.portalLabel || '',
              portalUrl: item.apiKeyPortalUrl || '',
              keyPlaceholder: item.keyPlaceholder || 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
              defaults: {
                fast: item.defaultModels?.fast || firstChat,
                standard: item.defaultModels?.standard || firstChat,
                reasoning: item.defaultModels?.reasoning || firstChat
              },
              defaultModelList: modelList
            };
          });
        }

        const hydratedMap = new Map<string, ProviderUiMeta>(hydratedProviders.map((p) => [p.id, p]));
        const normalizedActive: AiProviderId = hydratedMap.has(c.activeProvider)
          ? c.activeProvider
          : hydratedProviders[0].id;
        setCfg(c);
        setProviders(hydratedProviders);
        setActiveProvider(normalizedActive);

        const nextUrls: Partial<Record<string, string>> = {};
        const nextModels: Partial<Record<string, string[]>> = {};
        for (const p of hydratedProviders) {
          nextUrls[p.id] = c.providerBaseUrls?.[p.id] || (p.id === normalizedActive && c.baseUrl ? c.baseUrl : p.defaultBaseUrl);
          const storedList = c.providerModels?.[p.id];
          nextModels[p.id] = Array.isArray(storedList) ? [...storedList] : [...p.defaultModelList];
        }
        setProviderUrlDrafts(nextUrls);
        setProviderModelLists(nextModels);

        setFastModel(c.fastModel);
        setStandardModel(c.standardModel);
        setReasoningModel(c.reasoningModel);
        setAdvisorModel(c.reasoningModel || c.standardModel);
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
    const meta = providerMap.get(pid);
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
        setAdvisorModel(cfg.reasoningModel || cfg.standardModel);
      } else {
        setFastModel(meta.defaults.fast);
        setStandardModel(meta.defaults.standard);
        setReasoningModel(meta.defaults.reasoning);
        setAdvisorModel(meta.defaults.reasoning || meta.defaults.standard);
      }
    }
    setSelectedListModel('');
    setFetchModelsNotice(null);
    setAiRecommendResult(null);
    setKeyPoolTestResult(null);
    setGatewayTestFeedback(null);
    setFeedback(null);
  };

  const handleCreateCustomProvider = () => {
    const label = newProviderName.trim();
    const rawUrl = newProviderBaseUrl.trim();
    if (!label) {
      setAddProviderError('กรุณาระบุชื่อผู้ให้บริการ');
      return;
    }
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      setAddProviderError('กรุณาระบุ API Endpoint Base URL ที่ขึ้นต้นด้วย http:// หรือ https://');
      return;
    }

    const baseSlug = sanitizeProviderSlug(label) || 'provider';
    const existingIds = new Set(providers.map((p) => p.id));
    let nextId = `custom_${baseSlug}`;
    let counter = 2;
    while (existingIds.has(nextId)) {
      nextId = `custom_${baseSlug}_${counter++}`;
    }

    const initialModels: string[] = [];
    const seenModels = new Set<string>();
    for (const token of newProviderModels.split(/[\r\n,;]+/)) {
      const m = token.trim();
      if (!m || seenModels.has(m)) continue;
      seenModels.add(m);
      initialModels.push(m);
    }
    const firstChat = initialModels.find((m) => !isLikelyEmbeddingModel(m)) || initialModels[0] || '';
    const subText =
      newProviderSub.trim() ||
      (newProviderProtocol === 'anthropic'
        ? 'Anthropic Messages API (กำหนดเอง)'
        : 'OpenAI-Compatible API (กำหนดเอง)');

    const newMeta: ProviderUiMeta = {
      id: nextId,
      title: label,
      sub: subText,
      defaultBaseUrl: rawUrl,
      protocol: newProviderProtocol,
      isBuiltin: false,
      keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx...\nsk-yyyyyyyyyyyyyyyy...',
      defaults: {
        fast: firstChat,
        standard: firstChat,
        reasoning: firstChat
      },
      defaultModelList: initialModels
    };

    setProviders((prev) => [...prev, newMeta]);
    setProviderUrlDrafts((prev) => ({ ...prev, [nextId]: rawUrl }));
    setProviderModelLists((prev) => ({ ...prev, [nextId]: initialModels }));
    setActiveProvider(nextId);
    setFastModel(firstChat);
    setStandardModel(firstChat);
    setReasoningModel(firstChat);
    setAdvisorModel(firstChat);
    setSelectedListModel('');
    setKeyPoolTestResult(null);
    setGatewayTestFeedback(null);
    setFetchModelsNotice(null);
    setAiRecommendResult(null);

    setNewProviderName('');
    setNewProviderSub('');
    setNewProviderBaseUrl('');
    setNewProviderProtocol('openai_compatible');
    setNewProviderModels('');
    setAddProviderError('');
    setIsAddingProvider(false);
    setFeedback({
      ok: true,
      msg: `เพิ่มผู้ให้บริการ "${label}" แล้ว — กดปุ่ม "บันทึกการตั้งค่า AI ทั้งระบบ" เพื่อจัดเก็บถาวร`
    });
  };

  const handleRestoreBuiltinProvider = (builtin: ProviderUiMeta) => {
    if (providerMap.has(builtin.id)) {
      handleSelectProvider(builtin.id);
      setIsAddingProvider(false);
      return;
    }
    setProviders((prev) => [...prev, builtin]);
    setProviderUrlDrafts((prev) => ({
      ...prev,
      [builtin.id]: prev[builtin.id] || builtin.defaultBaseUrl
    }));
    setProviderModelLists((prev) => ({
      ...prev,
      [builtin.id]: prev[builtin.id] ?? [...builtin.defaultModelList]
    }));
    setActiveProvider(builtin.id);
    setFastModel(builtin.defaults.fast);
    setStandardModel(builtin.defaults.standard);
    setReasoningModel(builtin.defaults.reasoning);
    setAdvisorModel(builtin.defaults.reasoning);
    setSelectedListModel('');
    setKeyPoolTestResult(null);
    setGatewayTestFeedback(null);
    setAddProviderError('');
    setIsAddingProvider(false);
    setFeedback({
      ok: true,
      msg: `สร้างเทมเพลตมาตรฐาน "${builtin.title}" กลับมาเรียบร้อยแล้ว — กดปุ่ม "บันทึกการตั้งค่า AI ทั้งระบบ" เพื่อจัดเก็บถาวร`
    });
  };

  const handleDeleteProvider = (pid: AiProviderId) => {
    if (providers.length <= 1) return;
    const target = providerMap.get(pid);
    if (!target) return;
    const ok = typeof window !== 'undefined'
      ? window.confirm(`ต้องการลบผู้ให้บริการ "${target.title}" ออกจากรายการหรือไม่?\n(หากเป็นเทมเพลตมาตรฐาน สามารถกด "+ เพิ่มผู้ให้บริการ" เพื่อสร้างกลับมาใหม่ได้ภายหลัง)`)
      : true;
    if (!ok) return;

    const remaining = providers.filter((p) => p.id !== pid);
    setProviders(remaining);

    if (activeProvider === pid && remaining.length > 0) {
      const next = remaining[0];
      setActiveProvider(next.id);
      if (cfg && next.id === cfg.activeProvider) {
        setFastModel(cfg.fastModel);
        setStandardModel(cfg.standardModel);
        setReasoningModel(cfg.reasoningModel);
        setAdvisorModel(cfg.reasoningModel || cfg.standardModel);
      } else {
        setFastModel(next.defaults.fast);
        setStandardModel(next.defaults.standard);
        setReasoningModel(next.defaults.reasoning);
        setAdvisorModel(next.defaults.reasoning || next.defaults.standard);
      }
      setSelectedListModel('');
      setKeyPoolTestResult(null);
      setGatewayTestFeedback(null);
    }

    setFeedback({
      ok: true,
      msg: `ลบผู้ให้บริการ "${target.title}" ออกจากรายการแล้ว — กดปุ่ม "บันทึกการตั้งค่า AI ทั้งระบบ" เพื่อยืนยันถาวร`
    });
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

  const handleAssignModelToSlot = (modelId: string, slot: ModelTier | 'judge') => {
    const clean = modelId.trim();
    if (!clean) return;
    if (slot === 'judge') {
      setAdvisorModel(clean);
      setFetchModelsNotice({ ok: true, msg: `นำ "${clean}" ไปใส่ใน โมเดลสำหรับให้ AI เลือกโมเดลให้ แล้ว` });
      return;
    }
    if (slot === 'fast') setFastModel(clean);
    else if (slot === 'reasoning') setReasoningModel(clean);
    else setStandardModel(clean);
    const tierLabel = slot === 'fast' ? 'Tier 1 (Fast)' : slot === 'reasoning' ? 'Tier 3 (Reasoning)' : 'Tier 2 (Standard)';
    setFetchModelsNotice({ ok: true, msg: `นำ "${clean}" ไปใส่ใน ${tierLabel} แล้ว` });
  };

  const handleAssignModelToAdvanceTask = (modelId: string, taskKey: AiTaskKey) => {
    const clean = modelId.trim();
    if (!clean) return;
    const taskMeta = AI_TASK_META_LIST.find((t) => t.key === taskKey);
    const taskLabel = taskMeta ? `ข้อ ${taskMeta.num}. ${taskMeta.title}` : taskKey;

    let matchedTier: ModelTier | null = null;
    if (clean === fastModel.trim()) matchedTier = 'fast';
    else if (clean === standardModel.trim()) matchedTier = 'standard';
    else if (clean === reasoningModel.trim()) matchedTier = 'reasoning';

    if (matchedTier) {
      setCustomModeTasks((prev) => ({ ...prev, [taskKey]: false }));
      setTaskRouting((prev) => ({
        ...prev,
        [taskKey]: { tier: matchedTier as ModelTier, customModel: '' }
      }));
      const tierLabel = TIER_BADGE_STYLE[matchedTier].label;
      setFetchModelsNotice({
        ok: true,
        msg: `นำ "${clean}" ใส่ใน ${taskLabel} (ตรงกับ ${tierLabel} → ใช้ตาม 3-Tier อัตโนมัติ)`
      });
    } else {
      setCustomModeTasks((prev) => ({ ...prev, [taskKey]: true }));
      setTaskRouting((prev) => ({
        ...prev,
        [taskKey]: { ...prev[taskKey], customModel: clean }
      }));
      setFetchModelsNotice({
        ok: true,
        msg: `นำ "${clean}" ใส่ใน ${taskLabel} (ไม่อยู่ใน 3-Tier → ตั้งเป็น Custom อัตโนมัติ)`
      });
    }
  };

  const handleAssignSelectedModel = (modelId: string) => {
    if (routingViewMode === 'advance') {
      handleAssignModelToAdvanceTask(modelId, selectedAdvanceTask);
    } else {
      handleAssignModelToSlot(modelId, selectedTargetSlot);
    }
  };

  const handleRecommendWithAi = async () => {
    if (currentModelList.length === 0) {
      setFetchModelsNotice({ ok: false, msg: 'กรุณาเพิ่มรายชื่อโมเดลใน List ด้านซ้ายอย่างน้อย 1 โมเดลก่อนให้ AI เลือกโมเดลให้' });
      return;
    }
    setRecommendingRouting(true);
    setAiRecommendResult(null);
    setFetchModelsNotice(null);
    try {
      const res = await recommendAiModelRouting({
        provider: activeProvider,
        protocol: currentMeta.protocol,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        apiKeysPool: apiKeysInput.trim(),
        models: currentModelList,
        judgeModel: advisorModel.trim() || undefined
      });
      setAiRecommendResult(res);
      if (!res.ok) {
        setFetchModelsNotice({ ok: false, msg: res.error || 'ไม่สามารถให้ AI แนะนำโมเดลได้' });
        return;
      }
      if (res.recommendation) {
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
        setRoutingViewMode('advance');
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
    const providerKeysPools: Partial<Record<string, string>> = {};
    for (const p of providers) {
      const draft = (providerKeyDrafts[p.id] || '').trim().replace(/^["']|["']$/g, '');
      if (draft) providerKeysPools[p.id] = draft;
    }

    const providerRegistryPayload: AiProviderRegistryItem[] = providers.map((p) => ({
      id: p.id,
      label: p.title,
      sub: p.sub,
      baseUrl: (providerUrlDrafts[p.id] || p.defaultBaseUrl).trim(),
      protocol: p.protocol,
      isBuiltin: p.isBuiltin,
      portalLabel: p.portalLabel || '',
      apiKeyPortalUrl: p.portalUrl || '',
      keyPlaceholder: p.keyPlaceholder,
      defaultModels: p.defaults,
      defaultModelList: providerModelLists[p.id] ?? p.defaultModelList
    }));

    try {
      const updated = await saveAiProviderConfig({
        activeProvider,
        baseUrl: baseUrl.trim() || currentMeta.defaultBaseUrl,
        ...(cleanKey ? { apiKeysPool: cleanKey } : {}),
        providerKeysPools,
        providerBaseUrls: providerUrlDrafts,
        providerModels: providerModelLists,
        providerRegistry: providerRegistryPayload,
        fastModel: cleanFastModel,
        standardModel: cleanStandardModel,
        reasoningModel: cleanReasoningModel,
        enforceNoTraining,
        zdrEnabled,
        cacheEnabled,
        cacheTtlSeconds,
        taskRouting,
        socialEyeGateway: {
          syncFromPrimary: true,
          ...(socialEyeEmbeddingModel.trim() ? { embeddingModel: socialEyeEmbeddingModel.trim() } : {})
        }
      });
      setCfg(updated);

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

  const handleTestConnection = async () => {
    setTesting(true);
    setGatewayTestFeedback(null);
    try {
      const res = await testAiProviderConnection('standard');
      setGatewayTestFeedback({ ok: Boolean(res.ok), msg: res.message || (res.ok ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ') });
    } catch (err: unknown) {
      setGatewayTestFeedback({ ok: false, msg: err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ' });
    } finally {
      setTesting(false);
    }
  };

  const handleTestKeyPool = async () => {
    const allowNoKey = !currentMeta.isBuiltin || activeProvider === 'custom_api_gateway';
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
        protocol: currentMeta.protocol,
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      <style>{`
        @keyframes mdcSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .mdc-routing-split { display: grid; grid-template-columns: minmax(240px, 1fr) minmax(0, 3fr); gap: 14px; align-items: start; }
        @media (max-width: 900px) { .mdc-routing-split { grid-template-columns: 1fr; } }
      `}</style>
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
      </div>

      {/* Section 1: Provider Selector + Base URL + Unified API Key Pool */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 18px' }}>
        <div
          onClick={() => toggleSection('provider')}
          style={{
            fontSize: '14px',
            fontWeight: 800,
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            cursor: 'pointer'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Server size={16} color="#2563eb" />
            <span>1. ผู้ให้บริการ AI</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAddProviderError('');
                if (!openSections.provider) {
                  setOpenSections((prev) => ({ ...prev, provider: true }));
                  setIsAddingProvider(true);
                } else {
                  setIsAddingProvider((prev) => !prev);
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '9px',
                border: isAddingProvider ? '1px solid #1d4ed8' : '1px solid #93c5fd',
                backgroundColor: isAddingProvider ? '#2563eb' : '#eff6ff',
                color: isAddingProvider ? '#ffffff' : '#1d4ed8',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Plus size={14} />
              <span>เพิ่มผู้ให้บริการ</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSection('provider');
              }}
              aria-label={openSections.provider ? 'ปิดส่วนที่ 1' : 'เปิดส่วนที่ 1'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              {openSections.provider ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </div>
        {openSections.provider && (
        <div style={{ marginTop: '14px' }}>
        {isAddingProvider && (
          <div
            style={{
              marginBottom: '14px',
              padding: '14px 16px',
              borderRadius: '12px',
              backgroundColor: '#f8fafc',
              border: '1.5px solid #93c5fd',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Plus size={15} />
                <span>เพิ่มผู้ให้บริการ AI ใหม่</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddingProvider(false);
                  setAddProviderError('');
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                ปิด
              </button>
            </div>

            {deletedBuiltinProviders.length > 0 && (
              <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#eff6ff', border: '1px dashed #93c5fd', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>
                  สร้างจากเทมเพลตมาตรฐาน (กู้คืนค่ายที่ลบไปใน 1 คลิก):
                </div>
                <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                  {deletedBuiltinProviders.map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => handleRestoreBuiltinProvider(bp)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 11px',
                        borderRadius: '999px',
                        border: '1px solid #60a5fa',
                        backgroundColor: '#ffffff',
                        color: '#1d4ed8',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: "'Kanit', sans-serif"
                      }}
                    >
                      <Plus size={13} />
                      <span>{bp.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  ชื่อผู้ให้บริการ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  value={newProviderName}
                  onChange={(e) => {
                    setNewProviderName(e.target.value);
                    if (addProviderError) setAddProviderError('');
                  }}
                  placeholder="เช่น Groq Cloud, DeepSeek Direct, Ollama Local"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '12.5px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  คำอธิบายสั้น (Subtitle)
                </label>
                <input
                  type="text"
                  value={newProviderSub}
                  onChange={(e) => setNewProviderSub(e.target.value)}
                  placeholder="เช่น Fast Inference / On-Premise"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '12.5px' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  API Endpoint Base URL <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  value={newProviderBaseUrl}
                  onChange={(e) => {
                    setNewProviderBaseUrl(e.target.value);
                    if (addProviderError) setAddProviderError('');
                  }}
                  placeholder="เช่น https://api.groq.com/openai/v1 หรือ http://localhost:11434/v1"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontFamily: 'monospace', fontSize: '12.5px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  รูปแบบ API Protocol
                </label>
                <select
                  value={newProviderProtocol}
                  onChange={(e) => setNewProviderProtocol(e.target.value === 'anthropic' ? 'anthropic' : 'openai_compatible')}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontSize: '12.5px', fontFamily: "'Kanit', sans-serif" }}
                >
                  <option value="openai_compatible">OpenAI-Compatible (/v1/chat/completions)</option>
                  <option value="anthropic">Anthropic Messages (/v1/messages)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  โมเดลเริ่มต้น (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={newProviderModels}
                  onChange={(e) => setNewProviderModels(e.target.value)}
                  placeholder="คั่นด้วย , เช่น llama-3.3-70b, mixtral-8x7b"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', fontFamily: 'monospace', fontSize: '12px' }}
                />
              </div>
            </div>

            {addProviderError && (
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#dc2626', backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '7px 10px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={14} />
                <span>{addProviderError}</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setIsAddingProvider(false);
                  setAddProviderError('');
                }}
                style={{
                  padding: '7px 14px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleCreateCustomProvider}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 15px',
                  borderRadius: '9px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                <Plus size={14} />
                <span>เพิ่มผู้ให้บริการนี้</span>
              </button>
            </div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '10px', marginBottom: '14px' }}>
          {providers.map((p) => {
            const active = activeProvider === p.id;
            const draftCount = parseApiKeyPool(providerKeyDrafts[p.id] || '').length;
            const savedCount = cfg?.providerKeyPools?.[p.id]?.keyCount ?? 0;
            const countForBadge = draftCount > 0 ? draftCount : savedCount;
            const canDelete = providers.length > 1;
            return (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectProvider(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectProvider(p.id);
                  }
                }}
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
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: active ? '#1d4ed8' : '#0f172a', minWidth: 0, wordBreak: 'break-word' }}>
                    {p.title}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    {!p.isBuiltin && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: '#ede9fe',
                          color: '#6d28d9',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        Custom
                      </span>
                    )}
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
                    <button
                      type="button"
                      disabled={!canDelete}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteProvider(p.id);
                      }}
                      title={canDelete ? `ลบผู้ให้บริการ ${p.title}` : 'ต้องเหลือผู้ให้บริการอย่างน้อย 1 ราย'}
                      aria-label={`ลบผู้ให้บริการ ${p.title}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '22px',
                        height: '22px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: canDelete ? '#94a3b8' : '#cbd5e1',
                        cursor: canDelete ? 'pointer' : 'not-allowed',
                        opacity: canDelete ? 1 : 0.45,
                        padding: 0
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>{p.sub}</div>
              </div>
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
              {currentMeta.protocol === 'anthropic'
                ? 'รองรับ Anthropic Messages API อัตโนมัติ (ระบุ /v1 หรือ /v1/messages ได้)'
                : activeProvider === 'custom_api_gateway' || !currentMeta.isBuiltin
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
                    {!currentMeta.isBuiltin || activeProvider === 'custom_api_gateway'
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

        {/* Bottom-Right Connection Test Buttons & Results inside Frame 1 */}
        <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
              <RefreshCw size={14} style={testingKeyPool ? { animation: 'mdcSpin 0.85s linear infinite' } : undefined} />
              <span>{testingKeyPool ? 'กำลังทดสอบ Key Pool...' : '⚡ ทดสอบ Key Pool รายคีย์'}</span>
            </button>
          </div>

          {gatewayTestFeedback && (
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: gatewayTestFeedback.ok ? '#047857' : '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '6px', background: gatewayTestFeedback.ok ? '#f0fdf4' : '#fef2f2', border: `1px solid ${gatewayTestFeedback.ok ? '#86efac' : '#fecaca'}`, padding: '8px 12px', borderRadius: '8px' }}>
              {gatewayTestFeedback.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{gatewayTestFeedback.msg}</span>
            </div>
          )}

          {keyPoolTestResult && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '11px',
                backgroundColor: keyPoolTestResult.ok ? '#f0fdf4' : '#fef2f2',
                border: `1.5px solid ${keyPoolTestResult.ok ? '#86efac' : '#fecaca'}`,
                color: keyPoolTestResult.ok ? '#15803d' : '#b91c1c'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13px', flexWrap: 'wrap' }}>
                {keyPoolTestResult.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>{keyPoolTestResult.message}</span>
                {keyPoolTestResult.endpointUrl && (
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 500, color: '#64748b' }}>
                    ({keyPoolTestResult.endpointUrl})
                  </span>
                )}
              </div>
              {keyPoolTestResult.poolResults && keyPoolTestResult.poolResults.length > 0 && (
                <div style={{ marginTop: '9px', paddingTop: '9px', borderTop: `1px dashed ${keyPoolTestResult.ok ? '#bbf7d0' : '#fecaca'}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
        </div>
        )}
      </div>

      {/* Section 2 (Full Width): 2-Column Model List + Advisor + 3-Tier Routing + Advance Panel */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 18px' }}>
        <div
          onClick={() => toggleSection('routing')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            cursor: 'pointer'
          }}
        >
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Cpu size={16} color="#7c3aed" />
            <span>2. เลือกโมเดลสำหรับการวิเคราะห์</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            {openSections.routing && (
              <button
                type="button"
                disabled={recommendingRouting}
                onClick={(e) => {
                  e.stopPropagation();
                  void handleRecommendWithAi();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 13px',
                  borderRadius: '9px',
                  border: '1px solid #a78bfa',
                  background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: recommendingRouting ? 'wait' : 'pointer',
                  boxShadow: '0 2px 6px rgba(124, 58, 237, 0.25)',
                  whiteSpace: 'nowrap',
                  fontFamily: "'Kanit', sans-serif"
                }}
                title="ให้โมเดลที่ระบุวิเคราะห์รายชื่อโมเดลใน List ด้านซ้าย แล้วจัดสรรใส่ 3-Tier และทั้ง 6 กลุ่มงานใน Advance (รวม Custom) ให้อัตโนมัติ"
              >
                {recommendingRouting ? (
                  <Loader2 size={14} style={{ animation: 'mdcSpin 0.85s linear infinite' }} />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{recommendingRouting ? 'กำลังเลือกโมเดลให้...' : 'ให้ AI เลือกโมเดลให้'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSection('routing');
              }}
              aria-label={openSections.routing ? 'ปิดส่วนที่ 2' : 'เปิดส่วนที่ 2'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              {openSections.routing ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </div>

        {openSections.routing && (
        <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Top 2-Button Mode Bar: เลือกโมเดล | Advance */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'inline-flex', gap: '6px', padding: '4px', borderRadius: '10px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0' }}>
            <button
              type="button"
              onClick={() => setRoutingViewMode('tiers')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: routingViewMode === 'tiers' ? '1px solid #2563eb' : '1px solid transparent',
                backgroundColor: routingViewMode === 'tiers' ? '#ffffff' : 'transparent',
                color: routingViewMode === 'tiers' ? '#1d4ed8' : '#475569',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: routingViewMode === 'tiers' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Cpu size={14} />
              <span>เลือกโมเดล</span>
            </button>
            <button
              type="button"
              onClick={() => setRoutingViewMode('advance')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: routingViewMode === 'advance' ? '1px solid #7c3aed' : '1px solid transparent',
                backgroundColor: routingViewMode === 'advance' ? '#ffffff' : 'transparent',
                color: routingViewMode === 'advance' ? '#6d28d9' : '#475569',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: routingViewMode === 'advance' ? '0 1px 3px rgba(124, 58, 237, 0.12)' : 'none',
                fontFamily: "'Kanit', sans-serif"
              }}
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
                  <span style={{ fontSize: '10.5px', padding: '0px 6px', borderRadius: '999px', backgroundColor: '#7c3aed', color: '#ffffff', fontWeight: 800 }}>
                    {overrideCount}
                  </span>
                );
              })()}
            </button>
          </div>
        </div>

        {/* 1:3 Split Layout: Left = Provider Model List (sticky) / Right = 3-Tier OR Advance */}
        <div className="mdc-routing-split">
          {/* LEFT (1 part): Provider Model List Manager */}
          <div
            style={{
              position: 'sticky',
              top: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
              padding: '12px',
              borderRadius: '11px',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1'
            }}
          >
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
              รายชื่อโมเดลของ {currentMeta.title} ({currentModelList.length})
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
                maxHeight: routingViewMode === 'advance' ? '460px' : '285px',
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
                  ยังไม่มีรายชื่อโมเดล — พิมพ์เพิ่มด้านบน
                </div>
              ) : (
                currentModelList.map((mId) => {
                  const isSelected = selectedListModel === mId;
                  const isFast = fastModel.trim() === mId;
                  const isStd = standardModel.trim() === mId;
                  const isReas = reasoningModel.trim() === mId;
                  const isJudge = advisorModel.trim() === mId;
                  const isEmbed = isLikelyEmbeddingModel(mId);

                  return (
                    <div
                      key={mId}
                      onClick={() => setSelectedListModel(mId)}
                      onDoubleClick={() => {
                        setSelectedListModel(mId);
                        handleAssignSelectedModel(mId);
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
                      title="คลิกเพื่อเลือก • ดับเบิลคลิกเพื่อใส่ลงช่องเป้าหมายที่เลือกทันที"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flexWrap: 'wrap' }}>
                        <code style={{ fontSize: '11.5px', fontWeight: isSelected ? 700 : 500, color: isSelected ? '#1d4ed8' : '#0f172a', wordBreak: 'break-all' }}>
                          {mId}
                        </code>
                        {isJudge && <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#6b21a8', background: '#faf5ff', border: '1px solid #d8b4fe', padding: '0 5px', borderRadius: '999px' }}>AI เลือก</span>}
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

            {/* Assign Selected Model to Target Slot / Advance Task Button */}
            <button
              type="button"
              disabled={!selectedListModel}
              onClick={() => handleAssignSelectedModel(selectedListModel)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '5px',
                padding: '8px 10px',
                borderRadius: '9px',
                border: selectedListModel
                  ? (routingViewMode === 'advance' ? '1.5px solid #7c3aed' : '1.5px solid #2563eb')
                  : '1px solid #cbd5e1',
                backgroundColor: selectedListModel
                  ? (routingViewMode === 'advance' ? '#7c3aed' : '#2563eb')
                  : '#e2e8f0',
                color: selectedListModel ? '#ffffff' : '#64748b',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: selectedListModel ? 'pointer' : 'not-allowed',
                fontFamily: "'Kanit', sans-serif",
                textAlign: 'center'
              }}
            >
              <span>
                {selectedListModel ? `เลือก "${selectedListModel}"` : 'คลิกเลือกโมเดลจาก List'}
              </span>
              <ArrowRight size={13} />
              <span>
                {routingViewMode === 'advance'
                  ? (() => {
                      const t = AI_TASK_META_LIST.find((x) => x.key === selectedAdvanceTask);
                      return t ? `ใส่ใน ข้อ ${t.num}` : 'ใส่ในกลุ่มงาน';
                    })()
                  : selectedTargetSlot === 'judge'
                    ? 'ใส่ใน โมเดลสำหรับให้ AI เลือกโมเดลให้'
                    : selectedTargetSlot === 'fast'
                      ? 'ใส่ใน Tier 1 (Fast)'
                      : selectedTargetSlot === 'reasoning'
                        ? 'ใส่ใน Tier 3 (Reasoning)'
                        : 'ใส่ใน Tier 2 (Standard)'}
              </span>
            </button>
          </div>

          {/* RIGHT (3 parts): Either 'เลือกโมเดล' (Advisor + 3-Tier) OR 'Advance' (6 Workloads) */}
          {routingViewMode === 'tiers' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', justifyContent: 'space-between' }}>
            {/* AI Advisor / Judge Model Card above all 3 Tiers */}
            <div
              onClick={() => setSelectedTargetSlot('judge')}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '12px 14px',
                borderRadius: '11px',
                backgroundColor: selectedTargetSlot === 'judge' ? '#faf5ff' : '#f5f3ff',
                border: selectedTargetSlot === 'judge' ? '2px solid #7c3aed' : '1.5px solid #c4b5fd',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '12px', fontWeight: 800, color: '#6d28d9', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Sparkles size={13} />
                  <span>โมเดลสำหรับให้ AI เลือกโมเดลให้</span>
                </label>
                {selectedTargetSlot === 'judge' ? (
                  <span style={{ fontSize: '10px', fontWeight: 800, color: '#ffffff', backgroundColor: '#7c3aed', padding: '1px 8px', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                    เป้าหมายที่เลือก
                  </span>
                ) : (
                  <span style={{ fontSize: '10px', fontWeight: 600, color: '#6d28d9', whiteSpace: 'nowrap' }}>
                    คลิกเพื่อเลือกเป็นเป้าหมาย
                  </span>
                )}
              </div>
              <input
                value={advisorModel}
                onFocus={() => setSelectedTargetSlot('judge')}
                onChange={(e) => setAdvisorModel(e.target.value)}
                placeholder="ระบุชื่อโมเดลที่จะใช้ให้ AI เลือกโมเดลให้..."
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: selectedTargetSlot === 'judge' ? '1.5px solid #7c3aed' : '1px solid #c4b5fd',
                  backgroundColor: '#ffffff',
                  fontFamily: 'monospace',
                  fontSize: '12.5px'
                }}
              />
            </div>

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
              const isTarget = selectedTargetSlot === tc.tier;
              return (
                <div
                  key={tc.tier}
                  onClick={() => setSelectedTargetSlot(tc.tier)}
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
                    onFocus={() => setSelectedTargetSlot(tc.tier)}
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
          ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: 32, height: 32, borderRadius: '9px', backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', color: '#6d28d9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <SlidersHorizontal size={16} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                  รายละเอียดและการกำหนดโมเดล AI แยกตามกลุ่มงาน (Advance — 6 กลุ่มงานที่ใช้ AI จริง)
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  คลิกการ์ดกลุ่มงานเพื่อเลือกเป็นเป้าหมาย แล้วเลือกชื่อโมเดลจาก List ด้านซ้ายใส่ได้เลย (หากไม่อยู่ใน 3-Tier จะตั้งเป็น Custom อัตโนมัติ)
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
                const isSelectedTask = selectedAdvanceTask === item.key;

                return (
                  <div
                    key={item.key}
                    onClick={() => setSelectedAdvanceTask(item.key)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      backgroundColor: isSelectedTask ? '#f5f3ff' : isCustomMode ? '#faf5ff' : '#f8fafc',
                      border: isSelectedTask ? '2px solid #7c3aed' : isCustomMode ? '1.5px solid #c4b5fd' : '1px solid #e2e8f0',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(240px, 1.45fr) minmax(240px, 1fr)',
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
                        {isSelectedTask && (
                          <span style={{ fontSize: '10px', fontWeight: 800, color: '#ffffff', backgroundColor: '#7c3aed', padding: '1px 8px', borderRadius: '999px', whiteSpace: 'nowrap' }}>
                            เป้าหมายที่เลือก
                          </span>
                        )}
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
                                onClick={(e) => {
                                  e.stopPropagation();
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
                            onClick={(e) => {
                              e.stopPropagation();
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
                          onClick={(e) => e.stopPropagation()}
                          onFocus={() => setSelectedAdvanceTask(item.key)}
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
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </div>
        </div>
        )}
      </div>

      {/* Section 3: Privacy (No-Training) — Full Width Row */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 18px' }}>
        <div
          onClick={() => toggleSection('privacy')}
          style={{
            fontSize: '14px',
            fontWeight: 800,
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            cursor: 'pointer'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Lock size={16} color="#059669" />
            <span>3. ความเป็นส่วนตัว (No-Training)</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSection('privacy');
            }}
            aria-label={openSections.privacy ? 'ปิดส่วนที่ 3' : 'เปิดส่วนที่ 3'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#f8fafc',
              color: '#334155',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {openSections.privacy ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
        {openSections.privacy && (
          <div style={{ marginTop: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={enforceNoTraining} onChange={(e) => setEnforceNoTraining(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>บังคับห้ามนำข้อมูลไปฝึกสอนโมเดล (data_collection: "deny")</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={zdrEnabled} onChange={(e) => setZdrEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด Zero Data Retention (ZDR) เมื่อผู้ให้บริการรองรับ</span>
            </label>
          </div>
        )}
      </div>

      {/* Section 4: Response Caching — Full Width Row */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 18px' }}>
        <div
          onClick={() => toggleSection('caching')}
          style={{
            fontSize: '14px',
            fontWeight: 800,
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            cursor: 'pointer'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Zap size={16} color="#2563eb" />
            <span>4. Response Caching</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSection('caching');
            }}
            aria-label={openSections.caching ? 'ปิดส่วนที่ 4' : 'เปิดส่วนที่ 4'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#f8fafc',
              color: '#334155',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {openSections.caching ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
        {openSections.caching && (
          <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer', flex: '1 1 280px' }}>
              <input type="checkbox" checked={cacheEnabled} onChange={(e) => setCacheEnabled(e.target.checked)} />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>เปิด AI Response Caching ลดการใช้ Token ซ้ำ</span>
            </label>
            {cacheEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '9px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12.5px', flexWrap: 'wrap' }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>อายุแคช (TTL):</span>
                <input
                  type="number"
                  min={60}
                  max={604800}
                  value={cacheTtlSeconds}
                  onChange={(e) => setCacheTtlSeconds(Number(e.target.value) || 3600)}
                  style={{ width: '96px', padding: '5px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', textAlign: 'right', fontWeight: 700 }}
                />
                <span style={{ color: '#64748b' }}>วินาที ({Math.round(cacheTtlSeconds / 60)} นาที)</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unified Save Bar (Outside Frames, Bottom-Right) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '2px 2px 0' }}>
        <div>
          {feedback && (
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: feedback.ok ? '#047857' : '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '6px', background: feedback.ok ? '#f0fdf4' : '#fef2f2', border: `1px solid ${feedback.ok ? '#86efac' : '#fecaca'}`, padding: '8px 12px', borderRadius: '8px' }}>
              {feedback.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{feedback.msg}</span>
            </div>
          )}
        </div>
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
  );
};
