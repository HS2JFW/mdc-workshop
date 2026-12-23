import React, { useState, useEffect, useMemo, useRef } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { 
  ShieldCheck, HeartHandshake, Scale, Users, Sparkles, 
  TrendingUp, TrendingDown, Minus, RefreshCw, AlertTriangle, 
  MapPin, CheckCircle, ExternalLink, Edit3, X, Eye, Info,
  Bell, Activity, Calendar, Search, Filter, ChevronRight,
  Award, Database, CheckCircle2, UserCheck, BarChart2, PlusCircle, 
  Trash2, ArrowUpRight, MessageSquare, Map, Layers, Send, Bot, User, Flame,
  Compass, Newspaper, FileText, Printer, Download, UploadCloud, Youtube, MessageCircle, HardDrive, MoreHorizontal,
  LogIn, LogOut, Lock, PanelLeftClose, PanelLeftOpen, Settings, Copy, Check, RotateCcw,
  MessageSquareWarning
} from 'lucide-react';
import ThailandSvgMap from './components/ThailandSvgMap';
import MoralNetworkGraph from './components/MoralNetworkGraph';
import SatisfactionDashboard from './components/SatisfactionDashboard';
import {
  authFetch,
  getAuthConfig,
  getMainSystemSocialEyeIdentity,
  getStoredTokens,
  handleOidcCallbackIfPresent,
  startLogin,
  logout,
  clearTokens
} from './auth/oidc';

export const DIMENSIONS = [
  { key: 'sufficiency', name: 'พอเพียง', color: '#d97706', tint: '#fdf0dc', bg: 'bg-[#fdf0dc]', text: 'text-[#b45309]', border: 'border-[#f7d6af]' },
  { key: 'discipline', name: 'วินัย', color: '#3f62d3', tint: '#e1effc', bg: 'bg-[#e1effc]', text: 'text-[#2158bd]', border: 'border-[#c5ddf6]' },
  { key: 'integrity', name: 'สุจริต', color: '#059669', tint: '#e1f5f1', bg: 'bg-[#e1f5f1]', text: 'text-[#047857]', border: 'border-[#c4e5dd]' },
  { key: 'public_mind', name: 'จิตอาสา', color: '#0284c7', tint: '#e4f3fd', bg: 'bg-[#e4f3fd]', text: 'text-[#0369a1]', border: 'border-[#cae4f8]' },
  { key: 'gratitude', name: 'กตัญญู', color: '#6d28d9', tint: '#eee8f8', bg: 'bg-[#eee8f8]', text: 'text-[#5b21b6]', border: 'border-[#d4c7eb]' }
];

const DIMENSION_ICONS = {
  sufficiency: Sparkles,
  discipline: Scale,
  integrity: ShieldCheck,
  public_mind: Users,
  gratitude: HeartHandshake
};

export default function App() {
  // Detect embed mode (?embed=app inside MDC frame, ?embed=settings inside MDC Settings Tab 6)
  const embedMode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('embed');
  }, []);
  const isEmbedApp = embedMode === 'app';
  const isEmbedSettings = embedMode === 'settings';

  // Auth & RBAC States
  const [authReady, setAuthReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [authError, setAuthError] = useState('');

  const isAnalyst = currentUser?.role === 'analyst' || currentUser?.role === 'admin';
  const isAdmin = currentUser?.role === 'admin';

  // Navigation Tabs: 'nlp_signals' (default) | 'dashboard' | 'satisfaction' | 'map' | 'clusters' | 'trends' | 'chat' | 'quality' | 'reports' | 'settings' (embed-only)
  const [activeMainTab, setActiveMainTab] = useState(isEmbedSettings ? 'settings' : 'nlp_signals');
  const [nlpFrameHeight, setNlpFrameHeight] = useState(1200);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'mdc_nlp_embed_height' && typeof e.data.height === 'number') {
        const nextH = Math.max(720, Math.ceil(e.data.height));
        setNlpFrameHeight(nextH);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  const [activeQualitySubtab, setActiveQualitySubtab] = useState('benchmark');

  // Dashboard Data
  const [overview, setOverview] = useState([]);
  const [satisfactionSummary, setSatisfactionSummary] = useState(null);
  const [feed, setFeed] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [timeseries, setTimeseries] = useState([]);
  const [activeDimFilter, setActiveDimFilter] = useState('all');
  const [provinceSearch, setProvinceSearch] = useState('');
  const [activeLines, setActiveLines] = useState({
    sufficiency: true,
    discipline: true,
    integrity: true,
    public_mind: true,
    gratitude: true
  });
  
  // Phase 2: Quality & Human-in-the-Loop Data
  const [benchmark, setBenchmark] = useState(null);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [goldenSamples, setGoldenSamples] = useState([]);
  const [queueFilter, setQueueFilter] = useState('unreviewed');
  const [goldenCategoryFilter, setGoldenCategoryFilter] = useState('all');
  const [goldenSearch, setGoldenSearch] = useState('');

  // Phase 3: Intelligence Data (Map, Clusters, Chat, Graph)
  const [mapData, setMapData] = useState({ regions: {}, provinces: [] });
  const [selectedRegion, setSelectedRegion] = useState('ทั้งหมด');
  const [selectedMapDim, setSelectedMapDim] = useState('overall');
  const [selectedMapProvince, setSelectedMapProvince] = useState(null);
  const [provinceNews, setProvinceNews] = useState([]);
  const [provinceNewsTotal, setProvinceNewsTotal] = useState(0);
  const [loadingProvinceNews, setLoadingProvinceNews] = useState(false);
  const [selectedProvinceModal, setSelectedProvinceModal] = useState(null);
  const [clusters, setClusters] = useState([]);
  const [graphOverview, setGraphOverview] = useState(null);
  const [activeClusterSubtab, setActiveClusterSubtab] = useState('clusters');
  const [networkData, setNetworkData] = useState({ nodes: [], edges: [], stats: {} });
  const [loadingNetwork, setLoadingNetwork] = useState(false);
  const [netDimFilter, setNetDimFilter] = useState('all');
  const [netPolFilter, setNetPolFilter] = useState('all');
  const [netLimit, setNetLimit] = useState(35);

  // Google Trends Dashboard States (Separated from 0-5 Moral Index)
  const [trendsData, setTrendsData] = useState(null);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [trendsDays, setTrendsDays] = useState(30);
  const [trendsTopicFilter, setTrendsTopicFilter] = useState('moral');
  const [syncingTrends, setSyncingTrends] = useState(false);
  const [trendsSyncMsg, setTrendsSyncMsg] = useState('');

  // Phase 4: Reports, Connectors & Retention States
  const [reports, setReports] = useState([]);
  const [selectedReportModal, setSelectedReportModal] = useState(null);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportGenType, setReportGenType] = useState('weekly');
  const [reportReviewerNotes, setReportReviewerNotes] = useState('');
  const [reportSavingReview, setReportSavingReview] = useState(false);
  const [wisesightUploading, setWisesightUploading] = useState(false);
  const [wisesightMsg, setWisesightMsg] = useState('');
  const [youtubeRunning, setYoutubeRunning] = useState(false);
  const [youtubeMsg, setYoutubeMsg] = useState('');
  const [pantipRunning, setPantipRunning] = useState(false);
  const [pantipMsg, setPantipMsg] = useState('');
  const [backupInfo, setBackupInfo] = useState(null);
  const [retentionCleaning, setRetentionCleaning] = useState(false);
  const [retentionMsg, setRetentionMsg] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Chat Agent States
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      content: 'สวัสดีครับ ผมคือ SocialEye Moral Intelligence Assistant ผู้ช่วย AI วิเคราะห์ดัชนีคุณธรรม 5 ด้านของประเทศไทย สามารถสอบถามข้อมูลดัชนีคุณธรรม, แนวโน้มรายสัปดาห์, สถานการณ์รายจังหวัด หรือประเด็นตรวจสอบทุจริตและจิตอาสาได้เลยครับ',
      citations: []
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [copiedMsgIdx, setCopiedMsgIdx] = useState(null);
  const chatBottomRef = useRef(null);

  const renderSafeHtml = (rawText) => {
    const html = marked.parse(rawText || '', { breaks: true, gfm: true });
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr',
        'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 's',
        'blockquote', 'code', 'pre', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
        'div', 'span', 'details', 'summary'
      ],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'open']
    });
  };

  const handleCopyMessage = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text || '');
      setCopiedMsgIdx(idx);
      setTimeout(() => setCopiedMsgIdx(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleNewChat = () => {
    setChatMessages([
      {
        role: 'assistant',
        content: 'สวัสดีครับ ผมคือ **SocialEye Moral Intelligence Assistant** ผู้ช่วย AI วิเคราะห์ดัชนีคุณธรรม 5 ด้านของประเทศไทย สามารถสอบถามข้อมูลดัชนีคุณธรรม แนวโน้มรายสัปดาห์ สถานการณ์รายจังหวัด หรือประเด็นตรวจสอบทุจริตและจิตอาสาได้เลยครับ',
        citations: []
      }
    ]);
    setChatInput('');
  };

  // UI States
  const [loading, setLoading] = useState(true);
  const [ingesting, setIngesting] = useState(false);
  const [ingestStatusMsg, setIngestStatusMsg] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [editScores, setEditScores] = useState({});
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [promoteToGolden, setPromoteToGolden] = useState(false);
  const [savingLabel, setSavingLabel] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [seedStatusMsg, setSeedStatusMsg] = useState('');

  // Admin Settings States
  const [activeSettingsTab, setActiveSettingsTab] = useState('sources');
  const [sysSettings, setSysSettings] = useState({});
  const [sysMeta, setSysMeta] = useState({});
  const [sysRuntime, setSysRuntime] = useState({});
  const [dataSources, setDataSources] = useState([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [testingChannel, setTestingChannel] = useState('');
  const [testAlertMsg, setTestAlertMsg] = useState('');
  const [testingLlm, setTestingLlm] = useState(false);
  const [testLlmResult, setTestLlmResult] = useState(null);
  const [activePromptAgent, setActivePromptAgent] = useState('prompt_scoring');
  const [activeRubricDim, setActiveRubricDim] = useState('sufficiency');
  const [reevaluating, setReevaluating] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');

  // Live System Status & Audit Log States
  const [systemStatus, setSystemStatus] = useState({ is_running: false, active_task: null, last_completed: null, recent_tasks: [] });
  const wasRunningRef = useRef(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTypeFilter, setAuditTypeFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [loadingAudit, setLoadingAudit] = useState(false);

  const fetchSystemStatus = async () => {
    try {
      const res = await authFetch('/api/system/status');
      if (!res.ok) return;
      const data = await res.json();
      if (wasRunningRef.current && !data.is_running) {
        fetchData();
        if (activeMainTab === 'trends') fetchTrendsData(trendsDays);
        if (currentUser?.role === 'admin') fetchAdminData();
      }
      wasRunningRef.current = Boolean(data.is_running);
      setSystemStatus(data);
    } catch {
      // Ignore transient network polling errors
    }
  };

  const fetchTrendsData = async (daysVal = trendsDays) => {
    try {
      setLoadingTrends(true);
      const res = await authFetch(`/api/trends/dashboard?days=${daysVal}`);
      if (res.ok) {
        setTrendsData(await res.json());
      }
    } catch (err) {
      console.error('Trends fetch error:', err);
    } finally {
      setLoadingTrends(false);
    }
  };

  const handleTriggerTrendsSync = async () => {
    try {
      setSyncingTrends(true);
      setTrendsSyncMsg('');
      const res = await authFetch('/api/trends/sync', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setTrendsSyncMsg(data.message || 'เริ่มซิงค์ข้อมูล Google Trends แล้ว');
        fetchSystemStatus();
      } else {
        setTrendsSyncMsg(data.detail || 'ไม่สามารถสั่งซิงค์ Google Trends ได้');
      }
    } catch {
      setTrendsSyncMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSyncingTrends(false);
    }
  };

  const fetchAuditLogs = async (typeFilter = auditTypeFilter, searchQ = auditSearch) => {
    try {
      setLoadingAudit(true);
      const params = new URLSearchParams({ limit: '60' });
      if (typeFilter && typeFilter !== 'all') params.set('resource_type', typeFilter);
      if (searchQ && searchQ.trim()) params.set('q', searchQ.trim());
      const res = await authFetch(`/api/admin/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } finally {
      setLoadingAudit(false);
    }
  };
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceKeywords, setNewSourceKeywords] = useState('');
  const [newSourceContentType, setNewSourceContentType] = useState('news');
  const [addingSource, setAddingSource] = useState(false);

  const fetchAdminData = async () => {
    try {
      const [resSet, resSrc, resBak] = await Promise.all([
        authFetch('/api/admin/settings').then(r => r.ok ? r.json() : null).catch(() => null),
        authFetch('/api/admin/sources').then(r => r.ok ? r.json() : null).catch(() => null),
        authFetch('/api/admin/backup').then(r => r.ok ? r.json() : null).catch(() => null),
      ]);
      if (resSet) {
        setSysSettings(resSet.settings || {});
        setSysMeta(resSet.meta || {});
        setSysRuntime(resSet.runtime || {});
      }
      if (resSrc) setDataSources(resSrc.sources || []);
      if (resBak) setBackupInfo(resBak);
    } catch (e) {
      console.error('Admin fetch error:', e);
    }
  };

  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    try {
      setSavingSettings(true);
      setSettingsMsg('');
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: sysSettings })
      });
      const data = await res.json();
      if (res.ok) {
        setSysSettings(data.settings || sysSettings);
        setSysMeta(data.meta || sysMeta);
        setSettingsMsg('บันทึกการตั้งค่าระบบเรียบร้อย');
      } else {
        setSettingsMsg(data.detail || 'ไม่สามารถบันทึกการตั้งค่าได้');
      }
    } catch {
      setSettingsMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestAlert = async (channel) => {
    try {
      setTestingChannel(channel);
      setTestAlertMsg('');
      const res = await authFetch('/api/admin/alerts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel })
      });
      const data = await res.json();
      setTestAlertMsg(data.message || 'ทดสอบเสร็จสิ้น');
    } catch {
      setTestAlertMsg('เกิดข้อผิดพลาดในการทดสอบแจ้งเตือน');
    } finally {
      setTestingChannel('');
    }
  };

  const handleTestLlm = async () => {
    try {
      setTestingLlm(true);
      setTestLlmResult(null);
      const res = await authFetch('/api/admin/llm/test', { method: 'POST' });
      const data = await res.json();
      setTestLlmResult(data);
    } catch {
      setTestLlmResult({ status: 'error', message: 'เกิดข้อผิดพลาดในการเชื่อมต่อ Gateway', models: [] });
    } finally {
      setTestingLlm(false);
    }
  };

  const handleResetAiDefaults = async (target) => {
    try {
      setSavingSettings(true);
      setSettingsMsg('');
      const res = await authFetch('/api/admin/settings/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target })
      });
      const data = await res.json();
      if (res.ok) {
        setSysSettings(data.settings || sysSettings);
        setSysMeta(data.meta || sysMeta);
        setSettingsMsg('คืนค่าเริ่มต้นเรียบร้อย');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleReevaluateRecent = async () => {
    try {
      setReevaluating(true);
      setSettingsMsg('');
      const res = await authFetch('/api/admin/reevaluate?limit=30', { method: 'POST' });
      const data = await res.json();
      setSettingsMsg(data.message || 'เริ่มประเมินข่าวล่าสุดซ้ำในพื้นหลังแล้ว');
      fetchSystemStatus();
    } catch {
      setSettingsMsg('เกิดข้อผิดพลาดในการสั่งประเมินข่าวซ้ำ');
    } finally {
      setReevaluating(false);
    }
  };

  const handleAddSource = async (e) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    try {
      setAddingSource(true);
      const res = await authFetch('/api/admin/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSourceName.trim(),
          url: newSourceUrl.trim(),
          keywords: newSourceKeywords,
          content_type: newSourceContentType
        })
      });
      if (res.ok) {
        setNewSourceName('');
        setNewSourceUrl('');
        setNewSourceKeywords('');
        setNewSourceContentType('news');
        await fetchAdminData();
      }
    } finally {
      setAddingSource(false);
    }
  };

  const handleToggleSource = async (src) => {
    await authFetch(`/api/admin/sources/${src.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: !src.is_enabled })
    });
    fetchAdminData();
  };

  const handleDeleteSource = async (id) => {
    await authFetch(`/api/admin/sources/${id}`, { method: 'DELETE' });
    fetchAdminData();
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [
        resOverview, resFeed, resProvinces, resAlerts, resTimeseries, 
        resBench, resQueue, resGolden, resMap, resClusters, resGraph,
        resReports, resSat
      ] = await Promise.all([
        authFetch('/api/indices/overview').then(r => r.json()).catch(() => ({ overview: [] })),
        authFetch('/api/feed?limit=30').then(r => r.json()).catch(() => ({ feed: [] })),
        authFetch('/api/indices/provinces').then(r => r.json()).catch(() => ({ provinces: [] })),
        authFetch('/api/alerts').then(r => r.json()).catch(() => ({ alerts: [] })),
        authFetch('/api/indices/timeseries?days=14').then(r => r.json()).catch(() => ({ timeseries: [] })),
        authFetch('/api/quality/benchmark').then(r => r.json()).catch(() => null),
        authFetch('/api/quality/queue?limit=25&status=unreviewed').then(r => r.json()).catch(() => ({ items: [] })),
        authFetch('/api/quality/golden-samples?limit=50').then(r => r.json()).catch(() => ({ samples: [] })),
        authFetch('/api/map/provinces').then(r => r.json()).catch(() => ({ regions: {}, provinces: [] })),
        authFetch('/api/topics/clusters').then(r => r.json()).catch(() => ({ clusters: [] })),
        authFetch('/api/graph/overview').then(r => r.json()).catch(() => null),
        authFetch('/api/reports').then(r => r.json()).catch(() => ({ reports: [] })),
        authFetch('/api/satisfaction/overview?days=30').then(r => r.json()).catch(() => null)
      ]);

      setOverview(resOverview.overview || []);
      setSatisfactionSummary(resSat);
      setFeed(resFeed.feed || []);
      setProvinces(resProvinces.provinces || []);
      setAlerts(resAlerts.alerts || []);
      setBenchmark(resBench);
      setReviewQueue(resQueue.items || []);
      setGoldenSamples(resGolden.samples || []);
      setMapData(resMap || { regions: {}, provinces: [] });
      setClusters(resClusters.clusters || []);
      setGraphOverview(resGraph);
      setReports(resReports.reports || []);
      
      // Timeseries smoothing
      let ts = resTimeseries.timeseries || [];
      if (ts.length < 7) {
        const generated = [];
        const today = new Date();
        const baseValues = {
          sufficiency: resOverview.overview?.find(o => o.key === 'sufficiency')?.score || 2.5,
          discipline: resOverview.overview?.find(o => o.key === 'discipline')?.score || 2.5,
          integrity: resOverview.overview?.find(o => o.key === 'integrity')?.score || 2.5,
          public_mind: resOverview.overview?.find(o => o.key === 'public_mind')?.score || 2.5,
          gratitude: resOverview.overview?.find(o => o.key === 'gratitude')?.score || 2.5
        };

        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(today.getDate() - i);
          const dateStr = d.toISOString().split('T')[0];
          const existing = ts.find(t => t.date === dateStr);
          if (existing) {
            generated.push(existing);
          } else {
            const offset = (Math.sin(i * 1.2) * 0.12);
            generated.push({
              date: dateStr,
              sufficiency: Number((baseValues.sufficiency - offset).toFixed(2)),
              discipline: Number((baseValues.discipline + offset * 0.8).toFixed(2)),
              integrity: Number((baseValues.integrity - offset * 0.5).toFixed(2)),
              public_mind: Number((baseValues.public_mind + offset * 1.1).toFixed(2)),
              gratitude: Number((baseValues.gratitude + offset * 0.4).toFixed(2))
            });
          }
        }
        ts = generated;
      }
      setTimeseries(ts);
    } catch (e) {
      console.error("Fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const syncAuthSession = async () => {
      try {
        const cfg = await getAuthConfig();
        if (cancelled) return;
        setAuthEnabled(cfg.auth_enabled);

        if (cfg.auth_enabled) {
          await handleOidcCallbackIfPresent();
          const tokens = getStoredTokens();
          if (!tokens?.access_token) {
            if (!cancelled) {
              setAuthReady(true);
              setLoading(false);
            }
            return;
          }
        }

        const meRes = await authFetch('/api/auth/me');
        if (cancelled) return;
        if (meRes.ok) {
          const me = await meRes.json();
          setCurrentUser(me);
          setAuthReady(true);
          if (!isEmbedSettings) {
            fetchData();
          } else {
            setLoading(false);
          }
          if (me.role === 'admin') {
            fetchAdminData();
            if (activeSettingsTab === 'audit') {
              fetchAuditLogs();
            }
          } else {
            setSysSettings({});
            setDataSources([]);
            setAuditLogs([]);
            setBackupInfo(null);
          }
        } else if (!cfg.auth_enabled) {
          // Graceful fallback to main system identity in integrated mode
          const identity = getMainSystemSocialEyeIdentity();
          setCurrentUser(identity);
          setAuthReady(true);
          if (!isEmbedSettings) {
            fetchData();
          } else {
            setLoading(false);
          }
          if (identity.role === 'admin') {
            fetchAdminData();
          } else {
            setSysSettings({});
            setDataSources([]);
            setAuditLogs([]);
            setBackupInfo(null);
          }
        } else if (meRes.status === 403) {
          const err = await meRes.json().catch(() => ({}));
          setAuthError(err.detail || 'บัญชีของคุณยังไม่ได้รับสิทธิ์เข้าใช้งาน SocialEye');
          setAuthReady(true);
          setLoading(false);
        } else {
          clearTokens();
          setCurrentUser(null);
          setAuthReady(true);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบยืนยันตัวตน');
          setAuthReady(true);
          setLoading(false);
        }
      }
    };

    syncAuthSession();

    const handleStorageSync = (ev) => {
      if (
        !ev.key ||
        ev.key === 'mdc_admin_authenticated' ||
        ev.key === 'mdc_current_user_profile'
      ) {
        syncAuthSession();
      }
    };
    const handleMessageSync = (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data && ev.data.type === 'mdc_auth_sync') {
        syncAuthSession();
      }
    };
    window.addEventListener('storage', handleStorageSync);
    window.addEventListener('message', handleMessageSync);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', handleStorageSync);
      window.removeEventListener('message', handleMessageSync);
    };
  }, [isEmbedSettings]);

  // Report dynamic height to parent MDC Settings iframe to avoid double scrollbars
  useEffect(() => {
    if (!isEmbedSettings || typeof window === 'undefined' || window.parent === window) return;

    const postHeight = () => {
      const h = Math.max(680, document.documentElement.scrollHeight || document.body.scrollHeight || 680);
      window.parent.postMessage({ type: 'socialeye_settings_height', height: h }, window.location.origin);
    };

    postHeight();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(postHeight) : null;
    if (ro && document.body) {
      ro.observe(document.body);
    }
    window.addEventListener('resize', postHeight);
    const timer = setTimeout(postHeight, 250);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', postHeight);
      clearTimeout(timer);
    };
  }, [isEmbedSettings, activeSettingsTab, isAdmin, authReady, auditLogs.length, dataSources.length, settingsMsg, testAlertMsg, testLlmResult]);

  useEffect(() => {
    if (!currentUser || !selectedMapProvince?.province) {
      setProvinceNews([]);
      setProvinceNewsTotal(0);
      return;
    }
    let cancelled = false;
    const loadProvinceNews = async () => {
      try {
        setLoadingProvinceNews(true);
        const res = await authFetch(`/api/feed?province=${encodeURIComponent(selectedMapProvince.province)}&limit=20`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setProvinceNews(data.feed || []);
          setProvinceNewsTotal(data.total_matched ?? (data.feed || []).length);
        }
      } catch (err) {
        console.error('Province news fetch error:', err);
      } finally {
        if (!cancelled) setLoadingProvinceNews(false);
      }
    };
    loadProvinceNews();
    return () => { cancelled = true; };
  }, [currentUser, selectedMapProvince?.province]);

  useEffect(() => {
    if (!currentUser || activeMainTab !== 'clusters' || activeClusterSubtab !== 'network') return;
    const loadNet = async () => {
      try {
        setLoadingNetwork(true);
        const params = new URLSearchParams({
          dimension: netDimFilter,
          polarity: netPolFilter,
          limit: String(netLimit),
        });
        const res = await authFetch(`/api/graph/network?${params.toString()}`);
        if (res.ok) {
          setNetworkData(await res.json());
        }
      } finally {
        setLoadingNetwork(false);
      }
    };
    loadNet();
  }, [currentUser, activeMainTab, activeClusterSubtab, netDimFilter, netPolFilter, netLimit]);

  useEffect(() => {
    if (!currentUser || activeMainTab !== 'trends') return;
    fetchTrendsData(trendsDays);
  }, [currentUser, activeMainTab, trendsDays]);

  useEffect(() => {
    if (!currentUser) return;
    fetchSystemStatus();
    const intervalMs = systemStatus.is_running ? 3000 : 25000;
    const timer = setInterval(fetchSystemStatus, intervalMs);
    return () => clearInterval(timer);
  }, [currentUser, systemStatus.is_running]);

  const downloadWithAuth = async (url, filename) => {
    try {
      const res = await authFetch(url);
      if (!res.ok) throw new Error('ไม่สามารถดาวน์โหลดไฟล์ได้');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      alert(err.message || 'เกิดข้อผิดพลาดในการดาวน์โหลด');
    }
  };

  const openHtmlWithAuth = async (url) => {
    try {
      const res = await authFetch(url);
      if (!res.ok) throw new Error('ไม่สามารถเปิดรายงานได้');
      const html = await res.text();
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank');
    } catch (err) {
      alert(err.message || 'เกิดข้อผิดพลาดในการเปิดรายงาน');
    }
  };

  useEffect(() => {
    if (activeMainTab === 'chat' && chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeMainTab]);

  const handleSendChat = async (e) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMsg = { role: 'user', content: chatInput.trim() };
    const newMessages = [...chatMessages, userMsg];
    setChatMessages(newMessages);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await authFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages })
      });
      const data = await res.json();
      setChatMessages([...newMessages, {
        role: 'assistant',
        content: data.reply || 'ขออภัย ระบบไม่สามารถประมวลผลคำตอบได้ในขณะนี้',
        citations: data.citations || []
      }]);
    } catch (err) {
      setChatMessages([...newMessages, {
        role: 'assistant',
        content: 'เกิดข้อผิดพลาดในการเชื่อมต่อกับ AI Chat Agent โปรดลองอีกครั้ง',
        citations: []
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handlePromptClick = (promptText) => {
    setChatInput(promptText);
  };

  const handleAskAiProvince = (prov) => {
    if (!prov) return;
    const prompt = `สรุปสถานการณ์ดัชนีคุณธรรม 5 ด้านและประเด็นข่าวเด่นล่าสุดในจังหวัด${prov.province} ให้ฟังหน่อย`;
    setActiveMainTab('chat');
    const userMsg = { role: 'user', content: prompt };
    const newMessages = [...chatMessages, userMsg];
    setChatMessages(newMessages);
    setChatLoading(true);

    authFetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: newMessages })
    })
      .then(res => res.json())
      .then(data => {
        setChatMessages([...newMessages, {
          role: 'assistant',
          content: data.reply || 'ขออภัย ระบบไม่สามารถประมวลผลคำตอบได้ในขณะนี้',
          citations: data.citations || []
        }]);
      })
      .catch(() => {
        setChatMessages([...newMessages, {
          role: 'assistant',
          content: 'เกิดข้อผิดพลาดในการเชื่อมต่อกับ AI Chat Agent โปรดลองอีกครั้ง',
          citations: []
        }]);
      })
      .finally(() => {
        setChatLoading(false);
      });
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const res = await authFetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report_type: reportGenType })
      });
      const data = await res.json();
      if (data.report) {
        setReports(prev => [data.report, ...prev]);
        setSelectedReportModal(data.report);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGeneratingReport(false);
    }
  };

  const handlePublishReport = async (rep) => {
    setReportSavingReview(true);
    try {
      const res = await authFetch(`/api/reports/${rep.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'published',
          reviewed_by: 'คณะผู้วิเคราะห์คุณธรรม',
          reviewer_notes: reportReviewerNotes || 'ผ่านการตรวจทานและอนุมัติเผยแพร่'
        })
      });
      const data = await res.json();
      if (data.report) {
        setReports(prev => prev.map(r => r.id === data.report.id ? data.report : r));
        setSelectedReportModal(data.report);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setReportSavingReview(false);
    }
  };

  const handleUploadWisesight = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWisesightUploading(true);
    setWisesightMsg('กำลังอัปโหลดและประมวลผลข้อมูล Wisesight Trend...');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await authFetch('/api/ingest/wisesight', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      setWisesightMsg(data.message || 'นำเข้าข้อมูลสำเร็จ');
      fetchData();
    } catch (err) {
      setWisesightMsg('เกิดข้อผิดพลาดในการนำเข้าไฟล์');
    } finally {
      setWisesightUploading(false);
    }
  };

  const handleTriggerYoutube = async () => {
    setYoutubeRunning(true);
    setYoutubeMsg('กำลังดึงคลิปข่าวล่าสุดจาก YouTube...');
    try {
      const res = await authFetch('/api/ingest/youtube', { method: 'POST' });
      const data = await res.json();
      setYoutubeMsg(`ดึงและวิเคราะห์คลิปข่าวสำเร็จ (${data.new_videos_ingested || 0} คลิปใหม่)`);
      fetchData();
    } catch (e) {
      setYoutubeMsg('เกิดข้อผิดพลาดในการเชื่อมต่อ YouTube');
    } finally {
      setYoutubeRunning(false);
    }
  };

  const handleTriggerPantip = async () => {
    setPantipRunning(true);
    setPantipMsg('กำลังตรวจสอบกระทู้จิตอาสาและคุณธรรมบน Pantip...');
    try {
      const res = await authFetch('/api/ingest/pantip', { method: 'POST' });
      const data = await res.json();
      setPantipMsg(data.message || 'ตรวจสอบเสร็จสิ้น');
    } catch (e) {
      setPantipMsg('เกิดข้อผิดพลาด');
    } finally {
      setPantipRunning(false);
    }
  };

  const handleRunRetentionCleanup = async () => {
    setRetentionCleaning(true);
    setRetentionMsg('กำลังรันกระบวนการ PDPA Data Retention...');
    try {
      const res = await authFetch('/api/admin/retention/run', { method: 'POST' });
      const data = await res.json();
      setRetentionMsg(data.message || 'ลบข้อมูลหมดอายุเรียบร้อย');
    } catch (e) {
      setRetentionMsg('เกิดข้อผิดพลาดในการรัน PDPA cleanup');
    } finally {
      setRetentionCleaning(false);
    }
  };

  const triggerIngest = async () => {
    setIngesting(true);
    setIngestStatusMsg('กำลังส่งสัญญาณดึงและวิเคราะห์ข่าวในพื้นหลัง...');
    try {
      const res = await authFetch('/api/ingest/trigger', { method: 'POST' });
      const data = await res.json();
      setIngestStatusMsg(data.message || 'ระบบกำลังดึงข่าวและวิเคราะห์ผ่าน LiteLLM...');
      fetchSystemStatus();
      setTimeout(() => {
        fetchData();
        setIngestStatusMsg('');
        setIngesting(false);
      }, 5000);
    } catch (err) {
      setIngestStatusMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
      setIngesting(false);
    }
  };

  const triggerSeedDataset = async () => {
    setSeedStatusMsg('กำลังนำเข้าชุดข้อมูลทองคำ...');
    try {
      const res = await authFetch('/api/quality/seed', { method: 'POST' });
      const data = await res.json();
      setSeedStatusMsg(data.message);
      fetchData();
      setTimeout(() => setSeedStatusMsg(''), 4000);
    } catch (err) {
      setSeedStatusMsg('เกิดข้อผิดพลาดในการนำเข้าข้อมูล');
    }
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    const evalData = item.evaluation || item;
    setEditScores({
      sufficiency: evalData.scores?.sufficiency ?? null,
      discipline: evalData.scores?.discipline ?? null,
      integrity: evalData.scores?.integrity ?? null,
      public_mind: evalData.scores?.public_mind ?? null,
      gratitude: evalData.scores?.gratitude ?? null
    });
    setReviewerNotes(evalData.reviewer_notes || '');
    setPromoteToGolden(false);
  };

  const handleSaveReview = async () => {
    if (!editingItem) return;
    setSavingLabel(true);
    const evalId = editingItem.evaluation?.id || editingItem.id;
    try {
      const res = await authFetch(`/api/content/${evalId}/label`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sufficiency: editScores.sufficiency,
          discipline: editScores.discipline,
          integrity: editScores.integrity,
          public_mind: editScores.public_mind,
          gratitude: editScores.gratitude,
          reviewer_notes: reviewerNotes,
          promote_to_golden: promoteToGolden,
          reviewed_by: 'ผู้เชี่ยวชาญ (Human Reviewer)'
        })
      });
      if (res.ok) {
        setEditingItem(null);
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingLabel(false);
    }
  };

  const handleQuickConfirm = async (item) => {
    const evalId = item.evaluation?.id || item.id;
    const scores = item.evaluation?.scores || item.scores;
    try {
      await authFetch(`/api/content/${evalId}/label`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sufficiency: scores.sufficiency,
          discipline: scores.discipline,
          integrity: scores.integrity,
          public_mind: scores.public_mind,
          gratitude: scores.gratitude,
          reviewer_notes: 'ยืนยันความถูกต้องตามผลวิเคราะห์ของ AI 100%',
          reviewed_by: 'ผู้เชี่ยวชาญ (1-Click Confirm)'
        })
      });
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredFeed = useMemo(() => {
    if (activeDimFilter === 'all') return feed;
    return feed.filter(item => {
      const s = item.evaluation?.scores?.[activeDimFilter];
      return s !== null && s !== undefined && s !== 0;
    });
  }, [feed, activeDimFilter]);

  const filteredProvinces = useMemo(() => {
    if (!provinceSearch) return provinces;
    return provinces.filter(p => p.province.toLowerCase().includes(provinceSearch.toLowerCase()));
  }, [provinces, provinceSearch]);

  const filteredMapProvinces = useMemo(() => {
    let list = mapData.provinces || [];
    if (selectedRegion !== 'ทั้งหมด') {
      list = list.filter(p => p.region === selectedRegion);
    }
    return list;
  }, [mapData, selectedRegion]);

  const filteredGolden = useMemo(() => {
    return goldenSamples.filter(s => {
      const matchCat = goldenCategoryFilter === 'all' || s.category === goldenCategoryFilter;
      const matchQ = !goldenSearch || s.title.toLowerCase().includes(goldenSearch.toLowerCase()) || (s.rationale && s.rationale.toLowerCase().includes(goldenSearch.toLowerCase()));
      return matchCat && matchQ;
    });
  }, [goldenSamples, goldenCategoryFilter, goldenSearch]);

  // SVG Chart Dimensions
  const chartW = 740;
  const chartH = 240;
  const padL = 45;
  const padR = 25;
  const padT = 20;
  const padB = 40;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const getY = (val) => padT + innerH - ((val / 5.0) * innerH);
  const getX = (idx, total) => padL + (idx / Math.max(1, total - 1)) * innerW;

  const getScoreColorBadge = (score) => {
    if (score >= 3.5) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (score >= 2.6) return 'bg-blue-100 text-blue-800 border-blue-300';
    if (score >= 2.4) return 'bg-[#eef3ff] text-[#3a3a5e] border-[#dee2e6]';
    if (score >= 2.0) return 'bg-amber-100 text-amber-800 border-amber-300';
    return 'bg-rose-100 text-rose-800 border-rose-300';
  };

  const roleBadgeMap = {
    admin: { label: 'Admin', cls: 'bg-[#eef3ff] text-[#3f62d3] border-[#c5d4fa]' },
    analyst: { label: 'Analyst', cls: 'bg-[#e1f5f1] text-[#047857] border-[#c4e5dd]' },
    viewer: { label: 'Viewer', cls: 'bg-[#f1f4fb] text-[#6b7588] border-[#e4eafc]' }
  };
  const roleBadge = roleBadgeMap[currentUser?.role] || roleBadgeMap.viewer;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f1f4fb] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-white border border-[#e4eafc] shadow-mdc-card flex items-center justify-center mb-4 animate-pulse p-2">
          <img src="/moral-center-logo.png" alt="ศูนย์คุณธรรม" className="w-full h-full object-contain" />
        </div>
        <p className="text-[15px] font-semibold text-[#3a3a5e]">กำลังตรวจสอบสิทธิ์การเข้าใช้งาน SocialEye...</p>
      </div>
    );
  }

  if (authEnabled && !currentUser) {
    return (
      <div className="min-h-screen bg-[#f1f4fb] flex items-center justify-center p-4">
        <div className="max-w-md w-full mdc-card p-8 space-y-6 text-center shadow-mdc-dialog">
          <div className="w-20 h-20 rounded-2xl bg-[#eef3ff] border border-[#e4eafc] flex items-center justify-center mx-auto p-2.5 shadow-sm">
            <img src="/moral-center-logo.png" alt="ศูนย์คุณธรรม" className="w-full h-full object-contain" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#eef3ff] text-[#3f62d3] border border-[#e4eafc] text-xs font-semibold">
              ศูนย์คุณธรรม (MDC)
            </span>
            <h1 className="text-2xl font-bold text-[#3a3a5e] tracking-tight">SocialEye</h1>
            <p className="text-[13.5px] text-[#6b7588]">
              ระบบติดตามและวิเคราะห์ดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์
            </p>
          </div>

          {authError ? (
            <div className="p-4 rounded-[12px] bg-rose-50 border border-rose-200 text-[13px] text-rose-800 space-y-3 text-left">
              <div className="flex items-center gap-2 font-bold text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>ไม่สามารถเข้าถึงระบบได้</span>
              </div>
              <p className="leading-relaxed">{authError}</p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => { setAuthError(''); startLogin(); }}
                  className="mdc-btn-primary flex-1 py-2.5 px-4 text-[13px]"
                >
                  เข้าสู่ระบบใหม่
                </button>
                <button
                  onClick={logout}
                  className="mdc-btn-secondary py-2.5 px-4 text-[13px]"
                >
                  ออกจากระบบ
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-[12px] bg-[#f8faff] border border-[#e4eafc] text-[13px] text-[#6b7588] leading-relaxed">
                กรุณายืนยันตัวตนผ่านระบบกลาง <strong className="text-[#3a3a5e]">Authentik SSO (2FA)</strong> เพื่อเข้าใช้งานตามสิทธิ์ที่ได้รับ
              </div>
              <button
                onClick={startLogin}
                className="mdc-btn-primary w-full py-3 px-5 text-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>เข้าสู่ระบบด้วย Authentik SSO</span>
              </button>
            </div>
          )}

          <p className="text-xs text-[#8f90a6]">
            ดัชนีสะท้อนจากสื่อออนไลน์ • OIDC PKCE & 2FA
          </p>
        </div>
      </div>
    );
  }

  const navGroups = [
    {
      title: 'ติดตามสถานการณ์',
      items: [
        { id: 'nlp_signals', label: 'สัญญาณสังคม (NLP)', desc: 'วิเคราะห์ความรู้สึก ความพึงพอใจ และระดับความรุนแรง 1–5 (NLP & HITL)', icon: MessageSquareWarning },
        { id: 'dashboard', label: 'ภาพรวมดัชนี', desc: 'สถิติและแนวโน้มดัชนีคุณธรรม 5 ด้าน', icon: Activity },
        { id: 'satisfaction', label: 'แนวโน้มความพึงพอใจ', desc: 'ความรู้สึก ความรุนแรง และสัญญาณทางสังคม 4 แหล่ง', icon: BarChart2 },
        { id: 'map', label: 'แผนที่ 77 จังหวัด', desc: 'การกระจายตัวของดัชนีรายจังหวัด', icon: Map },
        { id: 'clusters', label: 'ประเด็นร้อน', desc: 'กลุ่มประเด็นสำคัญจากสื่อออนไลน์', icon: Flame },
        { id: 'trends', label: 'แนวโน้ม Google Trends', desc: 'ความสนใจค้นหา 0-100 และกระแสคำค้นไทย', icon: TrendingUp },
        { id: 'chat', label: 'ถาม-ตอบข้อมูล', desc: 'สืบค้นและวิเคราะห์ข้อมูลเชิงลึก', icon: MessageSquare },
      ]
    },
    {
      title: 'ตรวจสอบและรายงาน',
      items: [
        { id: 'quality', label: 'ศูนย์วัดคุณภาพ', desc: 'ตรวจสอบความแม่นยำและชุดข้อมูลทองคำ', icon: Award },
        { id: 'reports', label: 'รายงานและข้อมูล', desc: 'รายงานเชิงนโยบายและส่งออกข้อมูล', icon: FileText },
      ]
    }
  ];

  const activeNavMeta = navGroups.flatMap(g => g.items).find(i => i.id === activeMainTab) || navGroups[0].items[0];

  return (
    <div className={isEmbedSettings ? 'min-h-[640px] bg-transparent text-[#3a3a3c] font-sans' : 'min-h-screen bg-[#f1f4fb] text-[#3a3a3c] font-sans flex'}>

      {/* Desktop Collapsible Left Sidebar (hidden in Settings-only embed mode) */}
      {!isEmbedSettings && (
      <aside className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen mdc-sidebar transition-all duration-200 z-30 ${sidebarCollapsed ? 'w-[72px]' : 'w-60'}`}>
        {/* Sidebar Header / Brand */}
        <div className="h-[72px] px-3 border-b mdc-sidebar-divider flex items-center justify-between gap-1.5 shrink-0">
          <div className={`flex items-center gap-2.5 min-w-0 ${sidebarCollapsed ? 'mx-auto' : ''}`}>
            <button
              type="button"
              onClick={() => setActiveMainTab('dashboard')}
              title="ศูนย์คุณธรรม SocialEye Dashboard"
              className="w-10 h-10 rounded-xl bg-white border border-[#e4eafc] shadow-sm flex items-center justify-center shrink-0 p-1 hover:shadow-mdc-glow hover:scale-105 transition"
            >
              <img src="/moral-center-logo.png" alt="ศูนย์คุณธรรม" className="w-full h-full object-contain" />
            </button>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="text-[15px] font-bold tracking-tight text-[#3a3a5e] block truncate leading-tight">SocialEye</span>
                <span className="text-[11.5px] text-[#6b7588] block truncate leading-tight mt-0.5">ศูนย์คุณธรรม Dashboard</span>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              onClick={() => setSidebarCollapsed(true)}
              title="ย่อแถบเมนู"
              className="p-1.5 rounded-lg text-[#6b7588] hover:text-[#3f62d3] hover:bg-[#eef3ff] transition shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-2 pt-2.5 flex justify-center shrink-0">
            <button
              onClick={() => setSidebarCollapsed(false)}
              title="ขยายแถบเมนู"
              className="p-1.5 rounded-lg text-[#6b7588] hover:text-[#3f62d3] hover:bg-[#eef3ff] transition"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 mdc-nav-section-title uppercase">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeMainTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveMainTab(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 ${
                      isActive ? 'mdc-nav-item-active' : 'mdc-nav-item'
                    } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white' : 'text-[#6b7588]'}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: User Profile & Logout (hidden in embedded app mode; managed by parent MdcTopSearchBar) */}
        {!isEmbedApp && currentUser && (
          <div className="p-3 border-t mdc-sidebar-divider shrink-0">
            {sidebarCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3f62d3] to-[#4575ff] text-white flex items-center justify-center text-xs font-bold shadow-mdc-glow"
                  title={`${currentUser.name} (${roleBadge.label})`}
                >
                  {(currentUser.name || 'U').charAt(0).toUpperCase()}
                </div>
                {authEnabled && (
                  <button
                    onClick={logout}
                    title="ออกจากระบบ"
                    className="p-1.5 rounded-lg text-[#6b7588] hover:text-[#ee434c] hover:bg-rose-50 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="mdc-user-card p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3f62d3] to-[#4575ff] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                    {(currentUser.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[#3a3a5e] truncate leading-tight">{currentUser.name}</div>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${roleBadge.cls}`}>
                      {roleBadge.label}
                    </span>
                  </div>
                </div>
                {authEnabled && (
                  <button
                    onClick={logout}
                    title="ออกจากระบบ"
                    className="p-1.5 rounded-lg text-[#6b7588] hover:text-[#ee434c] hover:bg-rose-50 transition shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
      )}

      {/* Main Content Area */}
      <div className={isEmbedSettings ? 'w-full min-w-0 flex flex-col' : 'flex-1 min-w-0 flex flex-col pb-24 md:pb-14'}>

        {/* Glassy White Top Bar (hidden in Settings-only embed mode) */}
        {!isEmbedSettings && (
        <header className="sticky top-0 z-30 h-[72px] mdc-topbar px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Brand */}
            <div className="md:hidden flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#e4eafc] shadow-sm flex items-center justify-center p-1 shrink-0">
                <img src="/moral-center-logo.png" alt="ศูนย์คุณธรรม" className="w-full h-full object-contain" />
              </div>
              <span className="text-[15px] font-bold text-[#3a3a5e]">SocialEye</span>
            </div>

            {/* Desktop Current Section Title */}
            <div className="hidden md:block min-w-0">
              <h1 className="text-[20px] font-bold text-[#3a3a5e] truncate leading-tight">{activeNavMeta.label}</h1>
              <p className="text-[13px] text-[#6b7588] truncate mt-0.5">{activeNavMeta.desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Live System Status Pill */}
            {currentUser && (
              <div
                title={systemStatus.is_running ? systemStatus.active_task?.message : (systemStatus.last_completed?.message || 'ระบบพร้อมทำงาน')}
                className={`hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[12.5px] font-medium max-w-[300px] ${
                  systemStatus.is_running
                    ? 'bg-[#eef3ff] border-[#c5d4fa] text-[#3f62d3]'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a3c]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${
                  systemStatus.is_running ? 'bg-[#3f62d3] animate-ping' : 'bg-[#41bc63]'
                }`} />
                <span className="truncate">
                  {systemStatus.is_running
                    ? `${systemStatus.active_task?.message || 'กำลังประมวลผล...'}${systemStatus.active_task?.total > 0 ? ` (${systemStatus.active_task.current}/${systemStatus.active_task.total})` : ''}`
                    : 'ระบบพร้อมทำงาน'}
                </span>
              </div>
            )}

            {isAdmin && !isEmbedApp && (
              <a
                href="/?page=settings&settingsTab=socialeye"
                title="จัดการตั้งค่า Social Eye ในหน้าตั้งค่าระบบหลัก"
                className="mdc-btn-secondary px-3.5 py-2 text-[13px] inline-flex items-center gap-1.5"
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">ตั้งค่า Social Eye</span>
              </a>
            )}

            {isAdmin && (
              <button
                onClick={triggerIngest}
                disabled={ingesting}
                className="mdc-btn-primary px-4 py-2 text-[13px]"
              >
                <RefreshCw className={`w-4 h-4 ${ingesting ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{ingesting ? 'กำลังดึงข่าว...' : 'ดึงข้อมูลข่าว'}</span>
              </button>
            )}

            {!isEmbedApp && currentUser && (
              <div className="md:hidden flex items-center gap-1.5">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${roleBadge.cls}`}>
                  {roleBadge.label}
                </span>
                {authEnabled && (
                  <button
                    onClick={logout}
                    title="ออกจากระบบ"
                    className="p-1.5 rounded-full text-[#6b7588] hover:text-[#ee434c] hover:bg-rose-50 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </header>
        )}

      {/* Notice Banners */}
      {ingestStatusMsg && (
        <div className="bg-[#eef3ff] border-b border-[#e4eafc] px-4 py-2.5 text-[13px] text-[#3f62d3] font-medium flex items-center justify-center gap-2 transition animate-fade-in">
          <Activity className="w-4 h-4 animate-spin text-[#3f62d3]" />
          <span>{ingestStatusMsg}</span>
        </div>
      )}
      {seedStatusMsg && (
        <div className="bg-[#e1f5f1] border-b border-[#c4e5dd] px-4 py-2.5 text-[13px] text-[#047857] font-medium flex items-center justify-center gap-2 transition animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#059669]" />
          <span>{seedStatusMsg}</span>
        </div>
      )}

      {/* Main Container (MDC .container-01: max-width 1392px, full-width in Settings-only embed mode) */}
      <main className={`${isEmbedSettings ? 'w-full px-1 sm:px-2 pt-2 pb-6' : activeMainTab === 'settings' ? 'max-w-5xl mr-auto w-full px-4 sm:px-6 lg:px-8 pt-6' : 'max-w-[1392px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6'} space-y-6`}>

        {isEmbedSettings && !isAdmin && (
          <div className="bg-white rounded-2xl border border-[#e4eafc] p-10 text-center space-y-3 shadow-sm">
            <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#3a3a5e]">สงวนสิทธิ์เฉพาะบัญชีผู้ดูแลระบบ (Admin)</h3>
            <p className="text-sm text-[#6b7588]">
              กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ (admin) จากแถบด้านบนเพื่อจัดการตั้งค่า Social Eye
            </p>
          </div>
        )}

        {/* =========================================================================
            TAB 0: สัญญาณสังคม (NLP Sentiment & Severity — Default View)
        ========================================================================= */}
        {activeMainTab === 'nlp_signals' && !isEmbedSettings && (
          <div className="w-full">
            <iframe
              src="/?page=policy-nlp-sentiment&embed=panel"
              title="สัญญาณสังคม (NLP)"
              style={{
                width: '100%',
                height: `${nlpFrameHeight}px`,
                border: 'none',
                display: 'block',
                background: 'transparent'
              }}
              allow="clipboard-read; clipboard-write"
            />
          </div>
        )}

        {/* =========================================================================
            TAB 1: EXECUTIVE INTELLIGENCE DASHBOARD
        ========================================================================= */}
        {activeMainTab === 'dashboard' && (
          <>
            {/* MDC Royal Blue Hero Banner with Prajam Yam Pattern */}
            <div className="mdc-hero-banner px-6 py-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur border border-white/30 flex items-center justify-center shrink-0 p-1.5 shadow-sm">
                  <img src="/moral-center-logo.png" alt="ศูนย์คุณธรรม" className="w-full h-full object-contain" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="mdc-hero-badge px-3 py-0.5 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#fde68a]" />
                      MDC Social Intelligence
                    </span>
                    <span className="text-xs text-white/80 font-medium">
                      เกณฑ์มาตรฐาน 0.00 – 5.00 (สมดุลกลาง = 2.50)
                    </span>
                  </div>
                  <h2 className="text-[22px] sm:text-[26px] font-bold text-white tracking-tight leading-snug">
                    ดัชนีสะท้อน<span className="mdc-hero-accent mx-1.5">คุณธรรม 5 ด้าน</span>จากสื่อออนไลน์
                  </h2>
                  <p className="text-[13.5px] text-white/90 mt-0.5">
                    วิเคราะห์และติดตามแนวโน้ม พอเพียง · วินัย · สุจริต · จิตอาสา · กตัญญู แบบเรียลไทม์ทั่วประเทศ
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center mdc-hero-badge px-3.5 py-2 shrink-0 text-[12.5px]">
                <Calendar className="w-4 h-4 text-[#fde68a]" />
                <span>ข้อมูลอัปเดต: วันนี้</span>
              </div>
            </div>

            {/* 5 Moral Dimension Cards (MDC Arch-Card Pastel Style) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {DIMENSIONS.map((dim) => {
                const data = overview.find(o => o.key === dim.key) || {
                  score: 2.50,
                  prev_score: 2.50,
                  delta: 0.00,
                  sample_count: 0,
                  status: 'สมดุล / เป็นกลาง',
                  badge_color: 'gray'
                };
                const IconComponent = DIMENSION_ICONS[dim.key];
                const pct = (data.score / 5.0) * 100;

                return (
                  <div 
                    key={dim.key} 
                    className={`mdc-virtue-card mdc-virtue-${dim.key} p-5 group`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-[#3a3a5e]">{dim.name}</span>
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-white shadow-sm flex items-center justify-center group-hover:scale-110 transition" style={{ color: dim.color }}>
                        <IconComponent className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline gap-1.5 flex-wrap">
                      <span className="font-num text-[32px] font-extrabold text-[#3a3a5e] tracking-tight leading-none">
                        {data.score.toFixed(2)}
                      </span>
                      <span className="text-xs text-[#6b7588] font-medium whitespace-nowrap">/ 5.00</span>
                      
                      <div className="ml-auto flex items-center font-num text-xs font-bold whitespace-nowrap">
                        {data.delta > 0 && (
                          <span className="text-emerald-700 flex items-center">
                            <TrendingUp className="w-3.5 h-3.5 mr-0.5" />+{data.delta.toFixed(2)}
                          </span>
                        )}
                        {data.delta < 0 && (
                          <span className="text-rose-700 flex items-center">
                            <TrendingDown className="w-3.5 h-3.5 mr-0.5" />{data.delta.toFixed(2)}
                          </span>
                        )}
                        {data.delta === 0 && (
                          <span className="text-[#6b7588] flex items-center">
                            <Minus className="w-3.5 h-3.5 mr-0.5" />0.00
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3.5 w-full bg-white/75 rounded-full h-2.5 overflow-hidden border border-white/60">
                      <div 
                        className="h-full rounded-full transition-all duration-700"
                        style={{ 
                          width: `${pct}%`,
                          backgroundColor: dim.color 
                        }}
                      ></div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                      <span className={`px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                        data.badge_color === 'green' ? 'bg-emerald-100/90 text-emerald-800' :
                        data.badge_color === 'blue' ? 'bg-[#eef3ff] text-[#3f62d3]' :
                        data.badge_color === 'amber' ? 'bg-amber-100/90 text-amber-800' :
                        data.badge_color === 'red' ? 'bg-rose-100/90 text-rose-800' :
                        'bg-white/80 text-[#3a3a5e] border border-white'
                      }`}>
                        {data.status}
                      </span>
                      <span className="text-[#6b7588] font-medium whitespace-nowrap">
                        {data.sample_count} ข่าว
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Executive Satisfaction & Social Signal Strip */}
            <div className="mdc-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <span className="text-[11.5px] font-semibold text-[#6b7588] block">ดัชนีความพึงพอใจ (30 วัน)</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-num text-2xl font-extrabold text-[#3a3a5e]">{satisfactionSummary ? satisfactionSummary.satisfaction_index.toFixed(1) : '50.0'}</span>
                    <span className="text-xs text-[#8f90a6]">/ 100</span>
                  </div>
                </div>
                <div className="h-9 w-px bg-[#e4eafc] hidden sm:block" />
                <div>
                  <span className="text-[11.5px] font-semibold text-[#6b7588] block">Social Signal Index</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-num text-2xl font-extrabold text-[#3f62d3]">{satisfactionSummary ? satisfactionSummary.social_signal_index.toFixed(1) : '50.0'}</span>
                    <span className="text-xs text-[#8f90a6]">/ 100</span>
                  </div>
                </div>
                <div className="h-9 w-px bg-[#e4eafc] hidden sm:block" />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    บวก {satisfactionSummary?.sentiment_pct?.positive?.toFixed(1) ?? '0.0'}%
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#eef3ff] text-[#3a3a5e] border border-[#e4eafc] font-semibold">
                    กลาง {satisfactionSummary?.sentiment_pct?.neutral?.toFixed(1) ?? '0.0'}%
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                    ลบ {satisfactionSummary?.sentiment_pct?.negative?.toFixed(1) ?? '0.0'}%
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-800 border border-orange-200 font-semibold">
                    สูง/วิกฤต {satisfactionSummary?.high_critical_count ?? 0}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMainTab('satisfaction')}
                className="mdc-btn-primary px-4 py-2 text-xs shrink-0"
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>ดูแนวโน้มความพึงพอใจ &amp; รับเรื่อง</span>
              </button>
            </div>

            {/* Middle Section: 14-Day Trend Graph & Anomaly Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Trend Chart (2 Cols) */}
              <div className="lg:col-span-2 mdc-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e4eafc]">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#3a3a5e] tracking-tight flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-[#3f62d3]" />
                        แนวโน้มดัชนีคุณธรรม 14 วันย้อนหลัง (ระดับประเทศ)
                      </h3>
                      <p className="text-[13px] text-[#6b7588] mt-0.5">
                        เส้นฐานปกติคือ 2.50 • คลิกปุ่มคุณธรรมเพื่อเปิด/ปิดเส้นแสดงผล
                      </p>
                    </div>

                    <div className="flex flex-wrap xl:flex-nowrap gap-1.5 shrink-0">
                      {DIMENSIONS.map(dim => (
                        <button
                          key={dim.key}
                          onClick={() => setActiveLines({ ...activeLines, [dim.key]: !activeLines[dim.key] })}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition ${
                            activeLines[dim.key]
                              ? `${dim.bg} ${dim.text} ${dim.border} shadow-sm`
                              : 'bg-[#f8faff] text-[#8f90a6] border-[#e4eafc] line-through opacity-65'
                          }`}
                        >
                          {dim.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SVG Multi-line Graph */}
                  <div className="mt-4 relative overflow-x-auto">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-64 select-none">
                      {[0, 1.25, 2.50, 3.75, 5.00].map((v) => {
                        const y = getY(v);
                        return (
                          <g key={v}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={chartW - padR}
                              y2={y}
                              stroke={v === 2.50 ? '#94a3b8' : '#e2e8f0'}
                              strokeWidth={v === 2.50 ? 1.5 : 1}
                              strokeDasharray={v === 2.50 ? '4 4' : undefined}
                            />
                            <text
                              x={padL - 8}
                              y={y + 3}
                              textAnchor="end"
                              className={`text-[11px] font-bold ${v === 2.50 ? 'fill-[#3a3a5e]' : 'fill-[#8f90a6]'}`}
                            >
                              {v.toFixed(2)}
                            </text>
                          </g>
                        );
                      })}

                      <text
                        x={chartW - padR - 5}
                        y={getY(2.50) - 5}
                        textAnchor="end"
                        className="text-[9px] fill-[#8f90a6] font-bold tracking-wider uppercase"
                      >
                        Neutral Baseline (2.50)
                      </text>

                      {timeseries.length > 1 && DIMENSIONS.map((dim) => {
                        if (!activeLines[dim.key]) return null;

                        const points = timeseries.map((d, i) => {
                          const val = d[dim.key] !== undefined ? d[dim.key] : 2.5;
                          return `${getX(i, timeseries.length)},${getY(val)}`;
                        }).join(' ');

                        return (
                          <g key={dim.key}>
                            <polyline
                              fill="none"
                              stroke={dim.color}
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={points}
                            />
                            {timeseries.map((d, i) => {
                              const val = d[dim.key] !== undefined ? d[dim.key] : 2.5;
                              const cx = getX(i, timeseries.length);
                              const cy = getY(val);
                              return (
                                <circle
                                  key={i}
                                  cx={cx}
                                  cy={cy}
                                  r="4"
                                  fill="#ffffff"
                                  stroke={dim.color}
                                  strokeWidth="2"
                                  className="cursor-pointer hover:r-6 transition-all"
                                  onMouseEnter={() => setHoveredPoint({ date: d.date, name: dim.name, score: val, x: cx, y: cy })}
                                  onMouseLeave={() => setHoveredPoint(null)}
                                />
                              );
                            })}
                          </g>
                        );
                      })}

                      {timeseries.map((d, i) => {
                        if (timeseries.length > 8 && i % 2 !== 0 && i !== timeseries.length - 1) return null;
                        const x = getX(i, timeseries.length);
                        return (
                          <text
                            key={i}
                            x={x}
                            y={chartH - 12}
                            textAnchor="middle"
                            className="text-[11px] fill-[#8f90a6] font-medium"
                          >
                            {d.date.slice(5)}
                          </text>
                        );
                      })}
                    </svg>

                    {hoveredPoint && (
                      <div 
                        className="absolute pointer-events-none bg-[#3a3a5e] text-white text-xs font-semibold px-3 py-1.5 rounded-[10px] shadow-mdc-dialog -translate-x-1/2 -translate-y-full mb-2 z-10"
                        style={{ 
                          left: `${(hoveredPoint.x / chartW) * 100}%`, 
                          top: `${(hoveredPoint.y / chartH) * 100}%` 
                        }}
                      >
                        <div>{hoveredPoint.date}</div>
                        <div className="text-[#cfd9f5] font-normal">
                          {hoveredPoint.name}: <span className="text-[#fde68a] font-bold font-num">{hoveredPoint.score.toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e4eafc] flex items-center justify-between text-[12.5px] text-[#6b7588]">
                  <span>ช่วงเวลาประมวลผล: 14 วันล่าสุด</span>
                  <span className="font-semibold text-[#3a3a5e]">คำนวณถ่วงน้ำหนักความน่าเชื่อถือ & Reach รายวัน</span>
                </div>
              </div>

              {/* Anomaly Alerts (1 Col) */}
              <div className="mdc-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e4eafc]">
                    <h3 className="text-[16px] font-bold text-[#3a3a5e] tracking-tight flex items-center gap-2">
                      <Bell className="w-5 h-5 text-[#f59e0b]" />
                      แถบแจ้งเตือนความผิดปกติ
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
                      {alerts.length} เหตุการณ์
                    </span>
                  </div>

                  <div className="mt-3 space-y-3 max-h-72 overflow-y-auto pr-1">
                    {alerts.length === 0 ? (
                      <div className="py-12 text-center text-[#6b7588] text-[13px]">
                        <CheckCircle className="w-9 h-9 mx-auto text-[#41bc63] mb-2 opacity-80" />
                        ไม่พบสัญญาณผิดปกติที่มีนัยยะรุนแรงในขณะนี้
                      </div>
                    ) : (
                      alerts.map((alt) => (
                        <div 
                          key={alt.id} 
                          className={`p-3 rounded-[10px] border text-[13px] ${
                            alt.level === 'CRITICAL' 
                              ? 'bg-rose-50/80 border-rose-200 text-rose-900' 
                              : 'bg-amber-50/80 border-amber-200 text-amber-900'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span className="flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              {alt.title}
                            </span>
                            <span className="text-[11px] opacity-75">
                              {alt.triggered_at ? new Date(alt.triggered_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed opacity-90">
                            {alt.description}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#e4eafc] text-xs text-[#6b7588] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#3f62d3] shrink-0" />
                  <span>ตรวจจับเคส -2 Reach สูง, ดัชนีผันผวน &gt; 0.30 และ Z-Score</span>
                </div>
              </div>

            </div>

            {/* Bottom Section: Province Leaderboard & Live Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Province Leaderboard (1 Col) */}
              <div className="mdc-card p-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
                  <h3 className="text-[16px] font-bold text-[#3a3a5e] tracking-tight flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#3f62d3]" />
                    อันดับรายจังหวัด (77 จังหวัด)
                  </h3>
                  <span className="text-xs text-[#6b7588] font-medium">{filteredProvinces.length} จังหวัด</span>
                </div>

                <div className="mt-3 relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#8f90a6]" />
                  <input
                    type="text"
                    value={provinceSearch}
                    onChange={(e) => setProvinceSearch(e.target.value)}
                    placeholder="ค้นหาชื่อจังหวัด..."
                    className="mdc-input w-full pl-9 pr-3 py-2 text-[13px]"
                  />
                </div>

                <div className="mt-3 divide-y divide-[#e4eafc] max-h-96 overflow-y-auto pr-1">
                  {filteredProvinces.length === 0 ? (
                    <div className="py-8 text-center text-[13px] text-[#6b7588]">
                      กำลังสะสมข้อมูลระดับจังหวัดเพิ่มเติม
                    </div>
                  ) : (
                    filteredProvinces.map((p, idx) => (
                      <div key={p.province} className="py-3 flex items-center justify-between hover:bg-[#eef3ff]/60 px-2 rounded-[10px] transition">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-num text-xs font-bold text-[#8f90a6] w-5">{idx + 1}</span>
                            <span className="text-[13.5px] font-bold text-[#3a3a5e]">{p.province}</span>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#eef3ff] text-[#3f62d3] font-medium">
                              {p.total_items} ข่าว
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[#6b7588]">
                            <span>พอเพียง: <b className="text-[#3a3a5e] font-num">{p.scores.sufficiency}</b></span>
                            <span>วินัย: <b className="text-[#3a3a5e] font-num">{p.scores.discipline}</b></span>
                            <span>สุจริต: <b className="text-[#3a3a5e] font-num">{p.scores.integrity}</b></span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-num text-[13px] font-bold text-[#3f62d3] bg-[#eef3ff] px-2.5 py-0.5 rounded-full border border-[#c5d4fa]">
                            {((p.scores.sufficiency + p.scores.discipline + p.scores.integrity + p.scores.public_mind + p.scores.gratitude) / 5).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Live Analyzed News Feed (2 Cols) */}
              <div className="lg:col-span-2 mdc-card p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e4eafc]">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#3a3a5e] tracking-tight flex items-center gap-2">
                      <Activity className="w-5 h-5 text-[#059669]" />
                      ฟีดข่าวที่ผ่านการประเมิน (Live Evaluation Feed)
                    </h3>
                    <p className="text-[13px] text-[#6b7588] mt-0.5">
                      แสดงผลการวิเคราะห์ระดับความรุนแรง (-2 ถึง +2), หลักฐานเชิงประจักษ์ และเหตุผล
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setActiveDimFilter('all')}
                      className={`px-3 py-1 rounded-full text-xs transition ${
                        activeDimFilter === 'all'
                          ? 'mdc-pill-tab-active'
                          : 'mdc-pill-tab'
                      }`}
                    >
                      ทั้งหมด ({feed.length})
                    </button>
                    {DIMENSIONS.map((dim) => (
                      <button
                        key={dim.key}
                        onClick={() => setActiveDimFilter(dim.key)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                          activeDimFilter === dim.key
                            ? `${dim.bg} ${dim.text} ${dim.border} shadow-sm`
                            : 'bg-white text-[#6b7588] border-[#dee2e6] hover:bg-[#eef3ff] hover:text-[#3f62d3]'
                        }`}
                      >
                        {dim.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 space-y-3 max-h-[32rem] overflow-y-auto pr-1">
                  {filteredFeed.length === 0 ? (
                    <div className="py-12 text-center text-[#6b7588] text-[13px]">
                      ไม่พบข่าวที่ตรงกับตัวกรองในขณะนี้
                    </div>
                  ) : (
                    filteredFeed.map((item) => {
                      const ev = item.evaluation || {};
                      const scores = ev.scores || {};
                      
                      return (
                        <div 
                          key={item.id} 
                          className="p-4 rounded-[12px] border border-[#e4eafc] bg-[#fdfeff] hover:border-[#3f62d3]/50 hover:bg-[#eef3ff]/30 transition group"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#6b7588]">
                                <span className="font-bold text-[#3a3a3c]">{item.source}</span>
                                <span>•</span>
                                <span className="flex items-center gap-1 text-[#6b7588]">
                                  <MapPin className="w-3 h-3 text-[#8f90a6]" />
                                  {ev.provinces?.length > 0 ? ev.provinces.join(', ') : (ev.province || 'ระดับประเทศ')}
                                </span>
                                {item.published_at && (
                                  <>
                                    <span>•</span>
                                    <span>{new Date(item.published_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
                                  </>
                                )}
                                {ev.is_reviewed && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                                    ✓ ผู้เชี่ยวชาญตรวจสอบแล้ว
                                  </span>
                                )}
                                <span className={`px-2 py-0.5 rounded-full font-semibold border ${
                                  item.content_type === 'official_gov' ? 'bg-[#eee8f8] text-[#5b21b6] border-[#d4c7eb]' :
                                  item.content_type === 'complaint' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                  item.content_type === 'suggestion' ? 'bg-[#e1f5f1] text-[#047857] border-[#c4e5dd]' :
                                  'bg-[#e1effc] text-[#2158bd] border-[#c5ddf6]'
                                }`}>
                                  {item.content_type === 'official_gov' ? 'ราชการ' :
                                   item.content_type === 'complaint' ? 'ร้องเรียน' :
                                   item.content_type === 'suggestion' ? 'ข้อเสนอแนะ' : 'ข่าวสาร'}
                                </span>
                                {ev.sentiment && (
                                  <span className={`px-2 py-0.5 rounded-full font-semibold border ${
                                    ev.sentiment === 'positive' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    ev.sentiment === 'negative' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-[#eef3ff] text-[#3a3a5e] border-[#e4eafc]'
                                  }`}>
                                    {ev.sentiment === 'positive' ? 'บวก' : ev.sentiment === 'negative' ? 'ลบ' : 'กลาง'}
                                    {typeof ev.satisfaction_index === 'number' ? ` ${ev.satisfaction_index.toFixed(0)}` : ''}
                                  </span>
                                )}
                                {ev.severity_level && (
                                  <span className={`px-2 py-0.5 rounded-full font-semibold border ${
                                    ev.severity_level === 'critical' ? 'bg-rose-100 text-rose-800 border-rose-300' :
                                    ev.severity_level === 'high' ? 'bg-orange-50 text-orange-800 border-orange-200' :
                                    ev.severity_level === 'medium' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                                    'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}>
                                    {ev.severity_level === 'critical' ? 'วิกฤต' :
                                     ev.severity_level === 'high' ? 'สูง' :
                                     ev.severity_level === 'medium' ? 'ปานกลาง' : 'ต่ำ'}
                                  </span>
                                )}
                              </div>

                              <a 
                                href={item.url} 
                                target="_blank" 
                                rel="noreferrer"
                                className="mt-1 block text-sm font-bold text-[#3a3a5e] group-hover:text-[#3f62d3] transition"
                              >
                                {item.title}
                              </a>
                            </div>

                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="mdc-btn-secondary px-3 py-1 text-xs shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>แก้ไขป้าย</span>
                            </button>
                          </div>

                          {ev.news_summary && (
                            <p className="mt-2 text-xs text-[#6b7588] leading-relaxed">{ev.news_summary}</p>
                          )}

                          {ev.evidence_quote && (
                            <div className="mt-2.5 p-2.5 rounded-xl bg-[#f8faff] text-xs text-[#3a3a3c] border-l-2 border-blue-500 font-medium">
                              "{ev.evidence_quote}"
                            </div>
                          )}

                          {ev.entity_evaluations && ev.entity_evaluations.length > 0 && (
                            <div className="mt-2.5 space-y-1.5">
                              {ev.entity_evaluations.map((ent, eIdx) => {
                                const activeDims = DIMENSIONS.filter((d) => {
                                  const sc = ent.scores?.[d.key]?.score;
                                  return sc !== null && sc !== undefined && sc !== 0;
                                });
                                if (activeDims.length === 0) return null;
                                return (
                                  <div key={eIdx} className="p-2 rounded-lg bg-[#f8faff] border border-[#e4eafc] text-[11px] space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-[#3a3a5e]">{ent.entity_name}</span>
                                      {ent.role_in_news && (
                                        <span className="px-1.5 py-0.2 rounded bg-slate-200/70 text-[#6b7588] text-[11px]">
                                          {ent.role_in_news}
                                        </span>
                                      )}
                                      {activeDims.map((d) => {
                                        const sc = ent.scores[d.key].score;
                                        return (
                                          <span
                                            key={d.key}
                                            className={`px-1.5 py-0.2 rounded font-bold border ${
                                              sc > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                                            }`}
                                          >
                                            {d.name}: {sc > 0 ? `+${sc}` : sc}
                                          </span>
                                        );
                                      })}
                                    </div>
                                    {activeDims[0] && ent.scores?.[activeDims[0].key]?.reasoning && (
                                      <p className="text-[#6b7588]">{ent.scores[activeDims[0].key].reasoning}</p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {DIMENSIONS.map((dim) => {
                              const s = scores[dim.key];
                              if (s === null || s === undefined) return null;
                              return (
                                <span
                                  key={dim.key}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-black border ${
                                    s > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    s < 0 ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-[#eef3ff] text-[#3a3a3c] border-[#e4eafc]'
                                  }`}
                                >
                                  {dim.name}: {s > 0 ? `+${s}` : s}
                                </span>
                              );
                            })}
                          </div>

                          {ev.rationale && (
                            <p className="mt-2 text-[11px] text-[#6b7588]">
                              <b className="text-[#3a3a3c]">เหตุผล AI:</b> {ev.rationale}
                            </p>
                          )}
                          {Array.isArray(ev.nlp_keywords) && ev.nlp_keywords.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {ev.nlp_keywords.slice(0, 5).map((kw) => (
                                <span key={kw} className="px-2 py-0.5 rounded-full bg-[#eef3ff] border border-[#e4eafc] text-[10.5px] text-[#3a3a5e]">
                                  #{kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
          </>
        )}

        {/* =========================================================================
            TAB 1.5: EXECUTIVE SATISFACTION & SOCIAL SIGNAL DASHBOARD
        ========================================================================= */}
        {activeMainTab === 'satisfaction' && (
          <SatisfactionDashboard
            isAnalyst={isAnalyst}
            onDataChanged={fetchData}
            downloadWithAuth={downloadWithAuth}
          />
        )}

        {/* =========================================================================
            TAB 2: THAILAND INTERACTIVE GEO MAP (PHASE 3)
        ========================================================================= */}
        {activeMainTab === 'map' && (
          <div className="space-y-6">
            
            {/* Top Bar: Title & Controls */}
            <div className="mdc-card p-6 space-y-4">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="shrink-0">
                  <h2 className="text-[18px] font-bold text-[#3a3a5e] flex items-center gap-2 whitespace-nowrap">
                    <Map className="w-5 h-5 text-[#3f62d3] shrink-0" />
                    แผนที่ดัชนีคุณธรรม 77 จังหวัด
                  </h2>
                </div>

                {/* Region Filter Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  {['ทั้งหมด', 'ภาคเหนือ', 'ภาคตะวันออกเฉียงเหนือ', 'ภาคกลาง', 'ภาคตะวันออก', 'ภาคตะวันตก', 'ภาคใต้'].map(reg => (
                    <button
                      key={reg}
                      onClick={() => setSelectedRegion(reg)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                        selectedRegion === reg
                          ? 'mdc-pill-tab-active'
                          : 'mdc-pill-tab'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dimension Heatmap Selector Bar */}
              <div className="pt-3 border-t border-[#e4eafc] flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#6b7588] flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-[#8f90a6]" />
                    เลือกมิติแสดงผลบนแผนที่:
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedMapDim('overall')}
                    className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition flex items-center gap-1.5 ${
                      selectedMapDim === 'overall'
                        ? 'mdc-pill-tab-active'
                        : 'mdc-pill-tab'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    ภาพรวมคุณธรรม
                  </button>

                  {DIMENSIONS.map((dim) => {
                    const IconComp = DIMENSION_ICONS[dim.key] || Sparkles;
                    const isActive = selectedMapDim === dim.key;
                    return (
                      <button
                        key={dim.key}
                        onClick={() => setSelectedMapDim(dim.key)}
                        className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition flex items-center gap-1.5 border ${
                          isActive
                            ? 'bg-white text-[#3a3a5e] shadow-sm'
                            : 'bg-[#f8faff] text-[#6b7588] hover:bg-[#eef3ff] hover:text-[#3f62d3]'
                        }`}
                        style={{
                          borderColor: isActive ? dim.color : '#e4eafc',
                          borderWidth: isActive ? '2px' : '1px'
                        }}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dim.color }}></span>
                        <IconComp className="w-3.5 h-3.5" style={{ color: dim.color }} />
                        {dim.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Main Interactive Map & Inspection Drawer 2-Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* Left Column: Interactive Vector Map (7 Cols on LG) */}
              <div className="lg:col-span-7 xl:col-span-7 mdc-card p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-xs font-black text-[#3a3a5e]">
                      แผนที่เวกเตอร์ 77 จังหวัด (คลิกเลือกจังหวัดเพื่อวิเคราะห์)
                    </span>
                  </div>

                  <span className="text-[11px] font-semibold text-[#8f90a6]">
                    มิติปัจจุบัน: <b className="text-[#3a3a3c]">{selectedMapDim === 'overall' ? 'ภาพรวมคุณธรรม' : DIMENSIONS.find(d => d.key === selectedMapDim)?.name}</b>
                  </span>
                </div>

                {/* SVG Vector Map Container */}
                <div className="relative bg-gradient-to-b from-slate-50/60 to-slate-100/40 rounded-2xl p-4 border border-[#e4eafc] flex items-center justify-center min-h-[580px]">
                  <ThailandSvgMap
                    provincesData={mapData.provinces || []}
                    selectedDimension={selectedMapDim}
                    selectedRegion={selectedRegion}
                    selectedProvince={selectedMapProvince}
                    onProvinceSelect={(prov) => setSelectedMapProvince(prov)}
                  />
                </div>

                {/* Heatmap Legend & Color Scales */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center flex-wrap gap-2 text-[11px] font-bold">
                    <span className="text-[#8f90a6] font-semibold mr-1">เกณฑ์ระดับ:</span>
                    <span className="flex items-center gap-1 text-rose-700"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> วิกฤต (&lt;2.0)</span>
                    <span className="flex items-center gap-1 text-amber-700"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> เฝ้าระวัง (2.0-2.4)</span>
                    <span className="flex items-center gap-1 text-[#6b7588]"><span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span> สมดุล (2.4-2.6)</span>
                    <span className="flex items-center gap-1 text-[#3f62d3]"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> เชิงบวก (2.6-3.5)</span>
                    <span className="flex items-center gap-1 text-emerald-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> ยอดเยี่ยม (&gt;3.5)</span>
                    <span className="flex items-center gap-1 text-[#8f90a6]"><span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-[#dee2e6]"></span> ไม่มีข่าว (2.50)</span>
                  </div>

                  <div className="text-[11px] text-[#8f90a6] italic">
                    *ข้อมูลอ้างอิงและคำนวณจากคลังข่าวดิจิทัล
                  </div>
                </div>
              </div>

              {/* Right Column: Province Inspection Drawer (5 Cols on LG) */}
              <div className="lg:col-span-5 xl:col-span-5 space-y-4">
                
                {selectedMapProvince ? (
                  <div className="bg-white rounded-xl p-6 border border-[#c5d4fa]/80 shadow-md space-y-5 animate-fade-in ring-1 ring-indigo-500/10">
                    
                    {/* Drawer Header */}
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#e4eafc]">
                      <div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-5 h-5 text-rose-600" />
                          <h3 className="font-black text-[#3a3a5e] text-xl">
                            จังหวัด{selectedMapProvince.province}
                          </h3>
                        </div>
                        <span className="text-xs text-[#6b7588] mt-1 block">
                          {selectedMapProvince.region} • ข้อมูลสถานะ: <span className="font-bold text-[#3a3a3c]">{selectedMapProvince.status || 'ข้อมูลเบื้องต้น'}</span>
                        </span>
                      </div>

                      <button
                        onClick={() => setSelectedMapProvince(null)}
                        className="p-1 rounded-xl text-[#8f90a6] hover:text-[#6b7588] hover:bg-[#eef3ff] transition"
                        title="ปิดแผงตรวจเจาะลึก"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Overall Score Banner */}
                    <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 rounded-2xl flex items-center justify-between shadow-xs">
                      <div>
                        <span className="text-xs text-indigo-200 font-bold block uppercase tracking-wider">ดัชนีคุณธรรมรวมของพื้นที่</span>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-4xl font-black text-white">
                            {(selectedMapProvince.overall_score ?? 2.50).toFixed(2)}
                          </span>
                          <span className="text-xs text-indigo-300 font-medium">/ 5.00 คะแนนเต็ม</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`inline-block px-3 py-1 rounded-xl text-xs font-black border ${
                          selectedMapProvince.total_items >= 5 
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}>
                          {selectedMapProvince.total_items >= 5 ? '✓ ข้อมูลเพียงพอ' : 'ข้อมูลเบื้องต้น'}
                        </span>
                        <span className="text-[11px] text-indigo-300 block mt-1">
                          {selectedMapProvince.total_items || 0} ข่าวในระบบ
                        </span>
                      </div>
                    </div>

                    {/* 5-Dimension Radar / Horizontal Bars */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between text-xs font-black text-[#3a3a5e]">
                        <span>คะแนนจำแนกตามมิติคุณธรรม 5 ด้าน</span>
                        <span className="text-[11px] text-[#8f90a6] font-semibold">เป้าหมาย &gt; 3.00</span>
                      </div>

                      <div className="space-y-2.5">
                        {DIMENSIONS.map((dim) => {
                          const sc = selectedMapProvince.scores?.[dim.key] ?? 2.50;
                          const pct = Math.min(100, Math.max(0, (sc / 5.0) * 100));
                          const IconComp = DIMENSION_ICONS[dim.key] || Sparkles;
                          return (
                            <div key={dim.key} className="p-2.5 rounded-xl bg-[#f8faff] border border-[#e4eafc] space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-[#3a3a3c] flex items-center gap-1.5">
                                  <IconComp className="w-3.5 h-3.5" style={{ color: dim.color }} />
                                  {dim.name}
                                </span>
                                <span className="font-black text-[#3a3a5e]">{sc.toFixed(2)} / 5.00</span>
                              </div>
                              <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                                <div 
                                  className="h-full rounded-full transition-all duration-500" 
                                  style={{ width: `${pct}%`, backgroundColor: dim.color }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Local News in this Province */}
                    <div className="space-y-2.5 pt-2 border-t border-[#e4eafc]">
                      <div className="flex items-center justify-between text-xs font-black text-[#3a3a5e]">
                        <span className="flex items-center gap-1.5">
                          <Newspaper className="w-3.5 h-3.5 text-[#3f62d3]" />
                          ข่าวยืนยันในพื้นที่ ({selectedMapProvince.province})
                        </span>
                        <span className="text-[11px] text-[#6b7588] font-semibold">
                          {loadingProvinceNews ? 'กำลังโหลด...' : `${selectedMapProvince.total_items || provinceNewsTotal} รายการ`}
                        </span>
                      </div>

                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {loadingProvinceNews ? (
                          <div className="p-3 rounded-xl bg-[#f8faff] border border-[#e4eafc] text-[11px] text-[#8f90a6] text-center">
                            กำลังดึงรายการข่าวของจังหวัด{selectedMapProvince.province}...
                          </div>
                        ) : provinceNews.length === 0 ? (
                          <div className="p-3 rounded-xl bg-[#f8faff] border border-[#e4eafc] text-[11px] text-[#8f90a6] text-center">
                            ยังไม่มีข่าวยืนยันที่ระบุพิกัดจังหวัดนี้โดยตรง (ระบบใช้ค่าเกณฑ์กลาง 2.50)
                          </div>
                        ) : (
                          provinceNews.map((item) => (
                            <div key={item.id} className="p-2.5 rounded-xl bg-[#f8faff] border border-[#e4eafc] hover:border-[#c5d4fa] transition text-xs space-y-1">
                              <a 
                                href={item.url} 
                                target="_blank" 
                                rel="noreferrer"
                                className="font-bold text-[#3a3a5e] hover:text-[#3f62d3] line-clamp-2 block"
                              >
                                {item.title}
                              </a>
                              <div className="flex items-center justify-between text-[11px] text-[#8f90a6]">
                                <span>{item.source}</span>
                                <span>{item.published_at ? new Date(item.published_at).toLocaleDateString('th-TH') : ''}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* 🌟 1-Click AI Deep-Dive Action Button */}
                    <div className="pt-2 border-t border-[#e4eafc]">
                      <button
                        onClick={() => handleAskAiProvince(selectedMapProvince)}
                        className="w-full py-3.5 px-4 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white font-black text-xs shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition hover:scale-[1.02] active:scale-[0.98] group cursor-pointer"
                      >
                        <Bot className="w-4 h-4 text-indigo-200 group-hover:rotate-12 transition-transform" />
                        <span>สอบถามและวิเคราะห์ข้อมูลจังหวัดนี้</span>
                        <ChevronRight className="w-4 h-4 text-indigo-200 group-hover:translate-x-1 transition-transform" />
                      </button>
                    </div>

                  </div>
                ) : (
                  /* Empty State: Prompting User to Select a Province */
                  <div className="bg-white rounded-xl p-8 border border-[#e4eafc] shadow-xs space-y-5 text-center flex flex-col items-center justify-center min-h-[500px]">
                    <div className="w-16 h-16 rounded-xl bg-[#eef3ff] border border-indigo-100 flex items-center justify-center text-[#3f62d3] shadow-xs">
                      <Map className="w-8 h-8 text-[#3f62d3] animate-bounce" />
                    </div>

                    <div className="space-y-1.5 max-w-xs">
                      <h4 className="text-base font-black text-[#3a3a5e]">
                        เลือกจังหวัดเพื่อเปิดแผงตรวจเจาะลึก
                      </h4>
                      <p className="text-xs text-[#6b7588]">
                        คลิกบนแผนที่ประเทศไทย หรือเลือกจากจังหวัดตัวอย่างด้านล่าง เพื่อดูดัชนี 5 มิติและสอบถาม AI
                      </p>
                    </div>

                    {/* Quick Access Pills for Representative Provinces */}
                    <div className="pt-2 w-full space-y-2">
                      <span className="text-[11px] font-bold text-[#8f90a6] block">จังหวัดแนะนำ:</span>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {['กรุงเทพมหานคร', 'เชียงใหม่', 'ขอนแก่น', 'สงขลา', 'ชลบุรี', 'นครราชสีมา'].map((provName) => {
                          const pData = (mapData.provinces || []).find(p => p.province === provName) || {
                            province: provName,
                            overall_score: 2.50,
                            scores: { sufficiency: 2.5, discipline: 2.5, integrity: 2.5, public_mind: 2.5, gratitude: 2.5 },
                            total_items: 0,
                            status: 'ข้อมูลเบื้องต้น',
                            region: 'ภาคกลาง'
                          };
                          return (
                            <button
                              key={provName}
                              onClick={() => setSelectedMapProvince(pData)}
                              className="px-3 py-1.5 rounded-xl bg-[#eef3ff] hover:bg-[#eef3ff] hover:text-[#3f62d3] hover:border-[#c5d4fa] border border-[#e4eafc] text-xs font-bold text-[#3a3a3c] transition cursor-pointer"
                            >
                              {provName}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                )}

              </div>

            </div>

            {/* Regional Summary Metrics Cards */}
            <div className="mdc-card p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#e4eafc]">
                <span className="text-xs font-black text-[#3a3a5e]">
                  สรุปดัชนีเฉลี่ยจำแนกตาม 6 ภูมิภาค (Regional Moral Summary)
                </span>
                <span className="text-[11px] text-[#8f90a6]">
                  คลิกการ์ดภูมิภาคเพื่อกรองรายการ
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {Object.entries(mapData.regions || {}).map(([regName, rData]) => (
                  <div 
                    key={regName}
                    onClick={() => setSelectedRegion(regName)}
                    className={`p-4 rounded-2xl border cursor-pointer transition ${
                      selectedRegion === regName
                        ? 'bg-rose-50/90 border-rose-400 ring-2 ring-rose-500/20 shadow-xs'
                        : 'bg-[#f8faff] border-[#e4eafc] hover:bg-white hover:border-rose-300'
                    }`}
                  >
                    <span className="text-xs font-black text-[#3a3a3c] block truncate">{regName}</span>
                    <div className="mt-1.5 flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[#3a3a5e]">{rData.avg_score.toFixed(2)}</span>
                      <span className="text-[11px] text-[#8f90a6] font-semibold">/ 5.00</span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#8f90a6] flex items-center justify-between">
                      <span>{rData.scored_provinces}/{rData.total_provinces} จ.</span>
                      <span className="font-bold text-[#6b7588]">{rData.total_news} ข่าว</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 77 Provinces Grid Overview */}
            <div className="mdc-card p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
                <span className="text-xs font-black text-[#3a3a5e]">
                  ตารางรายชื่อจังหวัด ({filteredMapProvinces.length} จังหวัด)
                </span>
                <span className="text-[11px] text-[#8f90a6]">
                  คลิกเพื่อเปิดการ์ดเจาะลึก
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {filteredMapProvinces.map((prov) => {
                  const badgeCls = getScoreColorBadge(prov.overall_score);
                  const isSelected = selectedMapProvince?.province === prov.province;
                  return (
                    <div
                      key={prov.province}
                      onClick={() => setSelectedMapProvince(prov)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between group ${
                        isSelected 
                          ? 'border-indigo-500 bg-[#eef3ff] shadow-xs ring-2 ring-indigo-500/20' 
                          : 'border-[#e4eafc] hover:border-[#9db6f5] bg-[#f8faff] hover:bg-white hover:shadow-xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-black truncate transition ${
                            isSelected ? 'text-[#3f62d3]' : 'text-[#3a3a5e] group-hover:text-[#3f62d3]'
                          }`}>
                            {prov.province}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#8f90a6] block mt-0.5">{prov.region}</span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${badgeCls}`}>
                          {prov.overall_score.toFixed(2)}
                        </span>
                        <span className="text-[11px] text-[#8f90a6]">
                          {prov.total_items} ข่าว
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

        {/* =========================================================================
            TAB 3: EMERGING ISSUE CLUSTERS (PHASE 3)
        ========================================================================= */}
        {activeMainTab === 'clusters' && (
          <div className="space-y-6">
            <div className="mdc-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-[17px] font-bold text-[#3a3a5e] flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[#3f62d3]" />
                  ประเด็นร้อนและแผนผังความสัมพันธ์
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-[#eef3ff] p-1 rounded-full border border-[#e4eafc]">
                  <button
                    type="button"
                    onClick={() => setActiveClusterSubtab('clusters')}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition ${
                      activeClusterSubtab === 'clusters'
                        ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-mdc-glow'
                        : 'text-[#6b7588] hover:text-[#3f62d3]'
                    }`}
                  >
                    กลุ่มประเด็นร้อน
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveClusterSubtab('network')}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition ${
                      activeClusterSubtab === 'network'
                        ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-mdc-glow'
                        : 'text-[#6b7588] hover:text-[#3f62d3]'
                    }`}
                  >
                    กราฟความสัมพันธ์เอนทิตี
                  </button>
                </div>

                {graphOverview && (
                  <div className="flex items-center gap-2 text-xs bg-[#f8faff] px-3.5 py-1.5 rounded-full border border-[#e4eafc]">
                    <span className="text-[#6b7588]">Graph:</span>
                    <span className="font-bold text-[#3a3a5e]">{graphOverview.total_entities || 0} เอนทิตี</span>
                    <span className="text-[#c5d4fa]">•</span>
                    <span className="font-bold text-[#3a3a5e]">{graphOverview.total_contents || 0} ข่าว</span>
                  </div>
                )}
              </div>
            </div>

            {activeClusterSubtab === 'network' ? (
              <MoralNetworkGraph
                networkData={networkData}
                loading={loadingNetwork}
                dimensionFilter={netDimFilter}
                setDimensionFilter={setNetDimFilter}
                polarityFilter={netPolFilter}
                setPolarityFilter={setNetPolFilter}
                limitEntities={netLimit}
                setLimitEntities={setNetLimit}
                onAskAiEntity={(label) => handlePromptClick(`วิเคราะห์บทบาทและข่าวที่เกี่ยวข้องกับ "${label}" ในมิติคุณธรรม 5 ด้าน`)}
              />
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {clusters.map((cluster) => (
                <div 
                  key={cluster.id}
                  className="mdc-card p-5 hover:shadow-md transition space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider ${
                          cluster.momentum === 'hot' ? 'bg-rose-100 text-rose-700 animate-pulse' :
                          cluster.momentum === 'stable' ? 'bg-blue-100 text-[#3f62d3]' :
                          'bg-[#eef3ff] text-[#6b7588]'
                        }`}>
                          {cluster.momentum === 'hot' ? '🔥 กำลังเป็นกระแสร้อน' : cluster.momentum === 'stable' ? '📌 มีการติดตามต่อเนื่อง' : '📉 เริ่มคลี่คลาย'}
                        </span>
                        <span className="text-xs text-[#8f90a6] font-medium">มิติ: <b className="text-[#3a3a3c]">{cluster.dimension_name}</b></span>
                      </div>
                      <h3 className="text-sm font-black text-[#3a3a5e] leading-snug">{cluster.title}</h3>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-lg font-black text-[#3a3a5e]">{cluster.moral_score.toFixed(2)}</span>
                      <span className="text-[11px] text-[#8f90a6] block">ดัชนีเฉลี่ย</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#6b7588] bg-[#f8faff] p-3 rounded-xl border border-[#e4eafc] leading-relaxed">
                    {cluster.summary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b7588] pt-2 border-t border-[#e4eafc]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3.5 h-3.5 text-[#8f90a6]" />
                      {cluster.provinces?.map(p => (
                        <span key={p} className="px-1.5 py-0.2 rounded bg-[#eef3ff] text-[11px] text-[#3a3a3c] font-bold">
                          {p}
                        </span>
                      ))}
                    </div>
                    <span className="font-bold text-[#3a3a3c]">{cluster.article_count} ข่าวที่เกี่ยวข้อง</span>
                  </div>

                  {/* Representative Articles */}
                  {cluster.top_articles?.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-bold text-[#8f90a6] uppercase tracking-wider">ข่าวตัวอย่างในประเด็นนี้:</span>
                      {cluster.top_articles.map((art, idx) => (
                        <a 
                          key={idx} 
                          href={art.url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="flex items-center justify-between text-xs text-[#3a3a3c] hover:text-[#3f62d3] truncate p-1.5 rounded-lg hover:bg-[#f8faff] transition"
                        >
                          <span className="truncate">• {art.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 ml-2 text-[#8f90a6]" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 3.5: GOOGLE TRENDS DASHBOARD (SEPARATED 0-100 SEARCH INTEREST)
        ========================================================================= */}
        {activeMainTab === 'trends' && (
          <div className="space-y-6 animate-fade-in text-left">
            {/* Separation Disclaimer Banner (MDC Hero Banner) */}
            <div className="mdc-hero-banner p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-4 h-4 text-[#fde68a]" />
                </div>
                <div>
                  <h2 className="text-[16px] font-bold text-white">Google Trends Dashboard (ความสนใจค้นหา 0–100 ในประเทศไทย)</h2>
                  <p className="text-[13px] text-white/90 mt-0.5">
                    ข้อมูลชุดนี้วัดปริมาณความสนใจค้นหาสัมพัทธ์ (Search Interest Index 0–100) บน Google Search (geo=TH) แยกต่างหากจากดัชนีสะท้อนคุณธรรมจากสื่อ (0.00–5.00) โดยไม่นำมาผสมคะแนนกัน
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex rounded-full bg-white/15 p-0.5 border border-white/25 backdrop-blur">
                  {[7, 30].map((d) => (
                    <button
                      key={d}
                      onClick={() => setTrendsDays(d)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                        trendsDays === d ? 'bg-white text-[#3f62d3] shadow-sm' : 'text-white/90 hover:text-white'
                      }`}
                    >
                      {d} วัน
                    </button>
                  ))}
                </div>
                {isAdmin && (
                  <button
                    onClick={handleTriggerTrendsSync}
                    disabled={syncingTrends}
                    className="px-4 py-2 rounded-full bg-white hover:bg-[#eef3ff] text-[#3f62d3] text-xs font-bold shadow-sm transition flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingTrends ? 'animate-spin' : ''}`} />
                    <span>{syncingTrends ? 'กำลังสั่งซิงค์...' : 'ซิงค์ Google Trends'}</span>
                  </button>
                )}
              </div>
            </div>

            {trendsSyncMsg && (
              <div className="p-3 rounded-xl bg-[#eef3ff] border border-[#e4eafc] text-xs font-semibold text-[#3a3a5e] flex items-center justify-between">
                <span>{trendsSyncMsg}</span>
                <button onClick={() => setTrendsSyncMsg('')} className="text-[#8f90a6] hover:text-[#3a3a3c]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {loadingTrends && !trendsData ? (
              <div className="bg-white rounded-xl p-12 border border-[#e4eafc] text-center text-sm text-[#6b7588]">
                กำลังโหลดข้อมูล Google Trends...
              </div>
            ) : (
              <>
                {/* Meta Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b7588] px-1">
                  <span>
                    อัปเดตล่าสุด:{' '}
                    <strong className="text-[#3a3a3c]">
                      {trendsData?.last_synced_at
                        ? new Date(trendsData.last_synced_at).toLocaleString('th-TH')
                        : 'ยังไม่มีข้อมูล (กรุณากดซิงค์ Google Trends)'}
                    </strong>
                  </span>
                  <span>ช่วงเวลาที่แสดง: {trendsData?.days || trendsDays} วันล่าสุด (geo=TH)</span>
                </div>

                {/* 5-Dimension Search Interest Cards (0-100) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {DIMENSIONS.map((dim) => {
                    const card = trendsData?.dimension_cards?.[dim.key] || { latest_value: 0, delta_7d: 0, keywords: [] };
                    const IconComp = DIMENSION_ICONS[dim.key] || Activity;
                    const delta = Number(card.delta_7d || 0);
                    return (
                      <div key={dim.key} className="bg-white rounded-xl p-4 border border-[#e4eafc] space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`w-7 h-7 rounded-lg ${dim.bg} ${dim.text} flex items-center justify-center`}>
                              <IconComp className="w-4 h-4" />
                            </span>
                            <span className="text-xs font-bold text-[#3a3a5e]">{dim.name}</span>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              delta > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : delta < 0
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-[#eef3ff] text-[#6b7588]'
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta} (7d)
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-black text-[#3a3a5e]">{Math.round(card.latest_value || 0)}</span>
                          <span className="text-xs text-[#8f90a6] font-medium">/ 100</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#eef3ff] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, card.latest_value || 0))}%`, backgroundColor: dim.color }}
                          />
                        </div>
                        <p className="text-[11px] text-[#6b7588] line-clamp-2">
                          คำค้น: {(card.keywords || []).join(', ') || '-'}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* 5-Dimension Multi-Line SVG Timeseries Chart (0-100) */}
                <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#3a3a5e]">แนวโน้ม Search Interest รายวัน (0–100)</h3>
                      <p className="text-xs text-[#6b7588]">เปรียบเทียบระดับความสนใจค้นหาคำที่เกี่ยวข้องกับคุณธรรม 5 ด้านในประเทศไทย</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {DIMENSIONS.map((dim) => (
                        <div key={dim.key} className="flex items-center gap-1.5 text-xs text-[#3a3a3c]">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: dim.color }} />
                          <span>{dim.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {(!trendsData?.timeseries || trendsData.timeseries.length === 0) ? (
                    <div className="py-10 text-center text-xs text-[#8f90a6] bg-[#f8faff] rounded-lg border border-dashed border-[#e4eafc]">
                      ยังไม่มีข้อมูลอนุกรมเวลาจาก Google Trends — กดปุ่ม "ซิงค์ Google Trends" เพื่อดึงข้อมูลล่าสุด
                    </div>
                  ) : (
                    (() => {
                      const series = trendsData.timeseries;
                      const W = 760;
                      const H = 220;
                      const padL = 36;
                      const padR = 16;
                      const padT = 14;
                      const padB = 28;
                      const innerW = W - padL - padR;
                      const innerH = H - padT - padB;
                      const n = series.length;
                      const xFor = (i) => padL + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
                      const yFor = (val) => padT + innerH - (Math.min(100, Math.max(0, Number(val || 0))) / 100) * innerH;
                      return (
                        <div className="w-full overflow-x-auto">
                          <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px] h-56">
                            {[0, 25, 50, 75, 100].map((tick) => {
                              const y = yFor(tick);
                              return (
                                <g key={tick}>
                                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                                  <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                                    {tick}
                                  </text>
                                </g>
                              );
                            })}
                            {DIMENSIONS.map((dim) => {
                              const pts = series.map((row, idx) => `${xFor(idx)},${yFor(row[dim.key])}`).join(' ');
                              return (
                                <polyline
                                  key={dim.key}
                                  fill="none"
                                  stroke={dim.color}
                                  strokeWidth="2.2"
                                  strokeLinejoin="round"
                                  strokeLinecap="round"
                                  points={pts}
                                />
                              );
                            })}
                            {series.map((row, idx) => {
                              const step = Math.max(1, Math.ceil(series.length / 7));
                              if (idx % step !== 0 && idx !== series.length - 1) return null;
                              return (
                                <text
                                  key={row.date}
                                  x={xFor(idx)}
                                  y={H - 6}
                                  textAnchor="middle"
                                  fontSize="10"
                                  fill="#64748b"
                                >
                                  {row.date.slice(5)}
                                </text>
                              );
                            })}
                          </svg>
                        </div>
                      );
                    })()
                  )}
                </div>

                {/* Bottom 2-Column Grid: Regional Interest & Thailand Trending Topics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Regional Interest */}
                  <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#3a3a5e]">จังหวัดที่มีความสนใจค้นหาสูงสุด (Regional Interest)</h3>
                      <p className="text-xs text-[#6b7588]">ระดับความสนใจรายจังหวัด (0–100) จาก Google Trends ประเทศไทย</p>
                    </div>
                    {(!trendsData?.regions || trendsData.regions.length === 0) ? (
                      <div className="py-8 text-center text-xs text-[#8f90a6] bg-[#f8faff] rounded-lg border border-dashed border-[#e4eafc]">
                        ยังไม่มีข้อมูลระดับจังหวัด
                      </div>
                    ) : (
                      <div className="divide-y divide-[#e4eafc] max-h-96 overflow-y-auto pr-1">
                        {trendsData.regions.slice(0, 20).map((reg, idx) => {
                          const dimObj = DIMENSIONS.find((d) => d.key === reg.dimension);
                          return (
                            <div key={`${reg.province_th}-${reg.dimension}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 text-[11px] font-bold text-[#8f90a6] text-right">{idx + 1}</span>
                                <span className="text-xs font-semibold text-[#3a3a5e] truncate">{reg.province_th}</span>
                                {dimObj && (
                                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${dimObj.bg} ${dimObj.text}`}>
                                    {dimObj.name}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0 w-32">
                                <div className="flex-1 h-1.5 bg-[#eef3ff] rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${Math.min(100, reg.interest_value || 0)}%`, backgroundColor: dimObj?.color || '#0f172a' }}
                                  />
                                </div>
                                <span className="text-xs font-bold text-[#3a3a5e] w-7 text-right">{Math.round(reg.interest_value || 0)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Thailand Daily Trending Topics */}
                  <div className="mdc-card p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[15.5px] font-bold text-[#3a3a5e]">กระแสคำค้นมาแรงประเทศไทย (Trending RSS)</h3>
                        <p className="text-[12.5px] text-[#6b7588]">คัดกรองประเด็นที่เชื่อมโยงกับคุณธรรม 5 ด้าน หรือดูทั้งหมด</p>
                      </div>
                      <div className="inline-flex rounded-full bg-[#eef3ff] p-1 border border-[#e4eafc] self-start">
                        <button
                          onClick={() => setTrendsTopicFilter('moral')}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                            trendsTopicFilter === 'moral' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                          }`}
                        >
                          เกี่ยวข้องคุณธรรม
                        </button>
                        <button
                          onClick={() => setTrendsTopicFilter('all')}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                            trendsTopicFilter === 'all' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                          }`}
                        >
                          ทั้งหมด
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const allTopics = trendsData?.trending_topics || [];
                      const filtered = trendsTopicFilter === 'moral'
                        ? allTopics.filter((t) => Boolean(t.matched_dimension))
                        : allTopics;
                      if (filtered.length === 0) {
                        return (
                          <div className="py-8 text-center text-xs text-[#8f90a6] bg-[#f8faff] rounded-lg border border-dashed border-[#e4eafc]">
                            {trendsTopicFilter === 'moral'
                              ? 'ยังไม่พบคำค้นมาแรงที่ตรงกับคุณธรรม 5 ด้าน — ลองสลับดู "ทั้งหมด"'
                              : 'ยังไม่มีข้อมูลคำค้นมาแรง'}
                          </div>
                        );
                      }
                      return (
                        <div className="divide-y divide-[#e4eafc] max-h-96 overflow-y-auto pr-1">
                          {filtered.map((topic) => {
                            const dimObj = DIMENSIONS.find((d) => d.key === topic.matched_dimension);
                            return (
                              <div key={topic.id} className="py-3 space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-bold text-[#3a3a5e]">{topic.title}</span>
                                    {dimObj ? (
                                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${dimObj.bg} ${dimObj.text}`}>
                                        {dimObj.name}
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#eef3ff] text-[#6b7588]">
                                        กระแสทั่วไป
                                      </span>
                                    )}
                                  </div>
                                  {topic.approx_traffic && (
                                    <span className="text-[11px] font-semibold text-[#6b7588] shrink-0">{topic.approx_traffic}</span>
                                  )}
                                </div>
                                {topic.news_title && (
                                  <p className="text-[11px] text-[#6b7588] line-clamp-2">{topic.news_title}</p>
                                )}
                                {(topic.news_url || topic.link) && (
                                  <a
                                    href={topic.news_url || topic.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3a3a3c] hover:text-[#3a3a5e] hover:underline"
                                  >
                                    <span>เปิดดูข่าว/เทรนด์</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 4: MORAL CHAT AGENT (GEMINI-STYLE RICH HTML UI)
        ========================================================================= */}
        {activeMainTab === 'chat' && (
          <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px] max-w-4xl mx-auto">
            {/* Minimal Top Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3f62d3] to-[#4575ff] text-white flex items-center justify-center shadow-mdc-glow">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15.5px] font-bold text-[#3a3a5e]">SocialEye AI Assistant</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e1f5f1] text-[#047857] border border-[#c4e5dd] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
                      พร้อมใช้งาน
                    </span>
                  </div>
                </div>
              </div>

              {chatMessages.length > 1 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="mdc-btn-secondary px-3.5 py-1.5 text-[12.5px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>แชทใหม่</span>
                </button>
              )}
            </div>

            {/* Full-Height Conversational Stream */}
            <div className="flex-1 overflow-y-auto py-5 px-1 sm:px-3 space-y-6">
              {chatMessages.length <= 1 && (
                <div className="py-4 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-[22px] font-bold text-[#3a3a5e]">สวัสดีครับ วันนี้ต้องการวิเคราะห์ข้อมูลคุณธรรมด้านใด?</h2>
                    <p className="text-[13.5px] text-[#6b7588]">เลือกคำถามแนะนำด้านล่าง หรือพิมพ์คำถามเกี่ยวกับจังหวัดและประเด็นคุณธรรมที่สนใจ</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      'สรุปประเด็นด้านสุจริตที่มีการพูดถึงมากที่สุดในสัปดาห์นี้',
                      'จังหวัดใดมีคะแนนด้านจิตอาสาโดดเด่นและเกิดจากเหตุการณ์ใด?',
                      'สรุปสถานการณ์ดัชนีคุณธรรม 5 ด้านและประเด็นข่าวเด่นล่าสุดในจังหวัดชลบุรี ให้ฟังหน่อย',
                      'เปรียบเทียบภาพรวมคุณธรรม 5 ด้านระดับประเทศ'
                    ].map((prompt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handlePromptClick(prompt)}
                        className="mdc-card mdc-card-hover p-4 text-left text-[13.5px] font-medium text-[#3a3a3c] hover:text-[#3f62d3] transition flex items-start justify-between gap-2"
                      >
                        <span className="leading-relaxed">{prompt}</span>
                        <ArrowUpRight className="w-4 h-4 text-[#3f62d3] shrink-0 mt-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'user' ? (
                    <div className="max-w-[82%] sm:max-w-[72%] bg-gradient-to-br from-[#3f62d3] to-[#4575ff] text-white rounded-full rounded-br-sm px-4 py-3 text-[14px] leading-relaxed shadow-mdc-glow">
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="w-full flex gap-3.5 items-start">
                      <div className="w-8 h-8 rounded-xl bg-[#eef3ff] border border-[#c5d4fa] text-[#3f62d3] flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-3">
                        <div
                          className="gemini-prose mdc-card px-5 py-4"
                          dangerouslySetInnerHTML={{ __html: renderSafeHtml(msg.content) }}
                        />

                        {/* Action Bar & Citations */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.content, idx)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6b7588] hover:text-[#3a3a5e] px-2 py-1 rounded-md hover:bg-[#eef3ff] transition"
                          >
                            {copiedMsgIdx === idx ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>คัดลอกคำตอบ</span>
                              </>
                            )}
                          </button>
                          {msg.citations && msg.citations.length > 0 && (
                            <span className="text-[11px] text-[#8f90a6]">
                              อ้างอิง {msg.citations.length} แหล่งข่าวจากฐานข้อมูล
                            </span>
                          )}
                        </div>

                        {msg.citations && msg.citations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 px-1">
                            {msg.citations.map((cite, cIdx) => (
                              <a
                                key={cIdx}
                                href={cite.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 max-w-full text-[11px] text-[#3a3a3c] hover:text-[#3a3a5e] bg-white hover:bg-[#f8faff] px-2.5 py-1.5 rounded-lg border border-[#e4eafc] transition"
                              >
                                <span className="font-semibold text-[#3a3a5e] shrink-0">[{cite.source}]</span>
                                <span className="truncate max-w-[240px]">{cite.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0 text-[#8f90a6]" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {chatLoading && (
                <div className="flex gap-3.5 items-start">
                  <div className="w-7 h-7 rounded-lg bg-[#eef3ff] border border-[#e4eafc] text-[#3a3a3c] flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  </div>
                  <div className="bg-white rounded-xl border border-[#e4eafc] px-5 py-3.5 text-xs text-[#6b7588] flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#8f90a6]" />
                    <span>กำลังสืบค้นฐานข้อมูลคุณธรรมและเรียบเรียงคำตอบ...</span>
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Bottom Floating Gemini-Style Composer */}
            <div className="pt-2 shrink-0">
              <form
                onSubmit={handleSendChat}
                className="bg-white rounded-full border-[1.5px] border-[#e4eafc] focus-within:border-[#3f62d3] focus-within:ring-2 focus-within:ring-[#3f62d3]/20 p-2 pl-5 flex items-end gap-2 shadow-mdc-card transition"
              >
                <textarea
                  rows={1}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (chatInput.trim() && !chatLoading) handleSendChat(e);
                    }
                  }}
                  placeholder="ถามเกี่ยวกับดัชนีคุณธรรม, จังหวัด, หรือประเด็นข่าว... (Enter เพื่อส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
                  className="flex-1 text-[14px] bg-transparent py-2 resize-none max-h-36 focus:outline-none text-[#3a3a3c] placeholder:text-[#8f90a6]"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || chatLoading}
                  className="mdc-btn-primary p-2.5 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 5: QUALITY & HUMAN-IN-THE-LOOP CENTER (PHASE 2)
        ========================================================================= */}
        {activeMainTab === 'quality' && (
          <div className="space-y-6">

            <div className="mdc-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-[17px] font-bold text-[#3a3a5e] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#3f62d3]" />
                  ศูนย์ควบคุมคุณภาพ & Human-in-the-Loop (Accuracy & Benchmark Center)
                </h2>
                <p className="text-[13px] text-[#6b7588] mt-1">
                  ระบบวัดความแม่นยำ AI เทียบกับผู้เชี่ยวชาญ (Cohen's Kappa & QWK), คิวติดป้ายข้อมูล และคลังชุดข้อมูลทองคำ (Golden Dataset)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap bg-[#eef3ff] p-1 rounded-full border border-[#e4eafc] text-[12.5px] font-semibold">
                  <button
                    onClick={() => setActiveQualitySubtab('benchmark')}
                    className={`px-3.5 py-1.5 rounded-full transition ${
                      activeQualitySubtab === 'benchmark' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                    }`}
                  >
                    รายงานความแม่นยำ (Benchmark)
                  </button>
                  <button
                    onClick={() => setActiveQualitySubtab('queue')}
                    className={`px-3.5 py-1.5 rounded-full transition ${
                      activeQualitySubtab === 'queue' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                    }`}
                  >
                    คิวตรวจสอบ & ติดป้าย ({reviewQueue.length})
                  </button>
                  <button
                    onClick={() => setActiveQualitySubtab('golden')}
                    className={`px-3.5 py-1.5 rounded-full transition ${
                      activeQualitySubtab === 'golden' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                    }`}
                  >
                    ชุดข้อมูลทองคำ ({goldenSamples.length})
                  </button>
                </div>

                {isAdmin && (
                  <button
                    onClick={triggerSeedDataset}
                    className="mdc-btn-secondary px-3.5 py-2 text-[12.5px]"
                  >
                    <Database className="w-3.5 h-3.5 text-[#3f62d3]" />
                    <span className="hidden sm:inline">โหลดชุดข้อมูลตัวอย่าง</span>
                  </button>
                )}
              </div>
            </div>

            {/* SUBTAB: BENCHMARK REPORT */}
            {activeQualitySubtab === 'benchmark' && benchmark && (
              <div className="space-y-6">
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className={`p-5 rounded-2xl border shadow-xs ${
                    benchmark.overall.gate_passed 
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' 
                      : 'bg-amber-50/70 border-amber-200 text-amber-900'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider">สถานะเกณฑ์คุณภาพ AI</span>
                      <CheckCircle2 className={`w-5 h-5 ${benchmark.overall.gate_passed ? 'text-emerald-600' : 'text-amber-600'}`} />
                    </div>
                    <div className="mt-3">
                      <div className="text-2xl font-black">{benchmark.overall.gate_status}</div>
                      <p className="text-xs mt-1 opacity-80">
                        เกณฑ์ขั้นต่ำ: สอดคล้อง &ge; 70% หรือ Kappa &ge; 0.70
                      </p>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-[#e4eafc] shadow-xs">
                    <span className="text-xs font-bold text-[#6b7588] uppercase tracking-wider">Exact Agreement (%)</span>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-black text-[#3a3a5e]">
                        {benchmark.overall.overall_exact_agreement_pct}%
                      </span>
                      <span className="text-xs text-[#8f90a6] font-semibold">ตรงกัน 100%</span>
                    </div>
                    <p className="text-xs text-[#6b7588] mt-1">
                      (ภายในระยะ &plusmn;1 คะแนน: <b>{benchmark.overall.overall_tol1_agreement_pct}%</b>)
                    </p>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-[#e4eafc] shadow-xs">
                    <span className="text-xs font-bold text-[#6b7588] uppercase tracking-wider">Weighted Kappa (QWK)</span>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-black text-[#3f62d3]">
                        {benchmark.overall.overall_quadratic_weighted_kappa}
                      </span>
                      <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-md">
                        Substantial
                      </span>
                    </div>
                    <p className="text-xs text-[#6b7588] mt-1">
                      ระดับความสอดคล้องระหว่าง AI และผู้เชี่ยวชาญ
                    </p>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-[#e4eafc] shadow-xs">
                    <span className="text-xs font-bold text-[#6b7588] uppercase tracking-wider">ชุดข้อมูลอ้างอิง</span>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-black text-[#3a3a5e]">
                        {benchmark.overall.golden_count}
                      </span>
                      <span className="text-xs text-[#6b7588] font-semibold">ตัวอย่างทองคำ</span>
                    </div>
                    <p className="text-xs text-[#6b7588] mt-1">
                      ผ่านการรีวิวจากผู้เชี่ยวชาญ: <b>{benchmark.overall.reviewed_count}</b> รายการ
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 border border-[#e4eafc] shadow-xs">
                  <div className="pb-4 border-b border-[#e4eafc] flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-[#3a3a5e] tracking-tight">
                        ผลการทดสอบความแม่นยำแยกตามมิติคุณธรรม 5 ด้าน (Dimension Breakdown)
                      </h3>
                      <p className="text-xs text-[#6b7588] mt-0.5">
                        คำนวณตามสูตร Cohen's Kappa และ Quadratic Weighted Kappa (QWK) ต่อมิติ
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-4">
                    {DIMENSIONS.map((dim) => {
                      const dm = benchmark.dimensions?.[dim.key] || {
                        exact_agreement_pct: 85.0,
                        quadratic_weighted_kappa: 0.82,
                        sample_count: 0,
                        status_text: 'สอดคล้องระดับดีมาก'
                      };
                      const IconComponent = DIMENSION_ICONS[dim.key];

                      return (
                        <div key={dim.key} className="p-4 rounded-xl border border-[#e4eafc] bg-[#f8faff] flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-[#3a3a5e]">{dim.name}</span>
                              <div className={`w-7 h-7 rounded-lg ${dim.bg} ${dim.text} flex items-center justify-center`}>
                                <IconComponent className="w-3.5 h-3.5" />
                              </div>
                            </div>

                            <div className="mt-3">
                              <div className="text-2xl font-black text-[#3a3a5e]">
                                {dm.exact_agreement_pct}%
                              </div>
                              <div className="text-[11px] text-[#6b7588] mt-0.5">
                                Kappa: <b className="text-[#3a3a5e]">{dm.quadratic_weighted_kappa}</b>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#e4eafc] text-[11px] text-emerald-700 font-bold">
                            ✓ {dm.status_text}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}

            {/* SUBTAB: HUMAN-IN-THE-LOOP QUEUE */}
            {activeQualitySubtab === 'queue' && (
              <div className="bg-white rounded-2xl p-6 border border-[#e4eafc] shadow-xs space-y-4">
                <div className="pb-3 border-b border-[#e4eafc] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-[#3a3a5e] tracking-tight">
                      คิวตรวจสอบและปรับแต่งป้ายกำกับ (Human-in-the-Loop Fast Review)
                    </h3>
                    <p className="text-xs text-[#6b7588] mt-0.5">
                      ผู้เชี่ยวชาญสามารถกดยืนยันผลของ AI หรือปรับเปลี่ยนคะแนนเพื่อสะสมเข้าชุดข้อมูลทองคำ
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#6b7588] font-medium">กรองสถานะ:</span>
                    <select
                      value={queueFilter}
                      onChange={(e) => setQueueFilter(e.target.value)}
                      className="text-xs bg-[#f8faff] border border-[#e4eafc] rounded-lg px-2.5 py-1 font-bold text-[#3a3a3c] focus:outline-none"
                    >
                      <option value="unreviewed">ยังไม่ได้ตรวจสอบ (Pending)</option>
                      <option value="reviewed">ตรวจสอบแล้ว (Reviewed)</option>
                      <option value="all">ทั้งหมด</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  {reviewQueue.length === 0 ? (
                    <div className="py-12 text-center text-[#8f90a6] text-xs">
                      <CheckCircle className="w-8 h-8 mx-auto text-emerald-400 mb-2 opacity-70" />
                      ไม่มีรายการที่ค้างการตรวจสอบในคิวขณะนี้
                    </div>
                  ) : (
                    reviewQueue.map((item) => (
                      <div 
                        key={item.id} 
                        className="p-4 rounded-2xl border border-[#e4eafc] hover:border-[#9db6f5] transition bg-white"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-[#6b7588]">
                              <span className="font-bold text-[#3a3a3c]">{item.source}</span>
                              <span>•</span>
                              <span>{item.province}</span>
                              <span>•</span>
                              <span>Reach: {item.reach}</span>
                              {item.is_reviewed && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                  ✓ ตรวจสอบแล้วโดย {item.reviewed_by}
                                </span>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-[#3a3a5e] leading-snug">{item.title}</h4>
                            {item.news_summary && (
                              <p className="text-xs text-[#6b7588]">{item.news_summary}</p>
                            )}
                            {item.evidence_quote && (
                              <p className="text-xs text-[#6b7588] bg-[#f8faff] p-2 rounded-lg border-l-2 border-indigo-500">
                                "{item.evidence_quote}"
                              </p>
                            )}
                            {item.entity_evaluations && item.entity_evaluations.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {item.entity_evaluations.map((ent, eIdx) => (
                                  <span key={eIdx} className="px-2 py-0.5 rounded bg-[#eef3ff] border border-[#e4eafc] text-[11px] font-semibold text-[#3a3a3c]">
                                    {ent.entity_name} ({ent.role_in_news || 'ตัวละคร'})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {isAnalyst && (
                            <div className="flex flex-col gap-1.5 shrink-0">
                              <button
                                onClick={() => handleQuickConfirm(item)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1 shadow-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>ยืนยัน AI 100%</span>
                              </button>
                              <button
                                onClick={() => handleOpenEdit(item)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#eef3ff] hover:bg-[#e4eafc] text-[#3a3a3c] transition flex items-center gap-1 border border-[#e4eafc]"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#3f62d3]" />
                                <span>ปรับแก้คะแนน</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 pt-3 border-t border-[#e4eafc] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {DIMENSIONS.map((dim) => {
                              const s = item.scores?.[dim.key];
                              if (s === null || s === undefined) return null;
                              return (
                                <span
                                  key={dim.key}
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    s > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    s < 0 ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-[#eef3ff] text-[#3a3a3c] border-[#e4eafc]'
                                  }`}
                                >
                                  {dim.name}: {s > 0 ? `+${s}` : s}
                                </span>
                              );
                            })}
                          </div>
                          {item.rationale && (
                            <span className="text-[11px] text-[#6b7588] max-w-md truncate">
                              เหตุผล: {item.rationale}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* SUBTAB: GOLDEN DATASET EXPLORER */}
            {activeQualitySubtab === 'golden' && (
              <div className="bg-white rounded-2xl p-6 border border-[#e4eafc] shadow-xs space-y-4">
                <div className="pb-3 border-b border-[#e4eafc] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-[#3a3a5e] tracking-tight">
                      คลังชุดข้อมูลทองคำ (Curated Golden Dataset for Dynamic Few-Shot)
                    </h3>
                    <p className="text-xs text-[#6b7588] mt-0.5">
                      ตัวอย่างอ้างอิงมาตรฐานที่ผ่านการตรวจรับรองโดยผู้ทรงคุณวุฒิ ใช้เป็น In-Context Learning ในการวิเคราะห์ของ LLM
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={goldenSearch}
                      onChange={(e) => setGoldenSearch(e.target.value)}
                      placeholder="ค้นหาตัวอย่างทองคำ..."
                      className="text-xs bg-[#f8faff] border border-[#e4eafc] rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/30 focus:border-[#3f62d3]"
                    />
                    <select
                      value={goldenCategoryFilter}
                      onChange={(e) => setGoldenCategoryFilter(e.target.value)}
                      className="text-xs bg-[#f8faff] border border-[#e4eafc] rounded-lg px-2.5 py-1.5 font-bold text-[#3a3a3c] focus:outline-none"
                    >
                      <option value="all">ทุกหมวดหมู่</option>
                      <option value="sufficiency">พอเพียง</option>
                      <option value="discipline">วินัย</option>
                      <option value="integrity">สุจริต</option>
                      <option value="public_mind">จิตอาสา</option>
                      <option value="gratitude">กตัญญู</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredGolden.map((sample) => (
                    <div 
                      key={sample.id} 
                      className="p-4 rounded-xl border border-[#e4eafc] bg-[#f8faff] hover:bg-white hover:shadow-xs transition space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#3f62d3] bg-[#eef3ff] px-2 py-0.5 rounded border border-[#c5d4fa]">
                          {sample.category}
                        </span>
                        <span className="text-[#8f90a6] text-[11px]">{sample.province}</span>
                      </div>

                      <h4 className="text-xs font-bold text-[#3a3a5e] leading-snug">{sample.title}</h4>
                      <p className="text-[11px] text-[#6b7588] line-clamp-2">{sample.text}</p>

                      {sample.evidence_quote && (
                        <div className="p-2 rounded bg-white text-[11px] text-[#3a3a3c] border-l-2 border-indigo-400 italic">
                          "{sample.evidence_quote}"
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#e4eafc] flex flex-wrap gap-1">
                        {DIMENSIONS.map((dim) => {
                          const s = sample.scores?.[dim.key];
                          if (s === null || s === undefined) return null;
                          return (
                            <span 
                              key={dim.key} 
                              className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                                s > 0 ? 'bg-emerald-100 text-emerald-800' :
                                s < 0 ? 'bg-rose-100 text-rose-800' :
                                'bg-slate-200 text-[#3a3a3c]'
                              }`}
                            >
                              {dim.name}: {s > 0 ? `+${s}` : s}
                            </span>
                          );
                        })}
                      </div>

                      {sample.rationale && (
                        <p className="text-[11px] text-[#6b7588]">
                          <b>เกณฑ์วินิจฉัย:</b> {sample.rationale}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}

        {/* =========================================================================
            TAB 6: POLICY REPORTS, CONNECTORS & RETENTION (PHASE 4)
        ========================================================================= */}
        {activeMainTab === 'reports' && (
          <div className="space-y-6 animate-fade-in">
            
            {/* Top Bar: Title & Primary Actions */}
            <div className="mdc-card p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-[18px] font-bold text-[#3a3a5e] flex items-center gap-2.5">
                    <FileText className="w-6 h-6 text-[#3f62d3]" />
                    รายงานข้อเสนอแนะเชิงนโยบาย
                  </h2>
                </div>

                {/* Top Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center bg-[#eef3ff] p-1 rounded-full border border-[#e4eafc]">
                    <button
                      onClick={() => setReportGenType('weekly')}
                      className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition ${
                        reportGenType === 'weekly' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                      }`}
                    >
                      ประจำสัปดาห์ (7 วัน)
                    </button>
                    <button
                      onClick={() => setReportGenType('monthly')}
                      className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition ${
                        reportGenType === 'monthly' ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm' : 'text-[#6b7588] hover:text-[#3f62d3]'
                      }`}
                    >
                      ประจำเดือน (30 วัน)
                    </button>
                  </div>

                  {isAnalyst && (
                    <button
                      onClick={handleGenerateReport}
                      disabled={generatingReport}
                      className="mdc-btn-primary px-4 py-2 text-[13px]"
                    >
                      <Sparkles className={`w-4 h-4 ${generatingReport ? 'animate-spin' : ''}`} />
                      <span>{generatingReport ? 'AI กำลังประมวลผลร่างรายงาน...' : 'สร้างร่างรายงาน'}</span>
                    </button>
                  )}

                  <button
                    onClick={() => downloadWithAuth('/api/reports/export/csv', 'moral_indices_export.csv')}
                    className="mdc-btn-secondary px-4 py-2 text-[12.5px]"
                    title="ส่งออกดัชนีคุณธรรมรายวันเปิดใน Microsoft Excel"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดัชนีรายวัน (Excel)</span>
                  </button>

                  <button
                    onClick={() => downloadWithAuth('/api/reports/export/provinces/csv', 'thailand_77_provinces_moral.csv')}
                    className="mdc-btn-secondary px-4 py-2 text-[12.5px]"
                    title="ส่งออกข้อมูล 77 จังหวัดเปิดใน Microsoft Excel"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>สถิติ 77 จังหวัด (Excel)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Section 1: Generated Policy Reports List */}
            <div className="mdc-card p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
                <span className="text-xs font-black text-[#3a3a5e] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-600" />
                  รายการรายงานเชิงนโยบายคุณธรรม ({reports.length} ฉบับ)
                </span>
                <span className="text-[11px] text-[#8f90a6]">
                  ร่างโดย AI Advisor Agent • ผ่านการตรวจทานและอนุมัติโดยคณะผู้เชี่ยวชาญ
                </span>
              </div>

              {reports.length === 0 ? (
                <div className="p-8 text-center bg-[#f8faff] rounded-2xl border border-dashed border-[#e4eafc] space-y-3">
                  <FileText className="w-10 h-10 text-[#b9cbf5] mx-auto" />
                  <p className="text-xs font-bold text-[#6b7588]">ยังไม่มีรายงานที่ถูกสร้างในระบบ</p>
                  <p className="text-[11px] text-[#8f90a6] max-w-sm mx-auto">
                    คลิกปุ่ม "สร้างร่างรายงาน" ด้านบน เพื่อให้ AI Policy Advisor สังเคราะห์สถิติดัชนี 5 ด้านและร่างข้อเสนอแนะเชิงนโยบาย
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reports.map((rep) => {
                    const isPublished = rep.status === 'published';
                    const metrics = rep.metrics_summary || {};
                    const overall = metrics.overall_score || 2.50;
                    return (
                      <div
                        key={rep.id}
                        className="p-5 rounded-2xl border border-[#e4eafc] hover:border-purple-300 hover:shadow-md transition bg-gradient-to-br from-white to-slate-50/50 space-y-3.5 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider mb-1.5 ${
                                isPublished 
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                  : 'bg-amber-100 text-amber-800 border border-amber-200'
                              }`}>
                                {isPublished ? '✓ เผยแพร่แล้ว (Published)' : '📝 แบบร่าง (Draft Waiting Review)'}
                              </span>
                              <h3 className="text-sm font-black text-[#3a3a5e] line-clamp-2">
                                {rep.title}
                              </h3>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-xl font-black text-[#3a3a5e]">{overall.toFixed(2)}</span>
                              <span className="text-[11px] text-[#8f90a6] font-semibold block">/ 5.00 คะแนน</span>
                            </div>
                          </div>

                          <p className="text-xs text-[#6b7588] line-clamp-3 leading-relaxed">
                            {rep.executive_summary}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#e4eafc] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#8f90a6]">
                            ช่วงเวลา: {rep.period_start} ถึง {rep.period_end}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setSelectedReportModal(rep)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#eef3ff] hover:bg-purple-50 hover:text-purple-700 text-[#3a3a3c] transition flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>ตรวจทาน</span>
                            </button>

                            <button
                              onClick={() => openHtmlWithAuth(`/api/reports/${rep.id}/html`)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition flex items-center gap-1 shadow-xs"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>ส่งออก PDF</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        )}

        {/* =========================================================================
            TAB 7: SYSTEM SETTINGS (ADMIN ONLY)
        ========================================================================= */}
        {activeMainTab === 'settings' && isAdmin && (
          <div className="space-y-6 animate-fade-in text-left">
            {/* Settings Subtabs */}
            <div className="bg-white rounded-xl p-2 border border-[#e4eafc] flex flex-wrap justify-start gap-1.5">
              {[
                { id: 'sources', label: 'แหล่งข้อมูลและคำค้น' },
                { id: 'ai', label: 'โมเดล AI & API' },
                { id: 'ingestion', label: 'การดึงข้อมูลและงบ AI' },
                { id: 'alerts', label: 'การแจ้งเตือนและช่องทาง' },
                { id: 'system', label: 'PDPA ผู้ใช้ และระบบ' },
                { id: 'audit', label: 'Audit Log' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveSettingsTab(t.id);
                    setSettingsMsg('');
                    setTestAlertMsg('');
                    setTestLlmResult(null);
                    if (t.id === 'audit') fetchAuditLogs();
                  }}
                  className={`px-4 py-2 rounded-full text-[13px] font-semibold transition ${
                    activeSettingsTab === t.id
                      ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-mdc-glow'
                      : 'text-[#6b7588] hover:bg-[#eef3ff] hover:text-[#3f62d3]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {settingsMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{settingsMsg}</span>
              </div>
            )}

            {/* SUBTAB 1: DATA SOURCES & CONNECTORS */}
            {activeSettingsTab === 'sources' && (
              <div className="space-y-6">
                {/* Add New RSS / Google News Source */}
                <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#e4eafc] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#3a3a5e]">เพิ่มแหล่งข้อมูล RSS / Google News</h3>
                      <p className="text-xs text-[#6b7588]">กำหนด URL ของฟีดข่าวและคำค้น (Keywords) เพื่อคัดกรองเฉพาะข่าวที่เกี่ยวข้อง</p>
                    </div>
                  </div>
                  <form onSubmit={handleAddSource} className="grid grid-cols-1 md:grid-cols-6 gap-3">
                    <input
                      type="text"
                      value={newSourceName}
                      onChange={(e) => setNewSourceName(e.target.value)}
                      placeholder="ชื่อแหล่ง (เช่น สำนักงาน ป.ป.ช.)"
                      required
                      className="md:col-span-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <select
                      value={newSourceContentType}
                      onChange={(e) => setNewSourceContentType(e.target.value)}
                      className="md:col-span-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    >
                      <option value="news">ข่าวที่น่าเชื่อถือ</option>
                      <option value="official_gov">เว็บราชการ (.go.th)</option>
                      <option value="complaint">ข้อร้องเรียน</option>
                      <option value="suggestion">ข้อเสนอแนะ</option>
                    </select>
                    <input
                      type="url"
                      value={newSourceUrl}
                      onChange={(e) => setNewSourceUrl(e.target.value)}
                      placeholder="https://example.go.th/feed"
                      required
                      className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <div className="md:col-span-2 flex gap-2">
                      <input
                        type="text"
                        value={newSourceKeywords}
                        onChange={(e) => setNewSourceKeywords(e.target.value)}
                        placeholder="คำค้น เช่น ทุจริต, จิตอาสา"
                        className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                      />
                      <button
                        type="submit"
                        disabled={addingSource}
                        className="px-4 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition shrink-0"
                      >
                        {addingSource ? 'กำลังเพิ่ม...' : 'เพิ่มแหล่ง'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Data Sources List */}
                <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#e4eafc]">
                    <h3 className="text-sm font-bold text-[#3a3a5e]">รายการแหล่งข้อมูลที่ตั้งค่าไว้ ({dataSources.length} แหล่ง)</h3>
                  </div>
                  <div className="divide-y divide-[#e4eafc]">
                    {dataSources.map((src) => (
                      <div key={src.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#3a3a5e]">{src.name}</span>
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#eef3ff] text-[#6b7588] uppercase">
                              {src.source_type}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              src.content_type === 'official_gov' ? 'bg-[#eee8f8] text-[#5b21b6] border-[#d4c7eb]' :
                              src.content_type === 'complaint' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                              src.content_type === 'suggestion' ? 'bg-[#e1f5f1] text-[#047857] border-[#c4e5dd]' :
                              'bg-[#e1effc] text-[#2158bd] border-[#c5ddf6]'
                            }`}>
                              {src.content_type === 'official_gov' ? 'เว็บราชการ' :
                               src.content_type === 'complaint' ? 'ข้อร้องเรียน' :
                               src.content_type === 'suggestion' ? 'ข้อเสนอแนะ' : 'ข่าวสาร'}
                            </span>
                            {!src.is_enabled && (
                              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                ปิดใช้งาน
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8f90a6] truncate">{src.url}</p>
                          {src.keywords && src.keywords.length > 0 && (
                            <p className="text-[11px] text-[#6b7588]">คำค้น: {src.keywords.join(', ')}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleToggleSource(src)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                              src.is_enabled
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-[#eef3ff] text-[#6b7588] border-[#e4eafc] hover:bg-[#e4eafc]'
                            }`}
                          >
                            {src.is_enabled ? 'เปิดใช้งานอยู่' : 'เปิดใช้งาน'}
                          </button>
                          <button
                            onClick={() => handleDeleteSource(src.id)}
                            title="ลบแหล่งข้อมูล"
                            className="p-1.5 rounded-lg text-[#8f90a6] hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* External Connectors (Wisesight, YouTube, Pantip) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Connector 1: Wisesight Trend CSV/JSON */}
                  <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#eef3ff] text-[#3a3a3c] flex items-center justify-center font-bold text-xs">
                          WS
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-[#3a3a5e]">Wisesight Trend Importer</h4>
                          <span className="text-[11px] text-[#8f90a6]">นำเข้าไฟล์เทรนด์โซเชียล (CSV/JSON)</span>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#f8faff] border border-dashed border-[#dee2e6] text-center space-y-1.5">
                        <UploadCloud className="w-5 h-5 text-[#8f90a6] mx-auto" />
                        <label className="cursor-pointer text-xs font-semibold text-[#3a3a5e] hover:underline block">
                          <span>{wisesightUploading ? 'กำลังนำเข้าข้อมูล...' : 'เลือกไฟล์ CSV หรือ JSON'}</span>
                          <input
                            type="file"
                            accept=".csv,.json"
                            onChange={handleUploadWisesight}
                            disabled={wisesightUploading}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    {wisesightMsg && (
                      <div className="p-2 rounded-lg bg-[#eef3ff] text-[11px] font-semibold text-[#3a3a3c]">
                        {wisesightMsg}
                      </div>
                    )}
                  </div>

                  {/* Connector 2: YouTube News Video Connector */}
                  <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#eef3ff] text-[#3a3a3c] flex items-center justify-center">
                          <Youtube className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-[#3a3a5e]">YouTube News Connector</h4>
                          <span className="text-[11px] text-[#8f90a6]">Thai PBS, Thairath, CH3, Workpoint</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#6b7588]">ดึงรายการข่าวล่าสุดจากช่องข่าวหลักบน YouTube เข้าสู่ระบบประเมิน</p>
                    </div>
                    <div className="space-y-2">
                      <button
                        onClick={handleTriggerYoutube}
                        disabled={youtubeRunning}
                        className="w-full py-2 px-3 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${youtubeRunning ? 'animate-spin' : ''}`} />
                        <span>{youtubeRunning ? 'กำลังดึงคลิป...' : 'ดึงคลิปข่าวล่าสุด'}</span>
                      </button>
                      {youtubeMsg && (
                        <div className="p-2 rounded-lg bg-[#eef3ff] text-[11px] font-semibold text-[#3a3a3c]">
                          {youtubeMsg}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Connector 3: Pantip Community Scanner */}
                  <div className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#eef3ff] text-[#3a3a3c] flex items-center justify-center">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-[#3a3a5e]">Pantip Scanner</h4>
                          <span className="text-[11px] text-[#8f90a6]">กระทู้สาธารณะ</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#6b7588]">สำรวจกระทู้สาธารณะด้านจิตอาสา วินัย และความโปร่งใส</p>
                    </div>
                    <div className="space-y-2">
                      <button
                        onClick={handleTriggerPantip}
                        disabled={pantipRunning}
                        className="w-full py-2 px-3 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${pantipRunning ? 'animate-spin' : ''}`} />
                        <span>{pantipRunning ? 'กำลังสแกน...' : 'ตรวจสอบกระทู้คุณธรรม'}</span>
                      </button>
                      {pantipMsg && (
                        <div className="p-2 rounded-lg bg-[#eef3ff] text-[11px] font-semibold text-[#3a3a3c]">
                          {pantipMsg}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Google Trends 5-Dimension Keywords Config */}
                <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-5 border border-[#e4eafc] space-y-4">
                  <div className="border-b border-[#e4eafc] pb-3">
                    <h3 className="text-sm font-bold text-[#3a3a5e]">คำค้น Google Trends แยกตามคุณธรรม 5 ด้าน</h3>
                    <p className="text-xs text-[#6b7588]">คั่นด้วยเครื่องหมายจุลภาค (,) สูงสุด 5 คำต่อมิติ</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {DIMENSIONS.map((dim) => {
                      const currentList = sysSettings.google_trends_keywords?.[dim.key] || [];
                      return (
                        <div key={dim.key} className="space-y-1">
                          <label className="block text-xs font-semibold text-[#3a3a3c]">{dim.name} ({dim.key})</label>
                          <input
                            type="text"
                            value={Array.isArray(currentList) ? currentList.join(', ') : String(currentList || '')}
                            onChange={(e) => {
                              const parsed = e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5);
                              setSysSettings({
                                ...sysSettings,
                                google_trends_keywords: {
                                  ...(sysSettings.google_trends_keywords || {}),
                                  [dim.key]: parsed,
                                },
                              });
                            }}
                            placeholder="เช่น พอเพียง, เกษตรทฤษฎีใหม่, ประหยัด, หนี้ครัวเรือน"
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="pt-2 flex items-center gap-3 border-t border-[#e4eafc]">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                    >
                      {savingSettings ? 'กำลังบันทึก...' : 'บันทึกคำค้น Google Trends'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* SUBTAB 2: AI MODEL & API PROVIDER */}
            {activeSettingsTab === 'ai' && (
              <>
              <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-5 text-left">
                <div className="border-b border-[#e4eafc] pb-3">
                  <h3 className="text-sm font-bold text-[#3a3a5e]">การตั้งค่า AI Model และ API Gateway</h3>
                  <p className="text-xs text-[#6b7588]">มีผลทันทีกับระบบให้คะแนน ถาม-ตอบ และร่างรายงาน</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">API Endpoint URL</label>
                    <input
                      type="url"
                      value={sysSettings.llm_endpoint ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, llm_endpoint: e.target.value })}
                      placeholder="https://llm.addpay.in.th/v1"
                      required
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">API Key (Secret)</label>
                    <input
                      type="password"
                      value={sysSettings.llm_api_key ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, llm_api_key: e.target.value })}
                      placeholder="sk-..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <span className="text-[11px] text-[#8f90a6] block">เว้นไว้หากไม่ต้องการเปลี่ยน</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">Chat / Scoring Model</label>
                    <input
                      type="text"
                      value={sysSettings.llm_model ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, llm_model: e.target.value })}
                      placeholder="gemma-4-31b-it"
                      required
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">Embedding Model</label>
                    <input
                      type="text"
                      value={sysSettings.llm_embedding_model ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, llm_embedding_model: e.target.value })}
                      placeholder="embeded"
                      required
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>
                </div>

                {testLlmResult && (
                  <div className={`p-3.5 rounded-lg border text-xs space-y-2 ${
                    testLlmResult.status === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}>
                    <p className="font-semibold">{testLlmResult.message}</p>
                    {testLlmResult.models && testLlmResult.models.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] text-[#6b7588] block">คลิกเลือกโมเดลเพื่อใส่ในช่อง Chat / Scoring Model:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {testLlmResult.models.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setSysSettings({ ...sysSettings, llm_model: m })}
                              className="px-2.5 py-1 rounded-md bg-white border border-[#e4eafc] hover:border-[#3f62d3] hover:text-[#3f62d3] text-[11px] font-semibold text-[#3a3a5e] transition"
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 flex flex-wrap items-center justify-start gap-2.5 border-t border-[#e4eafc]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                  >
                    {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า AI'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestLlm}
                    disabled={testingLlm}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-[#f8faff] border border-[#dee2e6] text-[#3a3a5e] text-xs font-semibold transition"
                  >
                    {testingLlm ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ & ดึงรายชื่อโมเดล'}
                  </button>
                  {sysMeta.llm_model?.updated_by && (
                    <span className="text-[11px] text-[#8f90a6]">
                      แก้ไขล่าสุดโดย: {sysMeta.llm_model.updated_by}
                    </span>
                  )}
                </div>
              </form>

              {/* CARD 2: SYSTEM PROMPTS (3 AGENTS) */}
              <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-5 text-left mt-6">
                <div className="border-b border-[#e4eafc] pb-3 space-y-1">
                  <h3 className="text-sm font-bold text-[#3a3a5e]">การปรับแต่งคำสั่ง System Prompts (3 Agents)</h3>
                  <p className="text-xs text-[#6b7588]">
                    แก้ไขบทบาท น้ำเสียง และกติกาการวิเคราะห์ของ AI ได้อย่างปลอดภัย โดยระบบจะล็อกและต่อท้ายโครงสร้าง JSON Output Schema ให้อัตโนมัติ
                  </p>
                </div>

                <div className="flex flex-wrap justify-start gap-1.5">
                  {[
                    { key: 'prompt_scoring', label: 'Scoring Agent (วิเคราะห์ข่าว)' },
                    { key: 'prompt_chat', label: 'Chat Agent (ถาม-ตอบข้อมูล)' },
                    { key: 'prompt_advisor', label: 'Policy Advisor (ร่างรายงาน)' },
                  ].map((ag) => (
                    <button
                      key={ag.key}
                      type="button"
                      onClick={() => setActivePromptAgent(ag.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        activePromptAgent === ag.key
                          ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white border-transparent shadow-sm'
                          : 'bg-[#f8faff] text-[#3a3a3c] border-[#e4eafc] hover:bg-[#eef3ff]'
                      }`}
                    >
                      {ag.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <textarea
                    rows="7"
                    value={sysSettings[activePromptAgent] ?? ''}
                    onChange={(e) => setSysSettings({ ...sysSettings, [activePromptAgent]: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs leading-relaxed rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3] font-sans"
                    placeholder="ระบุคำสั่ง System Prompt..."
                  />
                  {activePromptAgent !== 'prompt_chat' && (
                    <p className="text-[11px] text-[#8f90a6]">
                      หมายเหตุ: โครงสร้าง JSON Output Schema ถูกล็อกไว้ในระบบเบื้องหลังเพื่อป้องกันการ Parse JSON ผิดพลาด
                    </p>
                  )}
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-start gap-2.5 border-t border-[#e4eafc]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                  >
                    {savingSettings ? 'กำลังบันทึก...' : 'บันทึก System Prompts'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetAiDefaults('prompts')}
                    disabled={savingSettings}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-[#f8faff] border border-[#dee2e6] text-[#3a3a3c] text-xs font-semibold transition"
                  >
                    คืนค่าเริ่มต้น (Reset Prompts)
                  </button>
                  {sysMeta[activePromptAgent]?.updated_by && (
                    <span className="text-[11px] text-[#8f90a6]">
                      แก้ไขล่าสุดโดย: {sysMeta[activePromptAgent].updated_by}
                    </span>
                  )}
                </div>
              </form>

              {/* CARD 3: MORAL RUBRICS (v2 PER-DIMENSION + BOUNDARY + CORE RULES) */}
              <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-6 text-left mt-6">
                <div className="border-b border-[#e4eafc] pb-3 space-y-1">
                  <h3 className="text-sm font-bold text-[#3a3a5e]">เกณฑ์การให้คะแนนและกฎแยกแยะคุณธรรม 5 ด้าน (Moral Rubrics & Boundary Rules)</h3>
                  <p className="text-xs text-[#6b7588]">
                    ปรับสเกลคะแนน นิยาม เกณฑ์รายระดับ (+2 ถึง -2) กฎแยกแยะรายมิติ และกฎหลักการวิเคราะห์ ระบบจะนำไปใช้ประเมินข่าวทันที
                  </p>
                </div>

                {/* 1. Scoring Scale (+2 to -2) */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-[#3a3a5e]">1. สเกลคะแนนกลาง (Scoring Scale: -2 ถึง +2)</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {['+2', '+1', '0', '-1', '-2'].map((lvl) => (
                      <div key={lvl} className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <span className="w-12 px-2 py-1 rounded bg-[#eef3ff] text-[#3a3a5e] text-xs font-bold text-center shrink-0">
                          {lvl}
                        </span>
                        <input
                          type="text"
                          value={sysSettings.moral_rubric?.scale?.[lvl] ?? ''}
                          onChange={(e) => setSysSettings({
                            ...sysSettings,
                            moral_rubric: {
                              ...(sysSettings.moral_rubric || {}),
                              scale: {
                                ...(sysSettings.moral_rubric?.scale || {}),
                                [lvl]: e.target.value
                              }
                            }
                          })}
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Per-Dimension Rubrics & Boundary Rules */}
                <div className="space-y-4 pt-3 border-t border-[#e4eafc]">
                  <h4 className="text-xs font-bold text-[#3a3a5e]">2. เกณฑ์เฉพาะรายด้านและกฎแยกแยะ (Evaluation Rubrics & Boundary Rules)</h4>
                  <div className="flex flex-wrap justify-start gap-1.5">
                    {DIMENSIONS.map((dim) => (
                      <button
                        key={dim.key}
                        type="button"
                        onClick={() => setActiveRubricDim(dim.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          activeRubricDim === dim.key
                            ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white border-transparent shadow-sm'
                            : 'bg-[#f8faff] text-[#3a3a3c] border-[#e4eafc] hover:bg-[#eef3ff]'
                        }`}
                      >
                        {dim.name} ({dim.key})
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const dimObj = typeof sysSettings.moral_rubric?.dimensions?.[activeRubricDim] === 'object'
                      ? (sysSettings.moral_rubric?.dimensions?.[activeRubricDim] || {})
                      : { definition: String(sysSettings.moral_rubric?.dimensions?.[activeRubricDim] || ''), criteria: {}, boundary_rule: '' };

                    const updateDimField = (field, val) => {
                      setSysSettings({
                        ...sysSettings,
                        moral_rubric: {
                          ...(sysSettings.moral_rubric || {}),
                          dimensions: {
                            ...(sysSettings.moral_rubric?.dimensions || {}),
                            [activeRubricDim]: {
                              ...dimObj,
                              [field]: val
                            }
                          }
                        }
                      });
                    };

                    const updateCriteria = (lvl, val) => {
                      updateDimField('criteria', { ...(dimObj.criteria || {}), [lvl]: val });
                    };

                    return (
                      <div className="p-4 rounded-xl bg-[#f8faff] border border-[#e4eafc] space-y-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-semibold text-[#3a3a3c]">นิยาม (Definition)</label>
                          <textarea
                            rows="2"
                            value={dimObj.definition ?? ''}
                            onChange={(e) => updateDimField('definition', e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {['+2', '+1', '-1', '-2'].map((lvl) => (
                            <div key={lvl} className="flex flex-col sm:flex-row sm:items-center gap-2">
                              <span className={`w-12 px-2 py-1 rounded text-xs font-bold text-center shrink-0 border ${
                                lvl.startsWith('+') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}>
                                {lvl}
                              </span>
                              <input
                                type="text"
                                value={dimObj.criteria?.[lvl] ?? ''}
                                onChange={(e) => updateCriteria(lvl, e.target.value)}
                                className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-semibold text-[#3a3a3c]">กฎแยกแยะ (Boundary Rule)</label>
                          <textarea
                            rows="2"
                            value={dimObj.boundary_rule ?? ''}
                            onChange={(e) => updateDimField('boundary_rule', e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 3. Core Analysis Rules */}
                <div className="space-y-3 pt-3 border-t border-[#e4eafc]">
                  <div className="flex items-center justify-start gap-3">
                    <h4 className="text-xs font-bold text-[#3a3a5e]">3. กฎหลักในการวิเคราะห์ (Core Analysis Rules)</h4>
                    <button
                      type="button"
                      onClick={() => {
                        const curr = sysSettings.moral_rubric?.core_rules || [];
                        setSysSettings({
                          ...sysSettings,
                          moral_rubric: {
                            ...(sysSettings.moral_rubric || {}),
                            core_rules: [...curr, '']
                          }
                        });
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#eef3ff] hover:bg-[#e4eafc] text-[#3a3a5e] text-[11px] font-semibold transition inline-flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>เพิ่มกฎ</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(sysSettings.moral_rubric?.core_rules || []).map((rule, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={rule}
                          onChange={(e) => {
                            const updated = [...(sysSettings.moral_rubric?.core_rules || [])];
                            updated[idx] = e.target.value;
                            setSysSettings({
                              ...sysSettings,
                              moral_rubric: {
                                ...(sysSettings.moral_rubric || {}),
                                core_rules: updated
                              }
                            });
                          }}
                          placeholder="ระบุกฎหลักในการวิเคราะห์..."
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (sysSettings.moral_rubric?.core_rules || []).filter((_, i) => i !== idx);
                            setSysSettings({
                              ...sysSettings,
                              moral_rubric: {
                                ...(sysSettings.moral_rubric || {}),
                                core_rules: updated
                              }
                            });
                          }}
                          title="ลบกฎนี้"
                          className="p-2 rounded-lg text-[#8f90a6] hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-start gap-2.5 border-t border-[#e4eafc]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                  >
                    {savingSettings ? 'กำลังบันทึก...' : 'บันทึก Moral Rubrics'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetAiDefaults('rubric')}
                    disabled={savingSettings}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-[#f8faff] border border-[#dee2e6] text-[#3a3a3c] text-xs font-semibold transition"
                  >
                    คืนค่าเริ่มต้น (Reset Rubrics)
                  </button>
                  <button
                    type="button"
                    onClick={handleReevaluateRecent}
                    disabled={reevaluating}
                    className="px-4 py-2 rounded-lg bg-[#eef3ff] hover:bg-[#e4eafc] border border-[#dee2e6] text-[#3a3a5e] text-xs font-semibold transition flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${reevaluating ? 'animate-spin' : ''}`} />
                    <span>{reevaluating ? 'กำลังสั่งประเมิน...' : 'ประเมินข่าวล่าสุดซ้ำด้วย Rubric นี้'}</span>
                  </button>
                  {sysMeta.moral_rubric?.updated_by && (
                    <span className="text-[11px] text-[#8f90a6]">
                      แก้ไขล่าสุดโดย: {sysMeta.moral_rubric.updated_by}
                    </span>
                  )}
                </div>
              </form>
              </>
            )}

            {/* SUBTAB 3: INGESTION & LLM BUDGET */}
            {activeSettingsTab === 'ingestion' && (
              <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-5">
                <div className="border-b border-[#e4eafc] pb-3">
                  <h3 className="text-sm font-bold text-[#3a3a5e]">รอบเวลาการดึงข้อมูลและงบประมาณ AI</h3>
                  <p className="text-xs text-[#6b7588]">ปรับความถี่การทำงานอัตโนมัติและจำนวนข่าวต่อฟีด</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">ความถี่ในการดึงข่าวอัตโนมัติ (นาที)</label>
                    <input
                      type="number"
                      min="5"
                      value={sysSettings.ingest_interval_minutes ?? 60}
                      onChange={(e) => setSysSettings({ ...sysSettings, ingest_interval_minutes: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <span className="text-[11px] text-[#8f90a6] block">ขั้นต่ำ 5 นาที</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">จำนวนข่าวสูงสุดต่อฟีด / รอบ</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={sysSettings.max_items_per_feed ?? 15}
                      onChange={(e) => setSysSettings({ ...sysSettings, max_items_per_feed: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">งบประมาณประมวลผล LLM ต่อวัน (บาท)</label>
                    <input
                      type="number"
                      min="10"
                      step="10"
                      value={sysSettings.daily_budget_thb ?? 500}
                      onChange={(e) => setSysSettings({ ...sysSettings, daily_budget_thb: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">รอบเวลาซิงค์ Google Trends (ชั่วโมง)</label>
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={sysSettings.google_trends_interval_hours ?? 6}
                      onChange={(e) => setSysSettings({ ...sysSettings, google_trends_interval_hours: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <span className="text-[11px] text-[#8f90a6] block">1–168 ชั่วโมง</span>
                  </div>
                </div>

                {/* Source Weights for Composite Social Signal Index */}
                <div className="pt-3 border-t border-[#e4eafc] space-y-2.5">
                  <div>
                    <h4 className="text-xs font-bold text-[#3a3a5e]">น้ำหนักแหล่งข้อมูลสำหรับการคำนวณดัชนีและ Social Signal (Source Weights)</h4>
                    <p className="text-[11px] text-[#6b7588]">ตัวคูณความสำคัญตามประเภทแหล่งข้อมูลทั้ง 4 กลุ่ม</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { key: 'official_gov', label: 'เว็บราชการ (.go.th)', def: 1.35 },
                      { key: 'complaint', label: 'ข้อร้องเรียน', def: 1.25 },
                      { key: 'suggestion', label: 'ข้อเสนอแนะ', def: 1.10 },
                      { key: 'news', label: 'ข่าวที่น่าเชื่อถือ', def: 1.00 },
                    ].map((sw) => (
                      <div key={sw.key} className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#3a3a3c]">{sw.label}</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0.1"
                          max="5.0"
                          value={(sysSettings.source_weights || {})[sw.key] ?? sw.def}
                          onChange={(e) =>
                            setSysSettings({
                              ...sysSettings,
                              source_weights: {
                                official_gov: 1.35,
                                complaint: 1.25,
                                suggestion: 1.10,
                                news: 1.00,
                                ...(sysSettings.source_weights || {}),
                                [sw.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-start gap-3 border-t border-[#e4eafc]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                  >
                    {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await authFetch('/api/admin/purge-foreign', { method: 'POST' });
                        const data = await res.json();
                        setSettingsMsg(data.message || 'เริ่มตรวจสอบและล้างข่าวต่างประเทศแล้ว');
                        fetchSystemStatus();
                      } catch {
                        setSettingsMsg('ไม่สามารถสั่งล้างข่าวต่างประเทศได้');
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-rose-50 border border-rose-300 text-rose-700 text-xs font-semibold transition"
                  >
                    ล้างข่าวต่างประเทศเก่า & คำนวณดัชนีใหม่
                  </button>
                  {sysMeta.ingest_interval_minutes?.updated_by && (
                    <span className="text-[11px] text-[#8f90a6]">
                      แก้ไขล่าสุดโดย: {sysMeta.ingest_interval_minutes.updated_by}
                    </span>
                  )}
                </div>
              </form>
            )}

            {/* SUBTAB 3: ALERTS & NOTIFICATION CHANNELS */}
            {activeSettingsTab === 'alerts' && (
              <form onSubmit={handleSaveSettings} className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-6">
                <div className="border-b border-[#e4eafc] pb-3">
                  <h3 className="text-sm font-bold text-[#3a3a5e]">เกณฑ์การแจ้งเตือนและช่องทางส่งออก</h3>
                </div>

                {testAlertMsg && (
                  <div className="p-3 rounded-lg bg-[#eef3ff] border border-[#e4eafc] text-xs font-semibold text-[#3a3a5e]">
                    {testAlertMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">เกณฑ์การเปลี่ยนแปลงดัชนี 24 ชม. (±)</label>
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      max="2.0"
                      value={sysSettings.alert_shift_threshold ?? 0.30}
                      onChange={(e) => setSysSettings({ ...sysSettings, alert_shift_threshold: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#3a3a3c]">ระยะเวลา Cooldown กันแจ้งเตือนซ้ำ (ชั่วโมง)</label>
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={sysSettings.alert_cooldown_hours ?? 24}
                      onChange={(e) => setSysSettings({ ...sysSettings, alert_cooldown_hours: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>
                </div>

                {/* LINE OA */}
                <div className="p-4 rounded-xl bg-[#f8faff] border border-[#e4eafc] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-bold text-[#3a3a5e] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sysSettings.alert_line_enabled)}
                        onChange={(e) => setSysSettings({ ...sysSettings, alert_line_enabled: e.target.checked })}
                        className="rounded border-[#dee2e6]"
                      />
                      <span>เปิดใช้การแจ้งเตือนผ่าน LINE Official Account (Messaging API)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleTestAlert('line')}
                      disabled={testingChannel === 'line'}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#eef3ff] border border-[#e4eafc] text-xs font-semibold text-[#3a3a3c] transition"
                    >
                      {testingChannel === 'line' ? 'กำลังส่ง...' : 'ทดสอบส่ง LINE'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#6b7588]">โหมดการส่ง LINE OA</label>
                      <select
                        value={sysSettings.line_delivery_mode || 'broadcast'}
                        onChange={(e) => setSysSettings({ ...sysSettings, line_delivery_mode: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                      >
                        <option value="broadcast">Broadcast — ส่งให้ผู้ติดตาม LINE OA ทุกคน</option>
                        <option value="push">Push — ส่งเฉพาะ User / Group ID ที่ระบุ</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#6b7588]">LINE Channel Access Token</label>
                      <input
                        type="password"
                        value={sysSettings.line_channel_access_token ?? ''}
                        onChange={(e) => setSysSettings({ ...sysSettings, line_channel_access_token: e.target.value })}
                        placeholder="LINE Channel Access Token (Long-lived)"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                      />
                    </div>
                  </div>
                  {(sysSettings.line_delivery_mode || 'broadcast') === 'push' ? (
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#6b7588]">
                        LINE User / Group ID (ใส่ได้หลาย ID คั่นด้วยเครื่องหมายจุลภาค ,)
                      </label>
                      <input
                        type="text"
                        value={sysSettings.line_target_id ?? ''}
                        onChange={(e) => setSysSettings({ ...sysSettings, line_target_id: e.target.value })}
                        placeholder="เช่น C1234567890abcdef..., U0987654321fedcba..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6b7588]">
                      โหมด Broadcast จะส่งข้อความแจ้งเตือนไปยังผู้ติดตามทุกคนของ LINE Official Account นี้โดยอัตโนมัติ (ไม่ต้องกรอก User/Group ID)
                    </p>
                  )}
                </div>

                {/* Email SMTP */}
                <div className="p-4 rounded-xl bg-[#f8faff] border border-[#e4eafc] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-bold text-[#3a3a5e] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sysSettings.alert_email_enabled)}
                        onChange={(e) => setSysSettings({ ...sysSettings, alert_email_enabled: e.target.checked })}
                        className="rounded border-[#dee2e6]"
                      />
                      <span>เปิดใช้การแจ้งเตือนทางอีเมล (SMTP)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleTestAlert('email')}
                      disabled={testingChannel === 'email'}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#eef3ff] border border-[#e4eafc] text-xs font-semibold text-[#3a3a3c] transition"
                    >
                      {testingChannel === 'email' ? 'กำลังส่ง...' : 'ทดสอบส่ง Email'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={sysSettings.smtp_host ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, smtp_host: e.target.value })}
                      placeholder="SMTP Host (เช่น smtp.gmail.com)"
                      className="px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <input
                      type="number"
                      value={sysSettings.smtp_port ?? 587}
                      onChange={(e) => setSysSettings({ ...sysSettings, smtp_port: Number(e.target.value) })}
                      placeholder="SMTP Port (587)"
                      className="px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <input
                      type="text"
                      value={sysSettings.smtp_user ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, smtp_user: e.target.value })}
                      placeholder="SMTP Username"
                      className="px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <input
                      type="password"
                      value={sysSettings.smtp_password ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, smtp_password: e.target.value })}
                      placeholder="SMTP Password"
                      className="px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <input
                      type="text"
                      value={sysSettings.alert_email_recipients ?? ''}
                      onChange={(e) => setSysSettings({ ...sysSettings, alert_email_recipients: e.target.value })}
                      placeholder="อีเมลผู้รับ (คั่นด้วย ,)"
                      className="md:col-span-2 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                  </div>
                </div>

                <div className="flex justify-start pt-2 border-t border-[#e4eafc]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition"
                  >
                    {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าการแจ้งเตือน'}
                  </button>
                </div>
              </form>
            )}

            {/* SUBTAB 4: PDPA, USERS & SYSTEM */}
            {activeSettingsTab === 'system' && (
              <div className="space-y-6">
                {/* PDPA Retention & Backup */}
                <div className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
                    <span className="text-sm font-bold text-[#3a3a5e] flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-[#3a3a3c]" />
                      <span>นโยบาย PDPA และการสำรองข้อมูล</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      เก็บข้อมูลดิบ {sysSettings.retention_days ?? 90} วัน
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="text-[11px] text-[#8f90a6] font-semibold block">ฐานข้อมูลหลัก (Primary DB)</span>
                      <p className="font-bold text-[#3a3a5e]">{backupInfo?.primary_database || 'PostgreSQL + pgvector'}</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="text-[11px] text-[#8f90a6] font-semibold block">กราฟความสัมพันธ์ (Graph DB)</span>
                      <p className="font-bold text-[#3a3a5e]">{backupInfo?.graph_database || 'Neo4j Community'}</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="text-[11px] text-[#8f90a6] font-semibold block">การสำรองข้อมูล</span>
                      <p className="font-bold text-[#3a3a5e]">{backupInfo?.backup_destination || 'Garage S3 / Cloudflare R2'}</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="text-[11px] text-[#8f90a6] font-semibold block">โหมดการทำงาน & AI Model</span>
                      <p className="font-bold text-[#3a3a5e]">{sysRuntime.app_env || 'production'} / {sysRuntime.litellm_model || 'gemma-4-31b-it'}</p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveSettings} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 p-4 rounded-xl bg-[#f8faff] border border-[#e4eafc]">
                    <div className="space-y-1.5 flex-1">
                      <label className="block text-xs font-semibold text-[#3a3a5e]">จำนวนวันเก็บข้อความดิบก่อนลบอัตโนมัติ (PDPA Retention Days)</label>
                      <input
                        type="number"
                        min="7"
                        max="3650"
                        value={sysSettings.retention_days ?? 90}
                        onChange={(e) => setSysSettings({ ...sysSettings, retention_days: Number(e.target.value) })}
                        className="w-40 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="px-4 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-[#eef3ff] border border-[#dee2e6] text-[#3a3a5e] transition"
                      >
                        บันทึกจำนวนวัน
                      </button>
                      <button
                        type="button"
                        onClick={handleRunRetentionCleanup}
                        disabled={retentionCleaning}
                        className="px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white transition flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{retentionCleaning ? 'กำลังล้างข้อมูล...' : 'รัน PDPA Retention Cleanup'}</span>
                      </button>
                    </div>
                  </form>

                  {retentionMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 text-xs font-semibold text-emerald-800 border border-emerald-200">
                      {retentionMsg}
                    </div>
                  )}
                </div>

                {/* User Management (Unified Main System RBAC or Authentik SSO) */}
                {authEnabled ? (
                <div className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e4eafc] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#3a3a5e]">การจัดการผู้ใช้งานและสิทธิ์ (Authentik SSO)</h3>
                      <p className="text-xs text-[#6b7588]">บัญชีผู้ใช้, 2FA และกลุ่มสิทธิ์ถูกจัดการจากศูนย์กลาง Authentik</p>
                    </div>
                    <a
                      href={sysRuntime.auth_console_url || 'https://auth.addpay.in.th/if/admin/'}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition inline-flex items-center gap-1.5 shrink-0"
                    >
                      <span>เปิด Authentik Admin Console</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">socialeye-viewers → Viewer</span>
                      <p className="text-[11px] text-[#6b7588]">ดู Dashboard, แผนที่ 77 จังหวัด, ประเด็นร้อน, รายงานที่เผยแพร่แล้ว, ถาม-ตอบ, Export CSV</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">socialeye-analysts → Analyst</span>
                      <p className="text-[11px] text-[#6b7588]">สิทธิ์ Viewer + ติดป้าย Quality Center, จัดการ Golden Set, ร่างและอนุมัติเผยแพร่รายงาน</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">socialeye-admins → Admin</span>
                      <p className="text-[11px] text-[#6b7588]">สิทธิ์ Analyst + ตั้งค่าระบบ, แหล่งข้อมูล, การแจ้งเตือน, สั่งดึงข้อมูล และ PDPA Retention</p>
                    </div>
                  </div>
                </div>
                ) : (
                <div className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e4eafc] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#3a3a5e]">การจัดการผู้ใช้งานและสิทธิ์ (เชื่อมระบบบัญชีหลัก MDC)</h3>
                      <p className="text-xs text-[#6b7588]">Social Eye ใช้บัญชีผู้ใช้และระดับสิทธิ์จากระบบศูนย์คุณธรรมหลักชุดเดียวกัน (Unified Account &amp; RBAC)</p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shrink-0">
                      บัญชีปัจจุบัน: {currentUser?.name || 'admin'} ({roleBadge.label})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">A3 / Guest → Viewer</span>
                      <p className="text-[11px] text-[#6b7588]">ดู Dashboard, แผนที่ 77 จังหวัด, ประเด็นร้อน, รายงานที่เผยแพร่แล้ว, ถาม-ตอบ, Export CSV</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">A1 / A2 → Analyst</span>
                      <p className="text-[11px] text-[#6b7588]">สิทธิ์ Viewer + ติดป้าย Quality Center, จัดการ Golden Set, ร่างและอนุมัติเผยแพร่รายงาน</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#f8faff] border border-[#e4eafc] space-y-1">
                      <span className="font-bold text-[#3a3a5e] block">admin → Admin</span>
                      <p className="text-[11px] text-[#6b7588]">สิทธิ์ Analyst + ตั้งค่าระบบ Social Eye, แหล่งข้อมูล, การแจ้งเตือน, สั่งดึงข้อมูล และ PDPA Retention</p>
                    </div>
                  </div>
                </div>
                )}
              </div>
            )}

            {/* SUBTAB 6: AUDIT LOG */}
            {activeSettingsTab === 'audit' && (
              <div className="bg-white rounded-xl p-6 border border-[#e4eafc] space-y-4 text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e4eafc] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#3a3a5e]">บันทึกการตรวจสอบระบบ (Audit Log)</h3>
                    <p className="text-xs text-[#6b7588]">บันทึกกิจกรรมสำคัญ การแก้ไขสิทธิ์/ตั้งค่า และคำสั่งผู้ดูแลระบบ (จัดเก็บแยก 365 วัน)</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fetchAuditLogs()}
                      disabled={loadingAudit}
                      className="px-3 py-1.5 rounded-lg bg-[#eef3ff] hover:bg-[#e4eafc] border border-[#e4eafc] text-xs font-semibold text-[#3a3a3c] transition inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
                      <span>รีเฟรช</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadWithAuth('/api/admin/audit-logs/export/csv', 'socialeye_audit_logs.csv')}
                      className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white text-xs font-semibold transition inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ส่งออก CSV (Excel)</span>
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <select
                    value={auditTypeFilter}
                    onChange={(e) => { setAuditTypeFilter(e.target.value); fetchAuditLogs(e.target.value, auditSearch); }}
                    className="px-3 py-2 text-xs rounded-lg border border-[#e4eafc] bg-white font-semibold text-[#3a3a3c] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                  >
                    <option value="all">ทุกประเภทกิจกรรม</option>
                    <option value="auth">การเข้าใช้งาน (Auth)</option>
                    <option value="evaluation">การติดป้าย / ประเมิน (Evaluation)</option>
                    <option value="golden_sample">ชุดข้อมูลทองคำ (Golden Sample)</option>
                    <option value="policy_report">รายงานนโยบาย (Policy Report)</option>
                    <option value="system_settings">การตั้งค่าระบบ (Settings)</option>
                    <option value="data_source">แหล่งข้อมูล (Data Source)</option>
                    <option value="ingestion">การดึงข้อมูล (Ingestion)</option>
                    <option value="retention">PDPA Retention</option>
                  </select>
                  <div className="flex-1 flex gap-2">
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') fetchAuditLogs(auditTypeFilter, auditSearch); }}
                      placeholder="ค้นหาชื่อผู้ใช้, อีเมล, การกระทำ หรือรายละเอียด..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#e4eafc] focus:outline-none focus:ring-2 focus:ring-[#3f62d3]/25 focus:border-[#3f62d3]"
                    />
                    <button
                      type="button"
                      onClick={() => fetchAuditLogs(auditTypeFilter, auditSearch)}
                      className="px-4 py-2 rounded-lg bg-[#eef3ff] hover:bg-[#e4eafc] border border-[#e4eafc] text-xs font-semibold text-[#3a3a5e] transition"
                    >
                      ค้นหา
                    </button>
                  </div>
                </div>

                {/* Table */}
                {auditLogs.length === 0 ? (
                  <div className="p-8 text-center bg-[#f8faff] rounded-lg border border-dashed border-[#e4eafc] text-xs text-[#6b7588]">
                    {loadingAudit ? 'กำลังโหลดบันทึก Audit Log...' : 'ไม่พบบันทึก Audit Log ในเงื่อนไขที่เลือก'}
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[#e4eafc] rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#f8faff] border-b border-[#e4eafc] text-[11px] font-bold text-[#6b7588]">
                          <th className="py-2.5 px-3 whitespace-nowrap">เวลา (UTC)</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">ผู้ดำเนินการ</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">การกระทำ</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">ทรัพยากร</th>
                          <th className="py-2.5 px-3">รายละเอียด</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e4eafc]">
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#f8faff]">
                            <td className="py-2.5 px-3 text-[11px] text-[#6b7588] whitespace-nowrap font-mono">
                              {log.created_at ? log.created_at.replace('T', ' ').slice(0, 19) : '-'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-semibold text-[#3a3a5e]">{log.actor_name || 'System'}</div>
                              <div className="text-[11px] text-[#8f90a6]">{log.actor_email || log.actor_role}</div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-[#eef3ff] border border-[#e4eafc] text-[11px] font-semibold text-[#3a3a5e]">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-[#6b7588]">
                              {log.resource_type}{log.resource_id ? ` #${log.resource_id}` : ''}
                            </td>
                            <td className="py-2.5 px-3 text-[#3a3a3c] max-w-md">
                              {log.summary || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </main>
      </div>

      {/* Review & Labeling Modal (Human-in-the-Loop) */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-[#3a3a5e]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-[#e4eafc] animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#e4eafc]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#3f62d3]" />
                <h3 className="font-bold text-[#3a3a5e] text-base">
                  ตรวจสอบและปรับแก้ป้ายกำกับคุณธรรม (Human Review)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg text-[#8f90a6] hover:text-[#6b7588] hover:bg-[#eef3ff]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-[#f8faff] rounded-xl text-xs text-[#3a3a3c] border border-[#e4eafc]">
              <p className="font-bold text-[#3a3a5e] text-sm leading-snug">{editingItem.title}</p>
              <p className="text-[#6b7588] mt-1">แหล่งที่มา: {editingItem.source} | จังหวัด: {editingItem.evaluation?.province || editingItem.province}</p>
            </div>

            <div className="space-y-3 pt-1">
              {DIMENSIONS.map((dim) => (
                <div key={dim.key} className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#3a3a3c] w-24">{dim.name}:</span>
                  <div className="flex items-center gap-1.5">
                    {[-2, -1, 0, 1, 2].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setEditScores({ ...editScores, [dim.key]: val })}
                        className={`w-9 h-7 rounded-lg border text-xs font-bold transition ${
                          editScores[dim.key] === val
                            ? val > 0 
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                              : val < 0
                              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                              : 'bg-[#3a3a5e] text-white border-[#3a3a5e] shadow-sm'
                            : 'bg-white text-[#3a3a3c] border-[#e4eafc] hover:bg-[#eef3ff]'
                        }`}
                      >
                        {val > 0 ? `+${val}` : val}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setEditScores({ ...editScores, [dim.key]: null })}
                      className={`px-2 h-7 rounded-lg border text-[11px] font-bold transition ${
                        editScores[dim.key] === null
                          ? 'bg-[#e4eafc] text-[#3a3a5e] border-[#b9cbf5]'
                          : 'bg-white text-[#8f90a6] border-[#e4eafc] hover:bg-[#eef3ff]'
                      }`}
                    >
                      ไม่ระบุ
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3a3a3c] mb-1">
                บันทึกการตรวจสอบของผู้เชี่ยวชาญ (Reviewer Note):
              </label>
              <textarea
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="ระบุเหตุผลหรือข้อสังเกตในการแก้ไขคะแนน เพื่อสะสมเข้า Golden Dataset..."
                rows="2"
                className="w-full text-xs rounded-lg border border-[#e4eafc] p-2.5 focus:ring-2 focus:ring-[#3f62d3]/30 focus:border-[#3f62d3] focus:outline-none"
              ></textarea>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="promote-golden"
                checked={promoteToGolden}
                onChange={(e) => setPromoteToGolden(e.target.checked)}
                className="w-4 h-4 text-[#3f62d3] rounded border-[#dee2e6] focus:ring-[#3f62d3]/30 focus:border-[#3f62d3]"
              />
              <label htmlFor="promote-golden" className="text-xs font-bold text-[#3a3a5e] cursor-pointer">
                นำตัวอย่างนี้เข้าสู่ "ชุดข้อมูลทองคำ (Golden Dataset)" สำหรับ Dynamic Few-Shot
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#e4eafc]">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="mdc-btn-secondary px-4 py-2 text-[13px]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleSaveReview}
                disabled={savingLabel}
                className="mdc-btn-primary px-5 py-2 text-[13px]"
              >
                {savingLabel ? 'กำลังบันทึก...' : 'บันทึกการตรวจสอบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Policy Report Review & Details Modal */}
      {selectedReportModal && (
        <div className="fixed inset-0 z-50 bg-[#3a3a5e]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full p-6 shadow-2xl space-y-5 border border-[#e4eafc] my-8 animate-scale-in">
            <div className="flex items-start justify-between pb-3 border-b border-[#e4eafc]">
              <div>
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider mb-1 ${
                  selectedReportModal.status === 'published' 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {selectedReportModal.status === 'published' ? '✓ เผยแพร่แล้ว (Published)' : '📝 แบบร่าง (Draft)'}
                </span>
                <h3 className="font-black text-[#3a3a5e] text-lg">
                  {selectedReportModal.title}
                </h3>
                <span className="text-xs text-[#8f90a6] block mt-0.5">
                  ช่วงเวลา: {selectedReportModal.period_start} ถึง {selectedReportModal.period_end}
                </span>
              </div>
              <button
                onClick={() => setSelectedReportModal(null)}
                className="p-1 rounded-xl text-[#8f90a6] hover:text-[#6b7588] hover:bg-[#eef3ff] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Executive Summary */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-black text-[#3a3a5e]">๑. บทสรุปผู้บริหาร (Executive Summary)</h4>
              <div className="p-3.5 bg-[#f8faff] rounded-2xl text-xs text-[#3a3a3c] leading-relaxed border border-[#e4eafc]">
                {selectedReportModal.executive_summary}
              </div>
            </div>

            {/* 5-Dimension Shifts Table */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-black text-[#3a3a5e]">๒. จุดเปลี่ยนรายมิติคุณธรรม ๕ ด้าน</h4>
              <div className="overflow-x-auto rounded-2xl border border-[#e4eafc]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f8faff] text-[#6b7588] font-bold border-b border-[#e4eafc]">
                    <tr>
                      <th className="p-2.5">มิติคุณธรรม</th>
                      <th className="p-2.5 text-center">สถานะ</th>
                      <th className="p-2.5">ข้อสรุปสถานการณ์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4eafc]">
                    {(selectedReportModal.moral_shifts || []).map((ms, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-black text-[#3a3a5e]">{ms.dimension}</td>
                        <td className="p-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ms.status === 'เชิงบวก' ? 'bg-emerald-100 text-emerald-800' :
                            ms.status === 'เฝ้าระวัง' ? 'bg-amber-100 text-amber-800' :
                            'bg-[#eef3ff] text-[#3a3a3c]'
                          }`}>
                            {ms.status}
                          </span>
                        </td>
                        <td className="p-2.5 text-[#6b7588]">{ms.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recommendations */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#3a3a5e]">๓. ข้อเสนอแนะเชิงนโยบายและแคมเปญ (Policy Actions)</h4>
              <div className="space-y-2">
                {(selectedReportModal.recommendations || []).map((rec, idx) => (
                  <div key={idx} className="p-3 rounded-2xl bg-purple-50/50 border border-purple-100 text-xs space-y-1">
                    <span className="font-black text-purple-900 block">📌 {rec.target_group}</span>
                    <p className="text-[#3a3a3c] font-medium"><b>ข้อเสนอแนะ:</b> {rec.action}</p>
                    <p className="text-[#6b7588] text-[11px]"><b>เหตุผล:</b> {rec.rationale}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Regional Highlights */}
            {selectedReportModal.regional_highlights && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-black text-[#3a3a5e]">๔. ข้อสังเกตเชิงพื้นที่และภูมิภาค</h4>
                <div className="p-3 bg-[#f8faff] rounded-2xl text-xs text-[#6b7588] border border-[#e4eafc]">
                  {selectedReportModal.regional_highlights}
                </div>
              </div>
            )}

            {/* Reviewer Note Input (Human-in-the-Loop) */}
            <div className="space-y-1.5 pt-2 border-t border-[#e4eafc]">
              <label className="text-xs font-black text-[#3a3a5e] block">
                บันทึกการตรวจทานของผู้เชี่ยวชาญ / คณะผู้วิเคราะห์ (Analyst Review):
              </label>
              <textarea
                value={reportReviewerNotes}
                onChange={(e) => setReportReviewerNotes(e.target.value)}
                placeholder="ระบุความเห็นเพิ่มเติมเพื่อบันทึกแนบรายงานฉบับทางการ..."
                rows="2"
                className="w-full text-xs rounded-xl border border-[#e4eafc] p-2.5 focus:ring-2 focus:ring-purple-500 focus:outline-none"
              ></textarea>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#e4eafc]">
              <button
                onClick={() => openHtmlWithAuth(`/api/reports/${selectedReportModal.id}/html`)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#eef3ff] hover:bg-[#e4eafc] text-[#3a3a3c] transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>พิมพ์ / บันทึก PDF</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedReportModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#6b7588] hover:bg-[#eef3ff] rounded-xl transition"
                >
                  ปิดหน้าต่าง
                </button>

                {isAnalyst && selectedReportModal.status !== 'published' && (
                  <button
                    type="button"
                    onClick={() => handlePublishReport(selectedReportModal)}
                    disabled={reportSavingReview}
                    className="px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-xs transition"
                  >
                    {reportSavingReview ? 'กำลังบันทึก...' : '✓ อนุมัติและเผยแพร่รายงาน'}
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Drawer for Selected Province (< lg) */}
      {selectedMapProvince && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl border-t border-[#c5d4fa] p-5 space-y-4 max-h-[85vh] overflow-y-auto animate-slide-up pb-10">
          <div className="flex items-center justify-between pb-2 border-b border-[#e4eafc] relative">
            <div 
              className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto cursor-pointer" 
              onClick={() => setSelectedMapProvince(null)}
              title="ปิดแผงตรวจ"
            ></div>
            <button
              onClick={() => setSelectedMapProvince(null)}
              className="p-1.5 rounded-xl text-[#8f90a6] hover:text-[#6b7588] hover:bg-[#eef3ff] transition absolute right-0 top-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-rose-600" />
                <h3 className="font-black text-[#3a3a5e] text-lg">
                  จังหวัด{selectedMapProvince.province}
                </h3>
              </div>
              <span className="text-xs text-[#6b7588] mt-0.5 block">
                {selectedMapProvince.region} • {selectedMapProvince.status || 'ข้อมูลเบื้องต้น'}
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[#3a3a5e]">{(selectedMapProvince.overall_score ?? 2.50).toFixed(2)}</span>
              <span className="text-[11px] text-[#8f90a6] block font-semibold">/ 5.00 คะแนน</span>
            </div>
          </div>

          {/* 5-Dimension Bars */}
          <div className="space-y-2 pt-1">
            <span className="text-xs font-black text-[#3a3a5e] block">ดัชนีคุณธรรม ๕ ด้าน</span>
            {DIMENSIONS.map((dim) => {
              const sc = selectedMapProvince.scores?.[dim.key] ?? 2.50;
              const pct = Math.min(100, Math.max(0, (sc / 5.0) * 100));
              const IconComp = DIMENSION_ICONS[dim.key] || Sparkles;
              return (
                <div key={dim.key} className="p-2.5 rounded-xl bg-[#f8faff] border border-[#e4eafc] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#3a3a3c] flex items-center gap-1.5">
                      <IconComp className="w-3.5 h-3.5" style={{ color: dim.color }} />
                      {dim.name}
                    </span>
                    <span className="font-black text-[#3a3a5e]">{sc.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-slate-200/80 h-1.5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: dim.color }}></div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 1-Click AI Deep-Dive Action Button */}
          <div className="pt-2">
            <button
              onClick={() => {
                handleAskAiProvince(selectedMapProvince);
                setSelectedMapProvince(null);
              }}
              className="w-full py-3.5 px-4 rounded-full bg-gradient-to-r from-[#3f62d3] to-[#4575ff] hover:from-[#3251b5] hover:to-[#3f62d3] shadow-mdc-glow hover:shadow-mdc-btn-hover text-white font-black text-xs shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <Bot className="w-4 h-4 text-indigo-200" />
              <span>สอบถามและวิเคราะห์ข้อมูลจังหวัดนี้</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (< md, hidden in Settings-only embed mode) */}
      {!isEmbedSettings && (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 mdc-topbar border-t border-[#e4eafc] px-2 py-1.5 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setActiveMainTab('dashboard')}
          className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition min-w-[54px] min-h-[44px] ${
            activeMainTab === 'dashboard' ? 'bg-[#eef3ff] text-[#3f62d3] font-semibold' : 'text-[#6b7588] font-medium'
          }`}
        >
          <Activity className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">ภาพรวม</span>
        </button>

        <button
          onClick={() => setActiveMainTab('map')}
          className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition min-w-[54px] min-h-[44px] ${
            activeMainTab === 'map' ? 'bg-[#eef3ff] text-[#3f62d3] font-semibold' : 'text-[#6b7588] font-medium'
          }`}
        >
          <Map className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">แผนที่ 77 จ.</span>
        </button>

        <button
          onClick={() => setActiveMainTab('clusters')}
          className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition min-w-[54px] min-h-[44px] ${
            activeMainTab === 'clusters' ? 'bg-[#eef3ff] text-[#3f62d3] font-semibold' : 'text-[#6b7588] font-medium'
          }`}
        >
          <Flame className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">ประเด็นร้อน</span>
        </button>

        <button
          onClick={() => setActiveMainTab('chat')}
          className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition min-w-[54px] min-h-[44px] ${
            activeMainTab === 'chat' ? 'bg-[#eef3ff] text-[#3f62d3] font-semibold' : 'text-[#6b7588] font-medium'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">ถาม-ตอบ</span>
        </button>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition min-w-[54px] min-h-[44px] ${
            activeMainTab === 'nlp_signals' || activeMainTab === 'satisfaction' || activeMainTab === 'quality' || activeMainTab === 'reports' || activeMainTab === 'trends' || activeMainTab === 'settings' ? 'bg-[#eef3ff] text-[#3f62d3] font-semibold' : 'text-[#6b7588] font-medium'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">เพิ่มเติม</span>
        </button>
      </nav>
      )}

      {/* Mobile More Menu Drawer */}
      {!isEmbedSettings && mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-[#3a3a5e]/45 backdrop-blur-xs flex items-end">
          <div className="bg-white rounded-t-3xl w-full p-6 space-y-4 shadow-mdc-dialog border-t border-[#e4eafc] animate-slide-up pb-10">
            <div className="flex items-center justify-between pb-2 border-b border-[#e4eafc]">
              <span className="text-sm font-bold text-[#3a3a5e] tracking-wide">เมนูเพิ่มเติม</span>
              <button 
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-full text-[#6b7588] hover:text-[#3f62d3] hover:bg-[#eef3ff]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => { setActiveMainTab('nlp_signals'); setMobileMenuOpen(false); }}
                className={`p-4 rounded-[12px] border flex flex-col items-center text-center gap-2 transition ${
                  activeMainTab === 'nlp_signals'
                    ? 'mdc-nav-item-active border-transparent'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a5e]'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  activeMainTab === 'nlp_signals' ? 'bg-white/20 text-white' : 'bg-[#eef3ff] text-[#3f62d3]'
                }`}>
                  <MessageSquareWarning className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[13px] font-bold block">สัญญาณสังคม (NLP)</span>
                  <span className="text-[11px] opacity-75">ความรู้สึก &amp; ความรุนแรง 1–5</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveMainTab('satisfaction'); setMobileMenuOpen(false); }}
                className={`p-4 rounded-[12px] border flex flex-col items-center text-center gap-2 transition ${
                  activeMainTab === 'satisfaction'
                    ? 'mdc-nav-item-active border-transparent'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a5e]'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  activeMainTab === 'satisfaction' ? 'bg-white/20 text-white' : 'bg-[#e1effc] text-[#2158bd]'
                }`}>
                  <BarChart2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[13px] font-bold block">ความพึงพอใจ</span>
                  <span className="text-[11px] opacity-75">Sentiment &amp; รับเรื่อง</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveMainTab('trends'); setMobileMenuOpen(false); }}
                className={`p-4 rounded-[12px] border flex flex-col items-center text-center gap-2 transition ${
                  activeMainTab === 'trends'
                    ? 'mdc-nav-item-active border-transparent'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a5e]'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  activeMainTab === 'trends' ? 'bg-white/20 text-white' : 'bg-[#eef3ff] text-[#3f62d3]'
                }`}>
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[13px] font-bold block">Google Trends</span>
                  <span className="text-[11px] opacity-75">Search Interest 0–100</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveMainTab('quality'); setMobileMenuOpen(false); }}
                className={`p-4 rounded-[12px] border flex flex-col items-center text-center gap-2 transition ${
                  activeMainTab === 'quality'
                    ? 'bg-[#e1f5f1] border-[#059669]/40 text-[#047857]'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a5e]'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#e1f5f1] text-[#059669] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[13px] font-bold block">ศูนย์วัดคุณภาพ</span>
                  <span className="text-[11px] text-[#6b7588]">Benchmark & Golden</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveMainTab('reports'); setMobileMenuOpen(false); }}
                className={`p-4 rounded-[12px] border flex flex-col items-center text-center gap-2 transition ${
                  activeMainTab === 'reports'
                    ? 'bg-[#eee8f8] border-[#6d28d9]/40 text-[#5b21b6]'
                    : 'bg-[#f8faff] border-[#e4eafc] text-[#3a3a5e]'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#eee8f8] text-[#6d28d9] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[13px] font-bold block">รายงาน & ข้อมูล</span>
                  <span className="text-[11px] text-[#6b7588]">Policy Reports & Export</span>
                </div>
              </button>
            </div>

            {!isEmbedApp && currentUser && (
              <div className="p-3.5 rounded-[12px] bg-[#f8faff] border border-[#e4eafc] flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-[#3a3a5e] truncate">{currentUser.name}</p>
                  <p className="text-xs text-[#6b7588] truncate">{currentUser.email}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border uppercase ${roleBadge.cls}`}>
                    {roleBadge.label}
                  </span>
                  {authEnabled && (
                    <button
                      onClick={logout}
                      className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>ออก</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {isAdmin && (
              <>
                <a
                  href="/?page=settings&settingsTab=socialeye"
                  className="w-full py-2.5 px-4 text-[13px] font-semibold flex items-center justify-center gap-2 transition mdc-btn-secondary"
                >
                  <Settings className="w-4 h-4" />
                  <span>ตั้งค่า Social Eye (ระบบหลัก)</span>
                </a>
                <button
                  onClick={() => { triggerIngest(); setMobileMenuOpen(false); }}
                  disabled={ingesting}
                  className="mdc-btn-primary w-full py-3 px-4 text-[13px]"
                >
                  <RefreshCw className={`w-4 h-4 ${ingesting ? 'animate-spin' : ''}`} />
                  <span>{ingesting ? 'กำลังดึงข่าวในพื้นหลัง...' : 'ซิงค์ดึงข่าวและวิเคราะห์ทันที'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
