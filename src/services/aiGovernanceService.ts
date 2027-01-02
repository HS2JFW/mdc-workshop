/**
 * Frontend REST Client for TOR 4.5 AI Governance, Agentic AI, HITL, Token Quota & NLP Signals
 */
import { getCurrentActorSnapshot } from './platformLogService';

export type BuiltinAiProviderId =
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'google_gemini'
  | 'custom_api_gateway';

export type AiProviderId = BuiltinAiProviderId | (string & {});

export type AiProviderProtocol = 'openai_compatible' | 'anthropic';

export interface AiProviderRegistryItem {
  id: AiProviderId;
  label: string;
  sub?: string;
  baseUrl: string;
  protocol: AiProviderProtocol;
  supportsZdrHeader?: boolean;
  noTrainingPolicyUrl?: string;
  apiKeyPortalUrl?: string;
  portalLabel?: string;
  keyPlaceholder?: string;
  isBuiltin?: boolean;
  defaultModels?: {
    fast: string;
    standard: string;
    reasoning: string;
  };
  defaultModelList?: string[];
}

export type ModelTier = 'fast' | 'standard' | 'reasoning';

export type AiTaskKey =
  | 'unstructured_ingest'
  | 'synergy_dashboard'
  | 'project_grant'
  | 'report_copilot'
  | 'socialeye_nlp'
  | 'agentic_ai';

export interface AiTaskRouteRule {
  tier: ModelTier;
  customModel: string;
}

export type AiTaskRoutingMap = Record<AiTaskKey, AiTaskRouteRule>;

export const DEFAULT_AI_TASK_ROUTING: AiTaskRoutingMap = {
  unstructured_ingest: { tier: 'standard', customModel: '' },
  synergy_dashboard: { tier: 'reasoning', customModel: '' },
  project_grant: { tier: 'standard', customModel: '' },
  report_copilot: { tier: 'standard', customModel: '' },
  socialeye_nlp: { tier: 'fast', customModel: '' },
  agentic_ai: { tier: 'reasoning', customModel: '' }
};

export interface AiTaskMetaItem {
  key: AiTaskKey;
  num: string;
  title: string;
  location: string;
  detail: string;
  defaultTier: ModelTier;
  subItems?: string[];
  note?: string;
  samplePrompt: string;
}

export const AI_TASK_META_LIST: AiTaskMetaItem[] = [
  {
    key: 'unstructured_ingest',
    num: '1',
    title: 'แปลงไฟล์เป็นตาราง (Unstructured Ingest)',
    location: 'Dataset → นำเข้าไฟล์',
    detail: 'Multimodal AI อ่านไฟล์ PDF, รูปภาพ (PNG/JPG/WebP), DOCX, TXT และ HTML ร่วมกับคำสั่งผู้ใช้ แล้วสกัดเป็นคอลัมน์และแถวข้อมูลมาตรฐานเข้าคลัง DuckDB อัตโนมัติ',
    defaultTier: 'standard',
    samplePrompt: 'สกัดตารางสรุปโครงการชุมชนคุณธรรมแยกตามจังหวัด (เชียงราย, ลำปาง, อุดรธานี) พร้อมคอลัมน์: จังหวัด, ชื่อโครงการ, มิติคุณธรรม, จำนวนผู้เข้าร่วม, สถานะ'
  },
  {
    key: 'synergy_dashboard',
    num: '2',
    title: 'Data Synergy & Dashboard Generator',
    location: 'Dataset → Synergy / วิเคราะห์',
    detail: 'วิเคราะห์สหสัมพันธ์ระหว่างข้อมูลเชิงพื้นที่ ศคธ. × หน่วยงานภายนอก 77 จังหวัด สังเคราะห์ข้อเสนอแนะเชิงนโยบาย และออกแบบ Blueprint กราฟ แผนที่ และ KPI บนหน้าวิเคราะห์',
    defaultTier: 'reasoning',
    samplePrompt: 'วิเคราะห์สหสัมพันธ์ระหว่างดัชนีคุณธรรมกับสัญญาณสังคมความรุนแรงสูง 77 จังหวัด พร้อมเสนอ Blueprint กราฟและข้อเสนอแนะเชิงนโยบายระดับ A1 จำนวน 3 ข้อ'
  },
  {
    key: 'project_grant',
    num: '3',
    title: 'ประเมินโครงการ & ร่างข้อเสนอขอทุน',
    location: 'กิจกรรม / Hackathon / เขียนโครงการ',
    detail: 'ประเมินผลกระทบคุณธรรม 5 ด้าน (ก่อน/หลัง), แนะนำแนวคิดโครงการ, ตรวจข้อเสนอ Hackathon ตามเกณฑ์ Rubric และดึงบริบทแหล่งทุนมาร่างข้อเสนอโครงการ 16 หัวข้อ',
    defaultTier: 'standard',
    samplePrompt: 'ช่วยประเมินและร่างข้อเสนอโครงการ "เยาวชนจิตอาสาวินัยจราจร 100%" ในโรงเรียนนำร่อง 10 แห่ง พร้อม KPI และกรอบงบประมาณเบื้องต้น'
  },
  {
    key: 'report_copilot',
    num: '4',
    title: 'Report & Chart Copilot',
    location: 'รายงาน (Report Studio)',
    detail: 'รับคำสั่งภาษาไทยเพื่อปรับแต่งโครงสร้างเนื้อหารายงาน สรุปผู้บริหาร สไลด์นำเสนอ รวมถึงปรับชนิดกราฟ หัวข้อ สี คำอธิบาย และชุดข้อมูลในแต่ละบล็อกกราฟ',
    defaultTier: 'standard',
    samplePrompt: 'ปรับบทสรุปผู้บริหารเรื่องแนวโน้มดัชนีคุณธรรมประจำไตรมาสให้กระชับไม่เกิน 5 ข้อ พร้อมแนะนำชนิดกราฟเปรียบเทียบรายภูมิภาค'
  },
  {
    key: 'socialeye_nlp',
    num: '5',
    title: 'SocialEye & NLP Classifier',
    location: 'Social Eye',
    detail: 'จำแนกข่าวสาร ข้อร้องเรียน และข้อเสนอแนะเป็นความรู้สึกบวก/กลาง/ลบ ให้คะแนนความรุนแรง 1–5 คะแนนความพึงพอใจ และระบุมิติคุณธรรม 5 ด้านอัตโนมัติ',
    defaultTier: 'fast',
    note: 'System Prompts (3 Agents) และเกณฑ์ Rubric ของ SocialEye ยังปรับแต่งได้ที่แท็บ "5. ตั้งค่า Social Eye → Prompts & Rubrics AI"',
    samplePrompt: 'วิเคราะห์ข้อความร้องเรียน: "ประชาชนร้องเรียนความไม่โปร่งใสในการจัดซื้อจัดจ้างโครงการชุมชนและขอให้เปิดเผยรายละเอียดงบประมาณออนไลน์"'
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
    ],
    samplePrompt: 'วิเคราะห์ภาพรวมความสัมพันธ์ระหว่างดัชนีคุณธรรมกับสัญญาณสังคมความรุนแรงสูง พร้อมเสนอข้อเสนอแนะเชิงนโยบาย 3 ข้อสำหรับผู้บริหาร'
  }
];

export type WorkflowNodeType = 'start' | 'orchestrator' | 'agent' | 'verifier' | 'hitl_gate' | 'output';
export type WorkflowNodeModelMode = 'inherit' | 'fast' | 'standard' | 'reasoning' | 'custom';
export type WorkflowEdgeCondition = 'always' | 'pass' | 'retry';

export interface WorkflowGraphNode {
  id: string;
  type: WorkflowNodeType;
  name: string;
  roleTitle: string;
  description: string;
  systemPrompt: string;
  modelMode: WorkflowNodeModelMode;
  customModel: string;
  allowedTools: string[];
  allowedDatasets: string[];
  requireHitl: boolean;
  maxRetries: number;
  verificationCriteria: string;
  x: number;
  y: number;
}

export interface WorkflowGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  condition: WorkflowEdgeCondition;
}

export interface WorkflowGraphData {
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
}

export interface AiAgentWorkflowConfig {
  taskKey: AiTaskKey;
  title: string;
  description: string;
  isActive: boolean;
  graph: WorkflowGraphData;
  updatedBy: string;
  updatedAt: string;
}

export interface WorkflowNodeTrace {
  nodeId: string;
  nodeName: string;
  nodeType: WorkflowNodeType;
  status: string;
  modelUsed: string;
  durationMs: number;
  attempt: number;
  toolCalls: Array<{ tool: string; args: Record<string, unknown>; ok: boolean; summary: string }>;
  promptTokens?: number;
  completionTokens?: number;
  verifiedPassed?: boolean;
  verifiedScore?: number;
  verifiedFeedback?: string;
  outputPreview: string;
  outputText: string;
}

export interface WorkflowRunResult {
  ok: boolean;
  runId: string;
  traceId: string;
  taskKey: AiTaskKey;
  workflowTitle: string;
  status: string;
  hitlItemId?: string;
  executionMode: string;
  nodeTraces: WorkflowNodeTrace[];
  dataSources: AgentDataSourceRef[];
  finalOutput: string;
  durationMs: number;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  createdAt: string;
  error?: string;
}

const TIER_MODELS_CACHE_KEY = 'mdc_ai_tier_models_v1';
const TASK_ROUTING_CACHE_KEY = 'mdc_ai_task_routing_v1';

export function syncAiRoutingCache(cfg: AiProviderConfig): void {
  if (typeof window === 'undefined' || !cfg) return;
  try {
    localStorage.setItem(
      TIER_MODELS_CACHE_KEY,
      JSON.stringify({
        fast: cfg.fastModel || '',
        standard: cfg.standardModel || '',
        reasoning: cfg.reasoningModel || ''
      })
    );
    if (cfg.taskRouting) {
      localStorage.setItem(TASK_ROUTING_CACHE_KEY, JSON.stringify(cfg.taskRouting));
    }
  } catch {}
}

export function resolveModelForTask(taskKey: AiTaskKey, fallbackModel?: string): string {
  const defaultRule = DEFAULT_AI_TASK_ROUTING[taskKey];
  if (typeof window !== 'undefined') {
    try {
      const routingRaw = localStorage.getItem(TASK_ROUTING_CACHE_KEY);
      const routing = routingRaw ? (JSON.parse(routingRaw) as Partial<AiTaskRoutingMap>) : null;
      const rule = routing?.[taskKey] || defaultRule;
      const custom = String(rule?.customModel || '').trim();
      if (custom) return custom;

      const tiersRaw = localStorage.getItem(TIER_MODELS_CACHE_KEY);
      const tiers = tiersRaw ? (JSON.parse(tiersRaw) as Partial<Record<ModelTier, string>>) : null;
      const tierModel = tiers?.[rule?.tier || defaultRule.tier];
      if (tierModel && String(tierModel).trim()) return String(tierModel).trim();
    } catch {}
    try {
      const stored = localStorage.getItem('ai_model');
      if (stored && stored.trim()) return stored.trim();
    } catch {}
  }
  return fallbackModel || 'openai/gpt-4o-mini';
}

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  sub?: string;
  baseUrl: string;
  protocol?: AiProviderProtocol;
  supportsZdrHeader: boolean;
  noTrainingPolicyUrl: string;
  apiKeyPortalUrl?: string;
  portalLabel?: string;
  keyPlaceholder?: string;
  isBuiltin?: boolean;
  defaultModels?: {
    fast: string;
    standard: string;
    reasoning: string;
  };
  defaultModelList?: string[];
}

export interface AiProviderKeyPoolSummary {
  keyCount: number;
  maskedKeys: Array<{ slot: number; masked: string }>;
}

export interface AiProviderConfig {
  id: string;
  activeProvider: AiProviderId;
  baseUrl: string;
  azureDeployment?: string;
  azureApiVersion?: string;
  fastModel: string;
  standardModel: string;
  reasoningModel: string;
  enforceNoTraining: boolean;
  zdrEnabled: boolean;
  cacheEnabled: boolean;
  cacheTtlSeconds: number;
  keyCount: number;
  maskedKeys: Array<{ slot: number; masked: string }>;
  providerKeyPools?: Partial<Record<string, AiProviderKeyPoolSummary>>;
  providerBaseUrls?: Partial<Record<string, string>>;
  providerModels?: Partial<Record<string, string[]>>;
  providerRegistry?: AiProviderRegistryItem[];
  taskRouting?: AiTaskRoutingMap;
  updatedBy: string;
  updatedAt: string;
  presets: Record<string, AiProviderPreset>;
  builtinPresets?: Record<string, AiProviderPreset>;
}

export interface AiRoutingRecommendationItem {
  mode: 'tier' | 'custom';
  tier: ModelTier;
  customModel: string;
  reason: string;
}

export interface AiRoutingRecommendationResult {
  ok: boolean;
  source?: 'ai' | 'heuristic';
  usedModel?: string;
  provider?: AiProviderId | string;
  fallbackReason?: string;
  error?: string;
  recommendation?: {
    fastModel: string;
    standardModel: string;
    reasoningModel: string;
    embeddingModel: string;
    summary: string;
    taskRouting: Record<AiTaskKey, AiRoutingRecommendationItem>;
  };
}

export interface AiKeyPoolTestItem {
  slot: number;
  maskedKey: string;
  success: boolean;
  status?: number;
  latencyMs?: number;
  message: string;
}

export interface AiKeyPoolTestResult {
  ok: boolean;
  provider: AiProviderId | string;
  model: string;
  endpointUrl: string;
  message: string;
  poolResults: AiKeyPoolTestItem[];
}

export interface AiAgentConfig {
  id: string;
  name: string;
  roleTitle: string;
  description: string;
  systemPrompt: string;
  modelTier: ModelTier;
  allowedTools: string[];
  allowedDatasets: string[];
  requireHitl: boolean;
  sensitivityLevel: 'low' | 'medium' | 'high';
  scheduleCron: string;
  maxSteps: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AgentToolCatalogItem {
  name: string;
  label: string;
  description: string;
}

export interface AgentReasoningStep {
  step: number;
  phase: string;
  detail: string;
}

export interface AgentDataSourceRef {
  type: string;
  label: string;
  table?: string;
  url?: string;
  rowCount?: number;
}

export interface AgentRunResult {
  ok: boolean;
  runId: string;
  traceId: string;
  agentId: string;
  agentName: string;
  status: string;
  hitlItemId?: string;
  plan: string[];
  toolCalls: Array<{ tool: string; args: Record<string, unknown>; ok: boolean; summary: string }>;
  reasoningSteps: AgentReasoningStep[];
  dataSources: AgentDataSourceRef[];
  output: {
    text: string;
    executionMode?: string;
    modelUsed?: string;
    providerUsed?: string;
    noTrainingEnforced?: boolean;
  };
  usage: { promptTokens: number; completionTokens: number };
  durationMs: number;
  createdAt: string;
  error?: string;
}

export interface HitlQueueItem {
  id: string;
  run_id: string;
  trace_id: string;
  agent_id: string;
  agent_name: string;
  task_type: string;
  sensitivity_level: 'low' | 'medium' | 'high';
  title: string;
  target_scope: string;
  aiOutput: Record<string, unknown>;
  editedOutput: Record<string, unknown> | null;
  reasoning_summary: string;
  dataSources: AgentDataSourceRef[];
  status: 'pending_approval' | 'approved' | 'edited_and_approved' | 'rejected';
  submitted_by: string;
  reviewer_id: string;
  reviewer_name: string;
  reviewer_notes: string;
  reviewed_at: string;
  created_at: string;
}

export interface TokenQuotaSummary {
  ok: boolean;
  budget: {
    monthKey: string;
    monthlyTokenLimit: number;
    alertThresholdPct: number;
    perUserRpmLimit: number;
    perUserHourlyTokenLimit: number;
    assumptions: Record<string, string | number>;
    alert80SentAt: string;
    forecast15dAlertSentAt: string;
    updatedBy: string;
    updatedAt: string;
  };
  usage: {
    monthKey: string;
    totalCalls: number;
    promptTokens: number;
    completionTokens: number;
    usedTokens: number;
    remainingTokens: number;
    usagePct: number;
    elapsedDays: number;
    daysInMonth: number;
    dailyBurnRate: number;
    projectedMonthEndTokens: number;
    projectedDaysRemaining: number | null;
    alert80Triggered: boolean;
    needs15DayNotice: boolean;
  };
  cache: {
    cachedEntries: number;
    totalHits: number;
    tokensSaved: number;
    hitRatePct: number;
  };
  byModel: Array<{ model: string; calls: number; totalTokens: number }>;
  byActor: Array<{ actorId: string; calls: number; totalTokens: number }>;
}

export interface NlpSocialSignalItem {
  id: string;
  source_type: 'complaint' | 'news' | 'suggestion' | 'gov_web' | 'socialeye';
  source_name: string;
  source_url: string;
  province: string;
  virtue_dimension: string;
  raw_text: string;
  summary_th: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentiment_score: number;
  severity_level: number;
  satisfaction_score: number;
  keywords: string[];
  reasoning_text: string;
  approval_status: 'approved' | 'pending_approval' | 'rejected';
  hitl_item_id: string;
  created_at: string;
}

export interface NlpSignalsResponse {
  ok: boolean;
  kpis: {
    total: number;
    positiveCount: number;
    neutralCount: number;
    negativeCount: number;
    positivePct: number;
    negativePct: number;
    highSeverityCount: number;
    avgSatisfaction: number;
    pendingApprovalCount: number;
  };
  bySeverity: Array<{ level: number; count: number }>;
  byVirtue: Array<{
    virtue: string;
    total: number;
    positive: number;
    neutral: number;
    negative: number;
    avgSatisfaction: number;
  }>;
  bySource: Array<{ sourceType: string; count: number }>;
  satisfactionTrend?: Array<{
    date: string;
    label: string;
    total: number;
    positive: number;
    neutral: number;
    negative: number;
    highSeverity: number;
    avgSatisfaction: number;
  }>;
  items: NlpSocialSignalItem[];
}

function actorHeaders(): Record<string, string> {
  const actor = getCurrentActorSnapshot();
  return {
    'Content-Type': 'application/json',
    'X-MDC-Actor': actor.actor_id,
    'X-MDC-Actor-Role': actor.actor_role,
    ...(actor.actor_tier ? { 'X-MDC-Actor-Tier': actor.actor_tier } : {})
  };
}

// --- 1. AI Providers & No-Training Policy ---
export async function fetchAiProviderConfig(): Promise<AiProviderConfig> {
  const r = await fetch('/api/admin/ai-providers', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  syncAiRoutingCache(j.config);
  return j.config;
}

export interface SocialEyeGatewaySyncPayload {
  syncFromPrimary: boolean;
  endpoint?: string;
  apiKey?: string;
  embeddingModel?: string;
}

export interface SocialEyeAiSettings {
  llm_endpoint: string;
  llm_api_key: string;
  llm_model: string;
  llm_embedding_model: string;
  updated_by?: string;
}

export async function saveAiProviderConfig(
  payload: Partial<AiProviderConfig> & {
    apiKeysPool?: string;
    providerKeysPools?: Partial<Record<string, string>>;
    providerBaseUrls?: Partial<Record<string, string>>;
    providerModels?: Partial<Record<string, string[]>>;
    providerRegistry?: AiProviderRegistryItem[];
    taskRouting?: AiTaskRoutingMap;
    systemPrompt?: string;
    generatorPrompt?: string;
    socialEyeGateway?: SocialEyeGatewaySyncPayload;
  }
): Promise<AiProviderConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/ai-providers', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  syncAiRoutingCache(j.config);
  return j.config;
}

export async function testAiProviderKeyPool(payload: {
  provider: AiProviderId;
  protocol?: AiProviderProtocol;
  baseUrl?: string;
  apiKeysPool?: string;
  model?: string;
  modelTier?: ModelTier;
}): Promise<AiKeyPoolTestResult> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/ai-providers/test-pool', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  return r.json();
}

export async function fetchProviderAvailableModels(payload: {
  provider: AiProviderId;
  protocol?: AiProviderProtocol;
  baseUrl?: string;
  apiKeysPool?: string;
}): Promise<{ ok: boolean; provider: string; endpointUrl?: string; count: number; models: string[]; message: string }> {
  const r = await fetch('/api/admin/ai-providers/fetch-models', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify(payload)
  });
  return r.json();
}

export async function recommendAiModelRouting(payload: {
  provider: AiProviderId;
  protocol?: AiProviderProtocol;
  baseUrl?: string;
  apiKeysPool?: string;
  models: string[];
  judgeModel?: string;
}): Promise<AiRoutingRecommendationResult> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/ai-providers/recommend-routing', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  return r.json();
}

export async function testAiProviderConnection(
  modelTier: ModelTier = 'fast'
): Promise<{ ok: boolean; provider: string; model: string; durationMs: number; noTrainingEnforced: boolean; message: string }> {
  const r = await fetch('/api/admin/ai-providers/test', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ modelTier })
  });
  return r.json();
}

export async function fetchSocialEyeAiSettings(): Promise<SocialEyeAiSettings | null> {
  try {
    const r = await fetch('/socialeye-api/admin/settings', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    const s = j?.settings || {};
    return {
      llm_endpoint: String(s.llm_endpoint || ''),
      llm_api_key: String(s.llm_api_key || ''),
      llm_model: String(s.llm_model || ''),
      llm_embedding_model: String(s.llm_embedding_model || ''),
      updated_by: j?.meta?.llm_model?.updated_by || undefined
    };
  } catch {
    return null;
  }
}

export async function testSocialEyeLlmConnection(): Promise<{
  status: 'success' | 'error' | string;
  message: string;
  models?: string[];
}> {
  const r = await fetch('/socialeye-api/admin/llm/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  return r.json();
}

export async function fetchSocialEyeBudgetSettings(): Promise<{
  dailyBudgetThb: number;
  updatedBy?: string;
} | null> {
  try {
    const r = await fetch('/socialeye-api/admin/settings', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    const s = j?.settings || {};
    const val = Number(s.daily_budget_thb);
    return {
      dailyBudgetThb: Number.isFinite(val) && val > 0 ? val : 500,
      updatedBy: j?.meta?.daily_budget_thb?.updated_by || undefined
    };
  } catch {
    return null;
  }
}

export async function saveSocialEyeBudgetSettings(dailyBudgetThb: number): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const r = await fetch('/socialeye-api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: { daily_budget_thb: dailyBudgetThb } })
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      return { ok: false, error: txt.slice(0, 180) || `HTTP ${r.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// --- 2. Token Quota, Caching & Cost Governance ---
export async function fetchTokenQuotaSummary(monthKey?: string): Promise<TokenQuotaSummary> {
  const qs = monthKey ? `?month=${encodeURIComponent(monthKey)}` : '';
  const r = await fetch(`/api/admin/token-quota${qs}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function saveTokenQuotaBudget(payload: {
  monthKey?: string;
  monthlyTokenLimit: number;
  alertThresholdPct: number;
  perUserRpmLimit: number;
  perUserHourlyTokenLimit: number;
  assumptions?: Record<string, string | number>;
}): Promise<TokenQuotaSummary> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/token-quota', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function fetchQuarterlyTokenReport(): Promise<Record<string, unknown>> {
  const r = await fetch('/api/admin/token-quota/quarterly-report', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.report;
}

export async function fetch15DayNoticeDraft(monthKey?: string): Promise<Record<string, unknown>> {
  const qs = monthKey ? `?month=${encodeURIComponent(monthKey)}` : '';
  const r = await fetch(`/api/admin/token-quota/notice-15d${qs}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.notice;
}

export async function clearAiResponseCache(): Promise<void> {
  const r = await fetch('/api/admin/ai-cache/clear', {
    method: 'POST',
    headers: actorHeaders(),
    body: '{}'
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

// --- 3. Agentic AI Management & Playground ---
export async function fetchAiAgents(): Promise<{
  agents: AiAgentConfig[];
  toolCatalog: AgentToolCatalogItem[];
  recentRuns: Array<Record<string, unknown>>;
}> {
  const r = await fetch('/api/admin/agents', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return { agents: j.agents || [], toolCatalog: j.toolCatalog || [], recentRuns: j.recentRuns || [] };
}

export async function saveAiAgent(agent: Partial<AiAgentConfig>): Promise<AiAgentConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/admin/agents', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...agent, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.agent;
}

export async function deleteAiAgent(agentId: string): Promise<void> {
  const r = await fetch(`/api/admin/agents/${encodeURIComponent(agentId)}`, {
    method: 'DELETE',
    headers: actorHeaders()
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

export async function runAiAgent(
  agentId: string,
  goalPrompt: string,
  options?: { forceHitl?: boolean; title?: string; contextData?: unknown }
): Promise<AgentRunResult> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/agents/${encodeURIComponent(agentId)}/run`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({
      goalPrompt,
      actorId: actor.actor_id,
      forceHitl: options?.forceHitl,
      title: options?.title,
      contextData: options?.contextData
    })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function runScheduledAutonomousAgents(): Promise<{
  ok: boolean;
  executed: number;
  runs: AgentRunResult[];
}> {
  const r = await fetch('/api/admin/agents/run-scheduled', {
    method: 'POST',
    headers: actorHeaders(),
    body: '{}'
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// --- 4. HITL Pending Approval Queue ---
export async function fetchHitlQueue(
  status: 'all' | 'pending_approval' | 'approved' | 'edited_and_approved' | 'rejected' = 'all'
): Promise<{ pendingCount: number; items: HitlQueueItem[] }> {
  const r = await fetch(`/api/admin/hitl?status=${encodeURIComponent(status)}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return { pendingCount: j.pendingCount || 0, items: j.items || [] };
}

export async function reviewHitlItem(
  hitlId: string,
  payload: {
    decision: 'approved' | 'edited_and_approved' | 'rejected';
    editedOutput?: Record<string, unknown> | null;
    reviewerNotes?: string;
  }
): Promise<void> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/hitl/${encodeURIComponent(hitlId)}/review`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({
      ...payload,
      reviewerId: actor.actor_id,
      reviewerName: actor.actor_name || actor.actor_id
    })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
}

// --- 5. NLP Sentiment, Severity & Executive Satisfaction Signals ---
export async function fetchNlpSignals(filters?: {
  includePending?: boolean;
  sentiment?: string;
  sourceType?: string;
  virtue?: string;
  search?: string;
}): Promise<NlpSignalsResponse> {
  const p = new URLSearchParams();
  if (filters?.includePending) p.set('includePending', '1');
  if (filters?.sentiment && filters.sentiment !== 'all') p.set('sentiment', filters.sentiment);
  if (filters?.sourceType && filters.sourceType !== 'all') p.set('sourceType', filters.sourceType);
  if (filters?.virtue && filters.virtue !== 'all') p.set('virtue', filters.virtue);
  if (filters?.search?.trim()) p.set('search', filters.search.trim());
  const r = await fetch(`/api/nlp-signals?${p.toString()}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function analyzeNlpSignal(payload: {
  text?: string;
  sourceUrl?: string;
  sourceType: 'complaint' | 'news' | 'suggestion' | 'gov_web' | 'socialeye';
  sourceName?: string;
  province?: string;
  requireHitl?: boolean;
}): Promise<{ ok: boolean; signal: NlpSocialSignalItem; modelUsed: string; routedToHitl: boolean }> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/nlp-signals/analyze', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export async function analyzeNlpSignalsBatch(payload: {
  items: Array<{ text: string; sourceType?: string; sourceName?: string; province?: string; sourceUrl?: string }>;
  defaultSourceType?: string;
  defaultSourceName?: string;
  defaultProvince?: string;
}): Promise<{ ok: boolean; processed: number; routedToHitlCount: number; signals: NlpSocialSignalItem[] }> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch('/api/nlp-signals/analyze-batch', {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// --- 6. Agentic AI Multi-Node Workflows (LangGraph / LangChain Style) ---
export async function fetchAiWorkflows(): Promise<{
  workflows: AiAgentWorkflowConfig[];
  toolCatalog: AgentToolCatalogItem[];
  recentRuns: Array<Record<string, unknown>>;
}> {
  const r = await fetch('/api/admin/workflows', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return {
    workflows: j.workflows || [],
    toolCatalog: j.toolCatalog || [],
    recentRuns: j.recentRuns || []
  };
}

export async function saveAiWorkflow(
  taskKey: AiTaskKey,
  payload: {
    title?: string;
    description?: string;
    isActive?: boolean;
    graph?: WorkflowGraphData;
  }
): Promise<AiAgentWorkflowConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/workflows/${encodeURIComponent(taskKey)}`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.workflow;
}

export async function resetAiWorkflow(taskKey: AiTaskKey): Promise<AiAgentWorkflowConfig> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/workflows/${encodeURIComponent(taskKey)}/reset`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j.workflow;
}

export async function runAiWorkflow(
  taskKey: AiTaskKey,
  payload: {
    goalPrompt: string;
    contextData?: unknown;
    graph?: WorkflowGraphData;
  }
): Promise<WorkflowRunResult> {
  const actor = getCurrentActorSnapshot();
  const r = await fetch(`/api/admin/workflows/${encodeURIComponent(taskKey)}/run`, {
    method: 'POST',
    headers: actorHeaders(),
    body: JSON.stringify({ ...payload, actorId: actor.actor_id })
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
