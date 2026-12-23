import React, { useState, useEffect } from 'react';
import {
  Activity, AlertTriangle, BarChart2, CheckCircle2, Download, FileSpreadsheet,
  Inbox, Landmark, MessageSquarePlus, Newspaper, RefreshCw, Send, Sparkles, Tag, UploadCloud
} from 'lucide-react';
import { authFetch } from '../auth/oidc';

const CONTENT_TYPE_OPTIONS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'news', label: 'ข่าวที่น่าเชื่อถือ' },
  { key: 'official_gov', label: 'เว็บทางการราชการ (.go.th)' },
  { key: 'complaint', label: 'ข้อร้องเรียน' },
  { key: 'suggestion', label: 'ข้อเสนอแนะ' },
];

const CONTENT_TYPE_META = {
  news: { label: 'ข่าวที่น่าเชื่อถือ', icon: Newspaper, cls: 'bg-[#e1effc] text-[#2158bd] border-[#c5ddf6]' },
  official_gov: { label: 'เว็บทางการราชการ', icon: Landmark, cls: 'bg-[#eee8f8] text-[#5b21b6] border-[#d4c7eb]' },
  complaint: { label: 'ข้อร้องเรียน', icon: AlertTriangle, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  suggestion: { label: 'ข้อเสนอแนะ', icon: MessageSquarePlus, cls: 'bg-[#e1f5f1] text-[#047857] border-[#c4e5dd]' },
};

const SENTIMENT_META = {
  positive: { label: 'เชิงบวก', color: '#059669', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  neutral: { label: 'เป็นกลาง', color: '#8f90a6', cls: 'bg-[#eef3ff] text-[#3a3a5e] border-[#e4eafc]' },
  negative: { label: 'เชิงลบ', color: '#ee434c', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const SEVERITY_META = {
  low: { label: 'ต่ำ (Low)', color: '#41bc63', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  medium: { label: 'ปานกลาง (Medium)', color: '#f59e0b', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  high: { label: 'สูง (High)', color: '#f97316', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  critical: { label: 'วิกฤต (Critical)', color: '#ee434c', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
};

const THAI_DIMENSIONS = {
  sufficiency: 'พอเพียง',
  discipline: 'วินัย',
  integrity: 'สุจริต',
  public_mind: 'จิตอาสา',
  gratitude: 'กตัญญู',
};

export default function SatisfactionDashboard({ isAnalyst = false, onDataChanged = () => {}, downloadWithAuth }) {
  const [subtab, setSubtab] = useState('overview'); // 'overview' | 'intake' | 'nlp'
  const [days, setDays] = useState(30);
  const [contentType, setContentType] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredDay, setHoveredDay] = useState(null);

  // Direct intake form
  const [formType, setFormType] = useState('complaint');
  const [formTitle, setFormTitle] = useState('');
  const [formText, setFormText] = useState('');
  const [formProvince, setFormProvince] = useState('');
  const [formSource, setFormSource] = useState('ศูนย์รับเรื่อง SocialEye');
  const [formReach, setFormReach] = useState(1000);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [submitError, setSubmitError] = useState('');

  // Bulk CSV/JSON upload
  const [uploadType, setUploadType] = useState('complaint');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  // Ad-hoc NLP analyzer
  const [nlpTitle, setNlpTitle] = useState('');
  const [nlpText, setNlpText] = useState('');
  const [nlpTypeHint, setNlpTypeHint] = useState('');
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpResult, setNlpResult] = useState(null);
  const [nlpError, setNlpError] = useState('');

  const fetchSatisfaction = async (d = days, ct = contentType) => {
    try {
      setLoading(true);
      const res = await authFetch(`/api/satisfaction/overview?days=${d}&content_type=${encodeURIComponent(ct)}`);
      if (res.ok) {
        setData(await res.json());
      }
    } catch (err) {
      console.error('Satisfaction fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSatisfaction(days, contentType);
  }, [days, contentType]);

  const handleSubmitIntake = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    try {
      setSubmitting(true);
      setSubmitError('');
      setSubmitResult(null);
      const res = await authFetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content_type: formType,
          title: formTitle.trim(),
          text: formText.trim() || formTitle.trim(),
          province: formProvince.trim() || undefined,
          source: formSource.trim() || 'ศูนย์รับเรื่อง SocialEye',
          reach: Number(formReach) || 1000,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.detail || 'ไม่สามารถบันทึกข้อมูลได้');
      } else {
        setSubmitResult(json);
        setFormTitle('');
        setFormText('');
        setFormProvince('');
        fetchSatisfaction(days, contentType);
        onDataChanged();
      }
    } catch {
      setSubmitError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      setUploadMsg('');
      const fd = new FormData();
      fd.append('file', file);
      const res = await authFetch(`/api/submissions/upload?default_content_type=${encodeURIComponent(uploadType)}`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (res.ok) {
        setUploadMsg(json.message || `นำเข้าสำเร็จ ${json.imported || 0} รายการ`);
        fetchSatisfaction(days, contentType);
        onDataChanged();
      } else {
        setUploadMsg(json.detail || 'อัปโหลดไฟล์ไม่สำเร็จ');
      }
    } catch {
      setUploadMsg('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAnalyzeNlp = async (e) => {
    e.preventDefault();
    if (!nlpTitle.trim() && !nlpText.trim()) return;
    try {
      setNlpLoading(true);
      setNlpError('');
      const res = await authFetch('/api/nlp/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: nlpTitle.trim(),
          text: nlpText.trim(),
          content_type: nlpTypeHint || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNlpError(json.detail || 'ไม่สามารถวิเคราะห์ข้อความได้');
      } else {
        setNlpResult(json);
      }
    } catch {
      setNlpError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setNlpLoading(false);
    }
  };

  const series = data?.timeseries || [];
  const chartW = 760;
  const chartH = 220;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const getX = (i, total) => padL + (i / Math.max(1, total - 1)) * innerW;
  const getY = (val) => padT + innerH - (Math.max(0, Math.min(100, val)) / 100) * innerH;

  const sentCounts = data?.sentiment_counts || { positive: 0, neutral: 0, negative: 0 };
  const sentPct = data?.sentiment_pct || { positive: 0, neutral: 0, negative: 0 };
  const sevCounts = data?.severity_counts || { low: 0, medium: 0, high: 0, critical: 0 };
  const sevPct = data?.severity_pct || { low: 0, medium: 0, high: 0, critical: 0 };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="mdc-hero-banner px-6 py-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="mdc-hero-badge px-3 py-0.5 inline-flex items-center gap-1.5">
              <BarChart2 className="w-3.5 h-3.5 text-[#fde68a]" />
              Executive Satisfaction &amp; Social Signals
            </span>
            <span className="text-xs text-white/85">
              NLP (LLM + PyThaiNLP) · Summarization · Classification · Severity
            </span>
          </div>
          <h2 className="text-[22px] sm:text-[24px] font-bold text-white leading-snug">
            แนวโน้ม<span className="mdc-hero-accent mx-1.5">ความพึงพอใจ</span>และสัญญาณทางสังคม
          </h2>
          <p className="text-[13px] text-white/90">
            บูรณาการข้อมูลจาก 4 แหล่ง: ข่าวสารที่น่าเชื่อถือ · เว็บทางการราชการ (.go.th) · ข้อร้องเรียน · ข้อเสนอแนะ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-full bg-white/15 p-0.5 border border-white/25 backdrop-blur">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  days === d ? 'bg-white text-[#3f62d3] shadow-sm' : 'text-white/90 hover:text-white'
                }`}
              >
                {d} วัน
              </button>
            ))}
          </div>
          {downloadWithAuth && (
            <button
              type="button"
              onClick={() => downloadWithAuth(`/api/reports/export/satisfaction/csv?days=${days}&content_type=${encodeURIComponent(contentType)}`, 'satisfaction_signals_export.csv')}
              className="px-4 py-2 rounded-full bg-white hover:bg-[#eef3ff] text-[#3f62d3] text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ส่งออก CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtab Bar + Source Type Filter */}
      <div className="mdc-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap bg-[#eef3ff] p-1 rounded-full border border-[#e4eafc]">
          {[
            { id: 'overview', label: 'ภาพรวมผู้บริหาร' },
            { id: 'intake', label: 'รับข้อร้องเรียน & ข้อเสนอแนะ' },
            { id: 'nlp', label: 'ทดสอบวิเคราะห์ข้อความ (NLP)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubtab(t.id)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition ${
                subtab === t.id
                  ? 'bg-gradient-to-r from-[#3f62d3] to-[#4575ff] text-white shadow-sm'
                  : 'text-[#6b7588] hover:text-[#3f62d3]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subtab === 'overview' && (
          <div className="flex flex-wrap gap-1.5">
            {CONTENT_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setContentType(opt.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  contentType === opt.key ? 'mdc-pill-tab-active' : 'mdc-pill-tab'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SUBTAB 1: EXECUTIVE OVERVIEW */}
      {subtab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="mdc-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#6b7588]">ดัชนีความพึงพอใจ</span>
                <span className="w-9 h-9 rounded-xl bg-[#eef3ff] text-[#3f62d3] flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-num text-[32px] font-extrabold text-[#3a3a5e] leading-none">
                  {data ? data.satisfaction_index.toFixed(1) : '50.0'}
                </span>
                <span className="text-xs text-[#6b7588]">/ 100</span>
                {data && (
                  <span className={`ml-auto font-num text-xs font-bold ${
                    data.satisfaction_delta > 0 ? 'text-emerald-600' : data.satisfaction_delta < 0 ? 'text-rose-600' : 'text-[#8f90a6]'
                  }`}>
                    {data.satisfaction_delta > 0 ? `+${data.satisfaction_delta.toFixed(1)}` : data.satisfaction_delta.toFixed(1)}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-[#6b7588]">จากทั้งหมด {data?.total_items || 0} รายการในช่วง {days} วัน</p>
            </div>

            <div className="mdc-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#6b7588]">Social Signal Index</span>
                <span className="w-9 h-9 rounded-xl bg-[#e1effc] text-[#2158bd] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-num text-[32px] font-extrabold text-[#3f62d3] leading-none">
                  {data ? data.social_signal_index.toFixed(1) : '50.0'}
                </span>
                <span className="text-xs text-[#6b7588]">/ 100</span>
              </div>
              <p className="mt-2 text-xs text-[#6b7588]">คุณธรรม 5 ด้านเฉลี่ย {data?.moral_index_5?.toFixed(2) || '2.50'} / 5.00</p>
            </div>

            <div className="mdc-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#6b7588]">สัดส่วนเชิงบวก / ลบ</span>
                <span className="w-9 h-9 rounded-xl bg-[#e1f5f1] text-[#059669] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-num text-[26px] font-extrabold text-[#059669] leading-none">{sentPct.positive.toFixed(1)}%</span>
                <span className="text-xs text-[#8f90a6]">vs</span>
                <span className="font-num text-[26px] font-extrabold text-[#ee434c] leading-none">{sentPct.negative.toFixed(1)}%</span>
              </div>
              <p className="mt-2 text-xs text-[#6b7588]">บวก {sentCounts.positive} · กลาง {sentCounts.neutral} · ลบ {sentCounts.negative}</p>
            </div>

            <div className="mdc-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#6b7588]">เคสรุนแรงสูง / วิกฤต</span>
                <span className="w-9 h-9 rounded-xl bg-rose-50 text-[#ee434c] flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-num text-[32px] font-extrabold text-[#ee434c] leading-none">
                  {data?.high_critical_count || 0}
                </span>
                <span className="text-xs text-[#6b7588]">รายการ</span>
              </div>
              <p className="mt-2 text-xs text-[#6b7588]">สูง {sevCounts.high} · วิกฤต {sevCounts.critical}</p>
            </div>
          </div>

          {/* Trend Chart + Severity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 mdc-card p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#e4eafc]">
                <div>
                  <h3 className="text-[16px] font-bold text-[#3a3a5e]">กราฟแนวโน้มความพึงพอใจ ({days} วันล่าสุด)</h3>
                  <p className="text-xs text-[#6b7588] mt-0.5">เส้นสีน้ำเงิน = ความพึงพอใจ (0–100) · เส้นประ = ระดับกลาง (50)</p>
                </div>
                <button
                  type="button"
                  onClick={() => fetchSatisfaction(days, contentType)}
                  className="mdc-btn-secondary px-3 py-1 text-xs self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>รีเฟรช</span>
                </button>
              </div>

              <div className="mt-4 relative overflow-x-auto">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-56 select-none">
                  {[0, 25, 50, 75, 100].map((v) => {
                    const y = getY(v);
                    return (
                      <g key={v}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke={v === 50 ? '#8ea6e6' : '#e4eafc'}
                          strokeWidth={v === 50 ? 1.5 : 1}
                          strokeDasharray={v === 50 ? '4 4' : undefined}
                        />
                        <text x={padL - 8} y={y + 3} textAnchor="end" className="text-[10px] fill-[#6b7588] font-medium">
                          {v}
                        </text>
                      </g>
                    );
                  })}

                  {series.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#3f62d3"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={series.map((d, i) => `${getX(i, series.length)},${getY(d.satisfaction_index)}`).join(' ')}
                    />
                  )}

                  {series.map((d, i) => {
                    const cx = getX(i, series.length);
                    const cy = getY(d.satisfaction_index);
                    const showLabel = series.length <= 10 || i % Math.ceil(series.length / 8) === 0 || i === series.length - 1;
                    return (
                      <g key={d.date}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={d.volume > 0 ? 4 : 2.5}
                          fill={d.volume > 0 ? '#ffffff' : '#e4eafc'}
                          stroke="#3f62d3"
                          strokeWidth={d.volume > 0 ? 2.2 : 1}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredDay({ ...d, x: cx, y: cy })}
                          onMouseLeave={() => setHoveredDay(null)}
                        />
                        {showLabel && (
                          <text x={cx} y={chartH - 10} textAnchor="middle" className="text-[10px] fill-[#8f90a6]">
                            {d.date.slice(5)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {hoveredDay && (
                  <div
                    className="absolute pointer-events-none bg-[#3a3a5e] text-white text-xs px-3 py-2 rounded-[10px] shadow-mdc-dialog -translate-x-1/2 -translate-y-full mb-2 z-10"
                    style={{ left: `${(hoveredDay.x / chartW) * 100}%`, top: `${(hoveredDay.y / chartH) * 100}%` }}
                  >
                    <div className="font-bold">{hoveredDay.date}</div>
                    <div>ความพึงพอใจ: <b className="text-[#fde68a] font-num">{hoveredDay.satisfaction_index.toFixed(1)}</b></div>
                    <div className="text-[11px] text-[#cfd9f5]">บวก {hoveredDay.positive} · กลาง {hoveredDay.neutral} · ลบ {hoveredDay.negative}</div>
                  </div>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-[#e4eafc] text-[12px] text-[#6b7588]">
                <b className="text-[#3a3a5e]">สูตรคำนวณ:</b> {data?.formula_note || 'Social Signal (0–100) = 0.55×(ดัชนีคุณธรรม×20) + 0.35×ความพึงพอใจ + 0.10×(100−%เคสระดับสูง/วิกฤต)'}
              </div>
            </div>

            {/* Sentiment & Severity Distribution */}
            <div className="mdc-card p-5 space-y-5">
              <div>
                <h3 className="text-[15px] font-bold text-[#3a3a5e] mb-3">การจำแนกความรู้สึก (Sentiment)</h3>
                <div className="space-y-2.5">
                  {(['positive', 'neutral', 'negative']).map((k) => (
                    <div key={k} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-[#3a3a3c]">{SENTIMENT_META[k].label}</span>
                        <span className="font-num text-[#6b7588]">{sentCounts[k]} ({sentPct[k].toFixed(1)}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#eef3ff] overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${sentPct[k]}%`, backgroundColor: SENTIMENT_META[k].color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#e4eafc]">
                <h3 className="text-[15px] font-bold text-[#3a3a5e] mb-3">ระดับความรุนแรง (Severity)</h3>
                <div className="space-y-2.5">
                  {(['critical', 'high', 'medium', 'low']).map((k) => (
                    <div key={k} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-[#3a3a3c]">{SEVERITY_META[k].label}</span>
                        <span className="font-num text-[#6b7588]">{sevCounts[k]} ({sevPct[k].toFixed(1)}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#eef3ff] overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${sevPct[k]}%`, backgroundColor: SEVERITY_META[k].color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 4-Source Breakdown + Top Keywords */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 mdc-card p-5">
              <h3 className="text-[16px] font-bold text-[#3a3a5e] mb-3">บูรณาการข้อมูลแยกตาม 4 แหล่ง</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(data?.source_breakdown || []).map((sb) => {
                  const meta = CONTENT_TYPE_META[sb.content_type] || CONTENT_TYPE_META.news;
                  const Icon = meta.icon;
                  return (
                    <div key={sb.content_type} className="p-4 rounded-[12px] bg-[#f8faff] border border-[#e4eafc] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#3a3a5e]">
                          <Icon className="w-4 h-4 text-[#3f62d3]" />
                          {sb.label}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#e4eafc] text-[#6b7588]">
                          น้ำหนัก ×{Number(sb.weight || 1).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="font-num text-xl font-extrabold text-[#3a3a5e]">{sb.avg_satisfaction.toFixed(1)}</span>
                          <span className="text-xs text-[#6b7588] ml-1">/ 100 ความพึงพอใจ</span>
                        </div>
                        <span className="text-xs font-semibold text-[#3f62d3]">{sb.count} รายการ</span>
                      </div>
                      <div className="flex items-center justify-between text-[11.5px] text-[#6b7588]">
                        <span>สัดส่วนเชิงลบ: <b className="text-rose-600 font-num">{sb.negative_rate.toFixed(1)}%</b></span>
                        <span>สูง/วิกฤต: <b className="text-[#3a3a5e] font-num">{sb.high_critical_count}</b></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mdc-card p-5">
              <h3 className="text-[16px] font-bold text-[#3a3a5e] mb-3 flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#3f62d3]" />
                คำสำคัญที่พบบ่อย (PyThaiNLP)
              </h3>
              {(data?.top_keywords || []).length === 0 ? (
                <p className="text-[13px] text-[#6b7588] py-8 text-center">ยังไม่มีข้อมูลคำสำคัญในช่วงเวลานี้</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data.top_keywords.map((kw) => (
                    <span
                      key={kw.keyword}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef3ff] border border-[#c5d4fa] text-[12.5px] font-medium text-[#3a3a5e]"
                    >
                      <span>{kw.keyword}</span>
                      <span className="font-num text-[11px] font-bold text-[#3f62d3]">{kw.count}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: INTAKE FORM & CSV/JSON UPLOAD */}
      {subtab === 'intake' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleSubmitIntake} className="lg:col-span-2 mdc-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e4eafc]">
              <Inbox className="w-5 h-5 text-[#3f62d3]" />
              <h3 className="text-[16px] font-bold text-[#3a3a5e]">บันทึกข้อร้องเรียน / ข้อเสนอแนะ / ประกาศราชการ</h3>
            </div>

            {!isAnalyst && (
              <div className="p-3 rounded-[10px] bg-amber-50 border border-amber-200 text-xs text-amber-800">
                บัญชีระดับ Viewer สามารถดูข้อมูลได้เท่านั้น การบันทึกหรืออัปโหลดต้องใช้สิทธิ์ Analyst หรือ Admin
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">ประเภทข้อมูล</label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  className="mdc-input w-full px-3 py-2"
                >
                  <option value="complaint">ข้อร้องเรียน (Complaint)</option>
                  <option value="suggestion">ข้อเสนอแนะ (Suggestion)</option>
                  <option value="official_gov">ประกาศ/ข้อมูลราชการ (.go.th)</option>
                  <option value="news">ข่าวสารที่น่าเชื่อถือ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">จังหวัด (ไม่บังคับ)</label>
                <input
                  type="text"
                  value={formProvince}
                  onChange={(e) => setFormProvince(e.target.value)}
                  placeholder="เช่น เชียงใหม่, กรุงเทพมหานคร"
                  className="mdc-input w-full px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">หัวข้อเรื่อง</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                required
                placeholder="สรุปหัวข้อสั้นๆ เช่น ร้องเรียนการบริการล่าช้าในหน่วยงาน..."
                className="mdc-input w-full px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">รายละเอียดข้อความ</label>
              <textarea
                rows={4}
                value={formText}
                onChange={(e) => setFormText(e.target.value)}
                placeholder="ระบุรายละเอียดข้อร้องเรียน ข้อเสนอแนะ หรือประกาศราชการ เพื่อให้ Hybrid NLP (LLM + PyThaiNLP) วิเคราะห์ความรู้สึก ความรุนแรง สรุปใจความ และคำสำคัญ"
                className="mdc-input w-full px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">ช่องทาง/หน่วยงานที่มา</label>
                <input
                  type="text"
                  value={formSource}
                  onChange={(e) => setFormSource(e.target.value)}
                  className="mdc-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">จำนวนผู้เข้าถึง / น้ำหนัก (Reach)</label>
                <input
                  type="number"
                  min={1}
                  value={formReach}
                  onChange={(e) => setFormReach(e.target.value)}
                  className="mdc-input w-full px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting || !isAnalyst}
                className="mdc-btn-primary px-6 py-2.5 text-[13px]"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'กำลังวิเคราะห์และบันทึก...' : 'ส่งข้อมูลให้ NLP วิเคราะห์'}</span>
              </button>
            </div>

            {submitError && (
              <div className="p-3 rounded-[10px] bg-rose-50 border border-rose-200 text-xs text-rose-700">{submitError}</div>
            )}

            {submitResult && (
              <div className="p-4 rounded-[12px] bg-[#eef3ff] border border-[#c5d4fa] space-y-2 text-[13px]">
                <div className="font-bold text-[#3f62d3]">✓ บันทึกและวิเคราะห์สำเร็จ ({submitResult.analysis_engine})</div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${CONTENT_TYPE_META[submitResult.content_type]?.cls || ''}`}>
                    {CONTENT_TYPE_META[submitResult.content_type]?.label || submitResult.content_type}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${SENTIMENT_META[submitResult.sentiment]?.cls || ''}`}>
                    {SENTIMENT_META[submitResult.sentiment]?.label || submitResult.sentiment} ({submitResult.satisfaction_index}/100)
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${SEVERITY_META[submitResult.severity_level]?.cls || ''}`}>
                    ความรุนแรง: {SEVERITY_META[submitResult.severity_level]?.label || submitResult.severity_level}
                  </span>
                </div>
                <p className="text-[#3a3a3c]"><b className="text-[#3a3a5e]">สรุป:</b> {submitResult.summary}</p>
                {submitResult.keywords?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {submitResult.keywords.map((kw) => (
                      <span key={kw} className="px-2 py-0.5 rounded-full bg-white border border-[#e4eafc] text-[11px] text-[#3a3a5e]">
                        #{kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </form>

          {/* Bulk CSV/JSON Upload */}
          <div className="mdc-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e4eafc]">
              <FileSpreadsheet className="w-5 h-5 text-[#3f62d3]" />
              <h3 className="text-[15.5px] font-bold text-[#3a3a5e]">นำเข้าไฟล์ CSV / JSON</h3>
            </div>
            <p className="text-xs text-[#6b7588] leading-relaxed">
              รองรับคอลัมน์ <code className="bg-[#eef3ff] px-1 rounded">title</code>, <code className="bg-[#eef3ff] px-1 rounded">text</code>, <code className="bg-[#eef3ff] px-1 rounded">province</code>, <code className="bg-[#eef3ff] px-1 rounded">content_type</code>, <code className="bg-[#eef3ff] px-1 rounded">source</code>, <code className="bg-[#eef3ff] px-1 rounded">date</code>, <code className="bg-[#eef3ff] px-1 rounded">reach</code> (หรือหัวตารางภาษาไทย)
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">ประเภทเริ่มต้นของไฟล์</label>
              <select
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value)}
                className="mdc-input w-full px-3 py-2"
              >
                <option value="complaint">ข้อร้องเรียน (Complaint)</option>
                <option value="suggestion">ข้อเสนอแนะ (Suggestion)</option>
                <option value="official_gov">เว็บทางการราชการ (.go.th)</option>
                <option value="news">ข่าวสารที่น่าเชื่อถือ</option>
              </select>
            </div>
            <label className={`flex flex-col items-center justify-center gap-2 p-6 rounded-[12px] border-2 border-dashed border-[#c5d4fa] bg-[#f8faff] text-center transition ${isAnalyst ? 'cursor-pointer hover:bg-[#eef3ff]' : 'opacity-60 cursor-not-allowed'}`}>
              <UploadCloud className="w-7 h-7 text-[#3f62d3]" />
              <span className="text-[13px] font-semibold text-[#3a3a5e]">
                {uploading ? 'กำลังนำเข้าและวิเคราะห์...' : 'คลิกเพื่อเลือกไฟล์ .csv หรือ .json'}
              </span>
              <span className="text-[11px] text-[#6b7588]">นำเข้าสูงสุด 100 รายการต่อครั้ง</span>
              <input
                type="file"
                accept=".csv,.json"
                disabled={uploading || !isAnalyst}
                onChange={handleUploadFile}
                className="hidden"
              />
            </label>
            {uploadMsg && (
              <div className="p-3 rounded-[10px] bg-[#e1f5f1] border border-[#c4e5dd] text-xs font-semibold text-[#047857]">
                {uploadMsg}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: AD-HOC NLP ANALYZER */}
      {subtab === 'nlp' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleAnalyzeNlp} className="mdc-card p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#e4eafc]">
              <Sparkles className="w-5 h-5 text-[#3f62d3]" />
              <h3 className="text-[16px] font-bold text-[#3a3a5e]">ทดสอบวิเคราะห์ข้อความไทย (Hybrid NLP)</h3>
            </div>
            <p className="text-xs text-[#6b7588]">
              ระบบใช้ LLM (เมื่อตั้งค่า API Key) ผสาน PyThaiNLP และสลับใช้ PyThaiNLP fallback อัตโนมัติหากเชื่อมต่อ LLM ไม่ได้
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">หัวข้อ (ไม่บังคับ)</label>
              <input
                type="text"
                value={nlpTitle}
                onChange={(e) => setNlpTitle(e.target.value)}
                placeholder="เช่น ร้องเรียนการบริการในจังหวัดขอนแก่น..."
                className="mdc-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">เนื้อหาข้อความ</label>
              <textarea
                rows={5}
                value={nlpText}
                onChange={(e) => setNlpText(e.target.value)}
                placeholder="วางข้อความข่าว ข้อร้องเรียน ข้อเสนอแนะ หรือประกาศราชการภาษาไทย..."
                className="mdc-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3a3a5e] mb-1">ระบุประเภทข้อมูล (เว้นว่างเพื่อให้ AI จำแนกอัตโนมัติ)</label>
              <select
                value={nlpTypeHint}
                onChange={(e) => setNlpTypeHint(e.target.value)}
                className="mdc-input w-full px-3 py-2"
              >
                <option value="">จำแนกอัตโนมัติ (Auto Detect)</option>
                <option value="news">ข่าวสารที่น่าเชื่อถือ</option>
                <option value="official_gov">เว็บทางการราชการ</option>
                <option value="complaint">ข้อร้องเรียน</option>
                <option value="suggestion">ข้อเสนอแนะ</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={nlpLoading || (!nlpTitle.trim() && !nlpText.trim())} className="mdc-btn-primary px-6 py-2.5 text-[13px]">
                <Sparkles className={`w-4 h-4 ${nlpLoading ? 'animate-spin' : ''}`} />
                <span>{nlpLoading ? 'กำลังวิเคราะห์...' : 'วิเคราะห์ข้อความ'}</span>
              </button>
            </div>
            {nlpError && <div className="p-3 rounded-[10px] bg-rose-50 border border-rose-200 text-xs text-rose-700">{nlpError}</div>}
          </form>

          <div className="mdc-card p-6 space-y-4">
            <h3 className="text-[16px] font-bold text-[#3a3a5e] pb-3 border-b border-[#e4eafc]">ผลการวิเคราะห์ NLP</h3>
            {!nlpResult ? (
              <div className="py-12 text-center text-[13px] text-[#6b7588]">
                กรอกข้อความทางซ้ายและกด "วิเคราะห์ข้อความ" เพื่อดูผล Classification, Sentiment, Satisfaction, Severity, Summary และคำสำคัญจาก PyThaiNLP
              </div>
            ) : (
              <div className="space-y-4 text-[13px]">
                <div className="flex flex-wrap gap-2">
                  <span className={`px-3 py-1 rounded-full border font-semibold text-xs ${CONTENT_TYPE_META[nlpResult.content_type]?.cls || ''}`}>
                    ประเภท: {nlpResult.content_type_label}
                  </span>
                  <span className={`px-3 py-1 rounded-full border font-semibold text-xs ${SENTIMENT_META[nlpResult.sentiment]?.cls || ''}`}>
                    {SENTIMENT_META[nlpResult.sentiment]?.label} ({nlpResult.sentiment_score >= 0 ? `+${nlpResult.sentiment_score}` : nlpResult.sentiment_score})
                  </span>
                  <span className={`px-3 py-1 rounded-full border font-semibold text-xs ${SEVERITY_META[nlpResult.severity_level]?.cls || ''}`}>
                    ความรุนแรง: {SEVERITY_META[nlpResult.severity_level]?.label}
                  </span>
                  <span className="px-3 py-1 rounded-full border border-[#e4eafc] bg-[#f8faff] text-xs font-semibold text-[#6b7588]">
                    Engine: {nlpResult.analysis_engine}
                  </span>
                </div>

                <div className="p-3.5 rounded-[12px] bg-[#f8faff] border border-[#e4eafc] flex items-center justify-between">
                  <span className="font-semibold text-[#3a3a5e]">คะแนนความพึงพอใจ</span>
                  <span className="font-num text-2xl font-extrabold text-[#3f62d3]">{nlpResult.satisfaction_index?.toFixed(1)} / 100</span>
                </div>

                <div>
                  <span className="text-xs font-bold text-[#6b7588] block mb-1">สรุปใจความสำคัญ (Summarization)</span>
                  <p className="text-[#3a3a3c] bg-[#eef3ff]/60 p-3 rounded-[10px] border border-[#e4eafc]">{nlpResult.summary}</p>
                </div>

                <div>
                  <span className="text-xs font-bold text-[#6b7588] block mb-1">คำสำคัญ (PyThaiNLP Keywords)</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(nlpResult.keywords || []).map((kw) => (
                      <span key={kw} className="px-2.5 py-0.5 rounded-full bg-[#eef3ff] border border-[#c5d4fa] text-xs text-[#3a3a5e]">
                        #{kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-[#6b7588] block mb-1.5">คุณธรรม 5 ด้านที่ตรวจพบ</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Object.entries(THAI_DIMENSIONS).map(([k, label]) => {
                      const val = nlpResult.scores?.[k];
                      return (
                        <div key={k} className="p-2 rounded-[10px] border border-[#e4eafc] bg-[#f8faff] flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#3a3a5e]">{label}</span>
                          <span className={`font-num font-bold ${val > 0 ? 'text-emerald-700' : val < 0 ? 'text-rose-700' : 'text-[#8f90a6]'}`}>
                            {val === null || val === undefined ? '—' : (val > 0 ? `+${val}` : val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
