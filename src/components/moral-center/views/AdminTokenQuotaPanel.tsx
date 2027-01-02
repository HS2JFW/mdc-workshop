import React, { useState, useEffect, useCallback } from 'react';
import {
  Gauge,
  AlertTriangle,
  CheckCircle2,
  Save,
  Trash2,
  FileText,
  Download,
  Zap,
  ShieldAlert,
  Radio
} from 'lucide-react';
import {
  fetchTokenQuotaSummary,
  saveTokenQuotaBudget,
  fetchQuarterlyTokenReport,
  fetch15DayNoticeDraft,
  clearAiResponseCache,
  fetchSocialEyeBudgetSettings,
  saveSocialEyeBudgetSettings,
  type TokenQuotaSummary
} from '../../../services/aiGovernanceService';

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function openPrintableOfficialDocument(title: string, htmlBody: string) {
  const win = window.open('', '_blank', 'width=920,height=780');
  if (!win) return;
  win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"/><title>${title}</title>
  <style>body{font-family:'TH Sarabun New','Sarabun','Kanit',sans-serif;font-size:17px;line-height:1.65;color:#0f172a;padding:36px 48px;max-width:820px;margin:0 auto;}
  h1{font-size:22px;color:#1e3a8a;text-align:center;margin-bottom:4px;} h2{font-size:18px;color:#1e3a8a;margin-top:20px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;}
  table{width:100%;border-collapse:collapse;margin:12px 0;} th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left;} th{background:#1e3a8a;color:#fff;}
  @media print{.no-print{display:none;}}</style></head><body>
  <div class="no-print" style="text-align:right;margin-bottom:14px;"><button onclick="window.print()" style="padding:8px 16px;background:#1e3a8a;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">พิมพ์ / บันทึกเป็น PDF</button></div>
  ${htmlBody}</body></html>`);
  win.document.close();
}

export const AdminTokenQuotaPanel: React.FC = () => {
  const [summary, setSummary] = useState<TokenQuotaSummary | null>(null);
  const [monthlyLimit, setMonthlyLimit] = useState(30000000);
  const [alertPct, setAlertPct] = useState(80);
  const [rpmLimit, setRpmLimit] = useState(20);
  const [hourlyTokenLimit, setHourlyTokenLimit] = useState(250000);
  const [estUsers, setEstUsers] = useState(1200);
  const [estReqPerUser, setEstReqPerUser] = useState(8);
  const [socialEyeSharePct, setSocialEyeSharePct] = useState(25);
  const [socialEyeDailyTokenLimit, setSocialEyeDailyTokenLimit] = useState(250000);
  const [socialEyeDailyBudgetThb, setSocialEyeDailyBudgetThb] = useState(500);
  const [socialEyeUpdatedBy, setSocialEyeUpdatedBy] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [noticePreview, setNoticePreview] = useState<Record<string, unknown> | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const [s, seBudget] = await Promise.all([
        fetchTokenQuotaSummary(),
        fetchSocialEyeBudgetSettings()
      ]);
      setSummary(s);
      const nextMonthly = s.budget.monthlyTokenLimit;
      const rawShare = Number(s.budget.assumptions?.socialEyeTokenSharePct);
      const nextShare = Number.isFinite(rawShare) ? Math.max(5, Math.min(80, Math.round(rawShare))) : 25;
      const rawDailyTok = Number(s.budget.assumptions?.socialEyeDailyTokenLimit);
      const fallbackDailyTok = Math.round(((nextMonthly * nextShare) / 100) / 30);

      setMonthlyLimit(nextMonthly);
      setAlertPct(s.budget.alertThresholdPct);
      setRpmLimit(s.budget.perUserRpmLimit);
      setHourlyTokenLimit(s.budget.perUserHourlyTokenLimit);
      setEstUsers(Number(s.budget.assumptions?.estimatedMonthlyUsers || 1200));
      setEstReqPerUser(Number(s.budget.assumptions?.avgRequestsPerUserPerMonth || 8));
      setSocialEyeSharePct(nextShare);
      setSocialEyeDailyTokenLimit(Number.isFinite(rawDailyTok) && rawDailyTok >= 10000 ? rawDailyTok : fallbackDailyTok);

      if (seBudget) {
        setSocialEyeDailyBudgetThb(seBudget.dailyBudgetThb);
        if (seBudget.updatedBy) setSocialEyeUpdatedBy(seBudget.updatedBy);
      } else {
        const fallbackBudget = Number(s.budget.assumptions?.socialEyeDailyBudgetThb);
        setSocialEyeDailyBudgetThb(Number.isFinite(fallbackBudget) && fallbackBudget > 0 ? fallbackBudget : 500);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleMonthlyLimitChange = (nextMonthly: number) => {
    const clean = Math.max(100000, nextMonthly || 30000000);
    setMonthlyLimit(clean);
    setSocialEyeDailyTokenLimit(Math.round(((clean * socialEyeSharePct) / 100) / 30));
  };

  const handleSocialEyeShareChange = (nextShare: number) => {
    const clamped = Math.max(5, Math.min(80, Math.round(nextShare || 25)));
    setSocialEyeSharePct(clamped);
    setSocialEyeDailyTokenLimit(Math.round(((monthlyLimit * clamped) / 100) / 30));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    const cleanShare = Math.max(5, Math.min(80, Math.round(socialEyeSharePct || 25)));
    const cleanDailyTokens = Math.max(10000, Math.round(socialEyeDailyTokenLimit || 250000));
    const cleanDailyBudget = Math.max(10, Number(socialEyeDailyBudgetThb) || 500);
    try {
      const [updated, seSync] = await Promise.all([
        saveTokenQuotaBudget({
          monthlyTokenLimit: monthlyLimit,
          alertThresholdPct: alertPct,
          perUserRpmLimit: rpmLimit,
          perUserHourlyTokenLimit: hourlyTokenLimit,
          assumptions: {
            ...(summary?.budget.assumptions || {}),
            estimatedMonthlyUsers: estUsers,
            avgRequestsPerUserPerMonth: estReqPerUser,
            socialEyeTokenSharePct: cleanShare,
            socialEyeDailyTokenLimit: cleanDailyTokens,
            socialEyeDailyBudgetThb: cleanDailyBudget
          }
        }),
        saveSocialEyeBudgetSettings(cleanDailyBudget)
      ]);
      setSummary(updated);
      if (seSync.ok) {
        setFeedback({
          ok: true,
          msg: 'บันทึกโควตา Token, Rate Limit และงบประมาณ Social Eye เรียบร้อยแล้ว (ซิงค์เข้าสู่ Social Eye ทันที)'
        });
      } else {
        setFeedback({
          ok: true,
          msg: `บันทึกโควตา Token ระบบหลักแล้ว แต่ซิงค์งบ Social Eye ไม่สำเร็จ (${seSync.error || 'backend ไม่ตอบสนอง'})`
        });
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        msg: `เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportQuarterly = async (printOfficial = false) => {
    const rep = await fetchQuarterlyTokenReport();
    if (!printOfficial) {
      downloadJsonFile(`MDC_Quarterly_Token_Review_${summary?.usage.monthKey || 'current'}.json`, rep);
      return;
    }
    const months = Array.isArray(rep.quarterMonths) ? (rep.quarterMonths as Array<Record<string, unknown>>) : [];
    const rowsHtml = months
      .map(
        (m) =>
          `<tr><td>${m.monthKey}</td><td>${Number(m.monthlyLimit || 0).toLocaleString()}</td><td>${Number(m.usedTokens || 0).toLocaleString()}</td><td>${m.usagePct}%</td><td>${Number(m.cacheTokensSaved || 0).toLocaleString()}</td></tr>`
      )
      .join('');
    openPrintableOfficialDocument(
      'รายงานทบทวนปริมาณการใช้งานโทเคนรายไตรมาส',
      `<h1>รายงานทบทวนปริมาณการใช้งาน AI Token รายไตรมาส</h1>
      <p style="text-align:center;color:#475569;">${String(rep.torReference || '')} • ศูนย์คุณธรรม (องค์การมหาชน)</p>
      <h2>1. สรุปการใช้งานย้อนหลัง 3 เดือน</h2>
      <table><thead><tr><th>เดือน</th><th>โควตา (Tokens)</th><th>ใช้จริง (Tokens)</th><th>สัดส่วน</th><th>ประหยัดจาก Cache</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <h2>2. ข้อเสนอแนะเชิงบริหาร</h2><p>${String(rep.recommendation || '')}</p>`
    );
  };

  const handlePrint15DayNotice = () => {
    if (!noticePreview) return;
    const paras = Array.isArray(noticePreview.bodyParagraphs)
      ? noticePreview.bodyParagraphs.map((p) => `<p style="text-indent:36px;">${String(p)}</p>`).join('')
      : '';
    openPrintableOfficialDocument(
      String(noticePreview.documentTitle || 'หนังสือชี้แจงล่วงหน้า 15 วัน'),
      `<h1>${String(noticePreview.documentTitle || '')}</h1>
      <p><strong>วันที่:</strong> ${String(noticePreview.dateText || '')}<br/><strong>เรียน:</strong> ${String(noticePreview.toRecipient || '')}</p>
      ${paras}
      <div style="margin-top:42px;text-align:right;">ลงชื่อ ............................................................<br/>( ผู้แทนผู้รับจ้าง — บริษัท แอดเพย์ เซอร์วิสพอยท์ จำกัด )</div>`
    );
  };

  const handleOpen15DayNotice = async () => {
    const notice = await fetch15DayNoticeDraft(summary?.usage.monthKey);
    setNoticePreview(notice);
  };

  const handleClearCache = async () => {
    await clearAiResponseCache();
    setFeedback({ ok: true, msg: 'ล้างแคชผลลัพธ์ AI เรียบร้อยแล้ว' });
    await loadSummary();
  };

  const pct = summary?.usage.usagePct ?? 0;
  const barColor = pct >= alertPct ? '#dc2626' : pct >= 60 ? '#d97706' : '#059669';
  const socialEyeMonthlyTokens = Math.round((monthlyLimit * socialEyeSharePct) / 100);
  const coreMonthlyTokens = Math.max(0, monthlyLimit - socialEyeMonthlyTokens);
  const coreSharePct = Math.max(0, 100 - socialEyeSharePct);
  const socialEyeDailyPctOfMonth =
    socialEyeMonthlyTokens > 0 ? Number(((socialEyeDailyTokenLimit / socialEyeMonthlyTokens) * 100).toFixed(1)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      {/* 80% Alert or 15-Day Forecast Banner */}
      {(summary?.usage.alert80Triggered || summary?.usage.needs15DayNotice) && (
        <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: '14px', padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#991b1b' }}>
            <ShieldAlert size={22} />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800 }}>
                แจ้งเตือนโควตา Token ตามนโยบายการบริหารทรัพยากร AI
              </div>
              <div style={{ fontSize: '12.5px' }}>
                การใช้งานปัจจุบัน {pct}% ({summary.usage.usedTokens.toLocaleString()} / {summary.budget.monthlyTokenLimit.toLocaleString()} tokens) — พยากรณ์สิ้นเดือน {summary.usage.projectedMonthEndTokens.toLocaleString()} tokens
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleOpen15DayNotice()}
            style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
          >
            สร้างหนังสือชี้แจงล่วงหน้า 15 วัน
          </button>
        </div>
      )}

      {/* Top Gauge & KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>การใช้ Token เดือน {summary?.usage.monthKey || '-'}</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: barColor, marginTop: '4px' }}>{pct}%</div>
          <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', margin: '8px 0' }}>
            <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', backgroundColor: barColor }} />
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569' }}>
            {(summary?.usage.usedTokens ?? 0).toLocaleString()} / {(summary?.budget.monthlyTokenLimit ?? 0).toLocaleString()} tokens
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>อัตราการใช้เฉลี่ย & พยากรณ์สิ้นเดือน</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
            {(summary?.usage.dailyBurnRate ?? 0).toLocaleString()} <span style={{ fontSize: '12px', color: '#64748b' }}>tok/วัน</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '6px' }}>
            คาดสิ้นเดือน: <strong>{(summary?.usage.projectedMonthEndTokens ?? 0).toLocaleString()}</strong> tokens
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Zap size={14} color="#059669" />
            <span>ประสิทธิภาพ AI Response Caching</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
            {(summary?.cache.tokensSaved ?? 0).toLocaleString()} <span style={{ fontSize: '12px', color: '#64748b' }}>tokens ที่ประหยัด</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '6px' }}>
            Cache Hit Rate: <strong>{summary?.cache.hitRatePct ?? 0}%</strong> ({summary?.cache.cachedEntries ?? 0} รายการในแคช)
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700 }}>รายงานสรุปและหนังสือชี้แจงโควตา</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" onClick={() => void handleExportQuarterly(true)} style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '7px 8px', borderRadius: '8px', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>
                <FileText size={13} /> พิมพ์รายงานไตรมาส
              </button>
              <button type="button" onClick={() => void handleExportQuarterly(false)} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>
                <Download size={13} /> JSON
              </button>
            </div>
            <button type="button" onClick={() => void handleOpen15DayNotice()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #fde68a', backgroundColor: '#fffbeb', color: '#b45309', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
              <FileText size={13} /> ร่างหนังสือชี้แจงล่วงหน้า 15 วัน
            </button>
          </div>
        </div>
      </div>

      {/* Budget, Rate Limit & Assumptions Editor */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Gauge size={16} color="#2563eb" />
            <span>กำหนดเพดาน Token รายเดือน, สมมติฐาน และ Per-User Rate Limit</span>
          </div>
          <button
            type="button"
            onClick={() => void handleClearCache()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', color: '#475569', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            <Trash2 size={13} /> ล้างแคช AI
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>เพดาน Token สูงสุดต่อเดือน</label>
            <input type="number" step={1000000} value={monthlyLimit} onChange={(e) => handleMonthlyLimitChange(Number(e.target.value) || 30000000)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ระดับแจ้งเตือนล่วงหน้า (% ของโควตา)</label>
            <input type="number" min={50} max={99} value={alertPct} onChange={(e) => setAlertPct(Number(e.target.value) || 80)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>Rate Limit ต่อผู้ใช้ (ครั้ง / นาที)</label>
            <input type="number" min={2} max={300} value={rpmLimit} onChange={(e) => setRpmLimit(Number(e.target.value) || 20)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>โควตา Token ต่อผู้ใช้ / ชั่วโมง</label>
            <input type="number" step={10000} value={hourlyTokenLimit} onChange={(e) => setHourlyTokenLimit(Number(e.target.value) || 250000)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>สมมติฐาน: จำนวนผู้ใช้งาน/เดือน (คน)</label>
            <input type="number" value={estUsers} onChange={(e) => setEstUsers(Number(e.target.value) || 1200)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>สมมติฐาน: ความถี่เฉลี่ย (ครั้ง/คน/เดือน)</label>
            <input type="number" value={estReqPerUser} onChange={(e) => setEstReqPerUser(Number(e.target.value) || 8)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
        </div>

        <div style={{ marginTop: '10px', fontSize: '12px', color: '#64748b' }}>
          ประมาณการตามสมมติฐาน: {(estUsers * estReqPerUser * 2700).toLocaleString()} tokens/เดือน (เผื่อ Buffer 20%)
        </div>
      </div>

      {/* Dedicated Proportional Social Eye Token & Budget Allocation Card */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}>
            <div style={{ width: 32, height: 32, borderRadius: '9px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Radio size={16} />
            </div>
            <div>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span>โควตา Token และงบประมาณ — Social Eye</span>
                <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 8px', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                  Social Eye
                </span>
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                จัดสรรสัดส่วน Token จากเพดานรวมของระบบหลัก และซิงค์งบประมาณประมวลผล LLM ต่อวันไปยังระบบ Social Eye อัตโนมัติ
              </div>
            </div>
          </div>
          {socialEyeUpdatedBy && (
            <span style={{ fontSize: '11px', color: '#64748b', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '2px 9px', borderRadius: '999px' }}>
              แก้ไขล่าสุดโดย: {socialEyeUpdatedBy}
            </span>
          )}
        </div>

        {/* Visual Allocation Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
            <span style={{ color: '#1d4ed8' }}>
              ระบบหลัก (Synergy / โครงการ / รายงาน / Agents): {coreSharePct}% ({coreMonthlyTokens.toLocaleString()} tokens/เดือน)
            </span>
            <span style={{ color: '#047857' }}>
              Social Eye (ดึงข่าว / NLP / ถาม-ตอบ / ร่างรายงาน): {socialEyeSharePct}% ({socialEyeMonthlyTokens.toLocaleString()} tokens/เดือน)
            </span>
          </div>
          <div style={{ height: '14px', width: '100%', borderRadius: '999px', overflow: 'hidden', display: 'flex', backgroundColor: '#e2e8f0' }}>
            <div
              style={{
                width: `${coreSharePct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)',
                transition: 'width 0.2s ease'
              }}
              title={`ระบบหลัก ${coreSharePct}%`}
            />
            <div
              style={{
                width: `${socialEyeSharePct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #059669 0%, #10b981 100%)',
                transition: 'width 0.2s ease'
              }}
              title={`Social Eye ${socialEyeSharePct}%`}
            />
          </div>
        </div>

        {/* 3-Column Social Eye Inputs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              สัดส่วนโควตา Token ของ Social Eye (% ของโควตารวม)
            </label>
            <input
              type="number"
              min={5}
              max={80}
              step={5}
              value={socialEyeSharePct}
              onChange={(e) => handleSocialEyeShareChange(Number(e.target.value))}
              style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
              <div style={{ display: 'inline-flex', gap: '4px' }}>
                {[15, 25, 35, 50].map((presetPct) => (
                  <button
                    key={presetPct}
                    type="button"
                    onClick={() => handleSocialEyeShareChange(presetPct)}
                    style={{
                      padding: '2px 7px',
                      borderRadius: '6px',
                      border: socialEyeSharePct === presetPct ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      backgroundColor: socialEyeSharePct === presetPct ? '#ecfdf5' : '#ffffff',
                      color: socialEyeSharePct === presetPct ? '#047857' : '#475569',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {presetPct}%
                  </button>
                ))}
              </div>
              <span style={{ fontSize: '11px', color: '#047857', fontWeight: 700 }}>
                = {socialEyeMonthlyTokens.toLocaleString()} tok/เดือน
              </span>
            </div>
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              เพดาน Token สูงสุดต่อวันของ Social Eye (tokens/วัน)
            </label>
            <input
              type="number"
              min={10000}
              step={10000}
              value={socialEyeDailyTokenLimit}
              onChange={(e) => setSocialEyeDailyTokenLimit(Math.max(10000, Number(e.target.value) || 10000))}
              style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
              คิดเป็น <strong>{socialEyeDailyPctOfMonth}%</strong> ของโควตา Social Eye รายเดือน ({Math.round(socialEyeMonthlyTokens / 30).toLocaleString()} tok/วันเฉลี่ย)
            </div>
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              งบประมาณประมวลผล LLM ต่อวันของ Social Eye (บาท/วัน)
            </label>
            <input
              type="number"
              min={10}
              step={10}
              value={socialEyeDailyBudgetThb}
              onChange={(e) => setSocialEyeDailyBudgetThb(Math.max(10, Number(e.target.value) || 10))}
              style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
            <div style={{ fontSize: '11px', color: '#047857', marginTop: '6px', fontWeight: 700 }}>
              คาดการณ์ต่อเดือน: {(socialEyeDailyBudgetThb * 30).toLocaleString()} บาท/เดือน (ซิงค์กับ Social Eye)
            </div>
          </div>
        </div>

        {/* Unified Save Bar */}
        <div style={{ paddingTop: '12px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          {feedback ? (
            <span
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: feedback.ok ? '#047857' : '#dc2626',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              {feedback.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{feedback.msg}</span>
            </span>
          ) : (
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              ปุ่มบันทึกนี้จะจัดเก็บทั้งโควตา Token ระบบหลัก สัดส่วน Social Eye และซิงค์งบประมาณต่อวัน (บาท) ไปยัง Social Eye พร้อมกัน
            </span>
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
              borderRadius: '9px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: saving ? 'wait' : 'pointer'
            }}
          >
            <Save size={14} />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกนโยบายโควตา Token & งบประมาณ (รวม Social Eye)'}</span>
          </button>
        </div>
      </div>

      {/* 15-Day Notice Preview Modal */}
      {noticePreview && (
        <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fcd34d', borderRadius: '14px', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={16} />
              <span>{String(noticePreview.documentTitle || 'หนังสือชี้แจงล่วงหน้า 15 วัน')}</span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handlePrint15DayNotice}
                style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#1e3a8a', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                พิมพ์ / บันทึก PDF เอกสารทางการ
              </button>
              <button
                type="button"
                onClick={() => downloadJsonFile('MDC_15Day_Token_Notice.json', noticePreview)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#b45309', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                ดาวน์โหลด JSON
              </button>
              <button
                type="button"
                onClick={() => setNoticePreview(null)}
                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #fcd34d', backgroundColor: '#fff', fontSize: '12px', cursor: 'pointer' }}
              >
                ปิด
              </button>
            </div>
          </div>
          <div style={{ fontSize: '12.5px', color: '#1e293b', backgroundColor: '#ffffff', padding: '14px', borderRadius: '10px', border: '1px solid #fde68a', lineHeight: 1.7 }}>
            <div><strong>เรียน:</strong> {String(noticePreview.toRecipient || '')}</div>
            <div><strong>วันที่:</strong> {String(noticePreview.dateText || '')}</div>
            <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: '10px 0' }} />
            {Array.isArray(noticePreview.bodyParagraphs) &&
              noticePreview.bodyParagraphs.map((p, idx) => (
                <p key={idx} style={{ margin: '0 0 8px', textIndent: '28px' }}>{String(p)}</p>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
