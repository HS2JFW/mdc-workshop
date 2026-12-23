import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Save,
  Key,
  Palette,
  Sparkles,
  Check,
  Database,
  TableProperties,
  RotateCcw,
  LogOut,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Home,
  ChevronDown,
  Users,
  UserX,
  Eye,
  RefreshCw,
  Settings
} from 'lucide-react';
import { useMoralTheme, type MoralThemeMode } from './moral-center/utils/moralThemeManager';
import { ThemeSwitcherDropdown } from './moral-center/components/ThemeSwitcherDropdown';
import { MdcTopSearchBar, type MdcTopBarTabItem } from './moral-center/components/MdcTopSearchBar';
import {
  useMoralLanguage,
  applyDomLanguageTranslation,
  applyDomLanguageTranslationToRoot
} from './moral-center/utils/moralLanguageTranslator';
import {
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  onAdminAuthChange
} from './moral-center/utils/adminAuthService';
import {
  type PilotProvinceName
} from './moral-center/data/pilotActivitiesSqliteService';
import {
  resetHackathonDatabaseFromApi,
  resetRegistrationsDatabaseFromApi
} from './moral-center/data/pilotHackathonService';
import { DatabaseTablesExplorer } from './moral-center/components/DatabaseTablesExplorer';
import { AdminAiProviderPanel } from './moral-center/views/AdminAiProviderPanel';
import { AdminAgentManagementPanel } from './moral-center/views/AdminAgentManagementPanel';
import { AdminHitlApprovalPanel } from './moral-center/views/AdminHitlApprovalPanel';
import { AdminTokenQuotaPanel } from './moral-center/views/AdminTokenQuotaPanel';
import { fetchHitlQueue } from '../services/aiGovernanceService';

export type SettingsTabId = 'ai-provider' | 'agents' | 'hitl' | 'quota' | 'system' | 'socialeye';

const VALID_SETTINGS_TABS: SettingsTabId[] = ['ai-provider', 'agents', 'hitl', 'quota', 'system', 'socialeye'];

export interface SettingsPageProps {
  onNavigateHome?: () => void;
  initialTab?: SettingsTabId;
  onNavigateToSocialEye?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onNavigateHome,
  initialTab,
  onNavigateToSocialEye
}) => {
  const { theme, isThaiModern, setTheme, options } = useMoralTheme();

  // Admin & Database Management States
  const [isAdmin, setIsAdmin] = useState<boolean>(() => isAdminAuthenticated());
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>('');
  const [adminAuthFeedback, setAdminAuthFeedback] = useState<string | null>(null);
  const [isDbExplorerOpen, setIsDbExplorerOpen] = useState<boolean>(false);
  const [provinceToReset, setProvinceToReset] = useState<PilotProvinceName | 'ALL'>('ALL');
  const [isResettingDb, setIsResettingDb] = useState<boolean>(false);
  const [dbResetFeedback, setDbResetFeedback] = useState<string | null>(null);
  const [isResettingRegistrations, setIsResettingRegistrations] = useState<boolean>(false);
  const [registrationResetFeedback, setRegistrationResetFeedback] = useState<string | null>(null);

  // Collapsible Accordion States for the 3 main sections
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTabId>(() => {
    if (initialTab && VALID_SETTINGS_TABS.includes(initialTab)) return initialTab;
    if (typeof window !== 'undefined') {
      const paramTab = new URLSearchParams(window.location.search).get('settingsTab') as SettingsTabId | null;
      if (paramTab && VALID_SETTINGS_TABS.includes(paramTab)) return paramTab;
    }
    return 'ai-provider';
  });
  const socialEyeSettingsRef = useRef<HTMLIFrameElement | null>(null);
  const [socialEyeSettingsHeight, setSocialEyeSettingsHeight] = useState<number>(920);
  const [socialEyeSettingsLoaded, setSocialEyeSettingsLoaded] = useState<boolean>(false);
  const [hitlPendingCount, setHitlPendingCount] = useState<number>(0);
  const [isThemeExpanded, setIsThemeExpanded] = useState<boolean>(true);
  const [isAdminDbExpanded, setIsAdminDbExpanded] = useState<boolean>(false);

  useEffect(() => {
    if (initialTab && VALID_SETTINGS_TABS.includes(initialTab)) {
      setActiveSettingsTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    void fetchHitlQueue('pending_approval')
      .then((res) => setHitlPendingCount(res.pendingCount || 0))
      .catch(() => {});
  }, []);

  const { language } = useMoralLanguage();
  useEffect(() => {
    if (language === 'th') return;
    const timer = setTimeout(() => {
      applyDomLanguageTranslation(language);
    }, 80);
    return () => clearTimeout(timer);
  }, [language, activeSettingsTab]);

  const notifySocialEyeSettingsAuth = useCallback(() => {
    try {
      socialEyeSettingsRef.current?.contentWindow?.postMessage(
        { type: 'mdc_auth_sync' },
        window.location.origin
      );
    } catch {
      // Ignore transient iframe readiness errors
    }
  }, []);

  const syncSocialEyeSettingsLanguage = useCallback(() => {
    try {
      const body = socialEyeSettingsRef.current?.contentDocument?.body || null;
      if (body) {
        applyDomLanguageTranslationToRoot(language, body);
      }
    } catch {
      // Ignore if iframe not yet ready
    }
  }, [language]);

  // Listen for dynamic height updates from SocialEye Settings-only iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data && ev.data.type === 'socialeye_settings_height' && typeof ev.data.height === 'number') {
        const clamped = Math.max(680, Math.min(6000, Math.ceil(ev.data.height)));
        setSocialEyeSettingsHeight(clamped);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Sync language changes into SocialEye Settings iframe DOM
  useEffect(() => {
    if (activeSettingsTab !== 'socialeye' || !socialEyeSettingsLoaded) return;
    syncSocialEyeSettingsLanguage();
    if (language === 'th') return;

    let body: HTMLElement | null = null;
    try {
      body = socialEyeSettingsRef.current?.contentDocument?.body || null;
    } catch {
      body = null;
    }
    if (!body) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        applyDomLanguageTranslationToRoot(language, body);
      }, 150);
    });
    observer.observe(body, { childList: true, subtree: true, characterData: true });
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [language, activeSettingsTab, socialEyeSettingsLoaded, syncSocialEyeSettingsLanguage]);

  const settingsTabs: MdcTopBarTabItem[] = [
    { id: 'ai-provider', label: '1. AI Provider, Model & Key Pool', accentColor: '#2563eb' },
    { id: 'agents', label: '2. จัดการตัวแทน AI (Agents)', accentColor: '#7c3aed' },
    {
      id: 'hitl',
      label: '3. คิวอนุมัติ AI (HITL)',
      accentColor: '#d97706',
      badge: hitlPendingCount > 0 ? hitlPendingCount : undefined,
      badgeTone: 'danger'
    },
    { id: 'quota', label: '4. โควตา Token & งบประมาณ', accentColor: '#059669' },
    { id: 'system', label: '5. ธีมระบบ & ฐานข้อมูล', accentColor: '#475569' },
    { id: 'socialeye', label: '6. ตั้งค่า Social Eye', accentColor: '#0284c7', icon: <Eye size={15} /> }
  ];

  const isAllExpanded = isThemeExpanded && isAdminDbExpanded;
  const toggleExpandAll = () => {
    const next = !isAllExpanded;
    setIsThemeExpanded(next);
    setIsAdminDbExpanded(next);
  };

  useEffect(() => {
    return onAdminAuthChange((auth) => {
      setIsAdmin(auth);
      notifySocialEyeSettingsAuth();
    });
  }, [notifySocialEyeSettingsAuth]);

  const handleAdminLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!adminPasswordInput.trim()) {
      setAdminAuthFeedback('กรุณากรอกรหัสผ่าน Admin');
      return;
    }
    const res = loginAdmin('admin', adminPasswordInput.trim());
    if (res.success) {
      setIsAdmin(true);
      setAdminPasswordInput('');
      setAdminAuthFeedback(null);
    } else {
      setAdminAuthFeedback(res.message);
    }
  };

  const handleAdminLogout = () => {
    if (window.confirm('ต้องการออกจากระบบ Admin หรือไม่?')) {
      logoutAdmin();
      setIsAdmin(false);
      setAdminAuthFeedback(null);
    }
  };

  const handleResetDatabase = async () => {
    if (!isAdmin) {
      alert('คุณต้องเข้าสู่ระบบในสิทธิ์ Admin ก่อนจึงจะสามารถ Reset ฐานข้อมูลได้');
      return;
    }

    const provinceLabel = provinceToReset === 'ALL' ? 'ทุกจังหวัด (4 จังหวัด)' : `จังหวัด ${provinceToReset}`;
    const confirmed = window.confirm(
      `⚠️ คำเตือนระบบผู้ดูแล (Admin):\n\nคุณต้องการ Reset ฐานข้อมูลโครงการ Hackathon สำหรับ ${provinceLabel} ในระบบ PostgreSQL (DB-MDC) หรือไม่?\n\n(ข้อมูลที่ส่งเข้ามาจะถูกลบและกู้คืนชุดโครงการมาตรฐาน 15 โครงการเริ่มต้น)`
    );
    if (!confirmed) return;

    setIsResettingDb(true);
    setDbResetFeedback(null);
    try {
      const res = await resetHackathonDatabaseFromApi(
        provinceToReset === 'ALL' ? undefined : (provinceToReset as PilotProvinceName)
      );
      if (res && res.success) {
        setDbResetFeedback(`✓ ${res.message} (ลบ ${res.deletedCount || 0} แถว)`);
      } else {
        setDbResetFeedback(`⚠️ ${res?.message || 'ไม่สามารถรีเซ็ตฐานข้อมูลได้'}`);
      }
    } catch (err: any) {
      setDbResetFeedback(`❌ เกิดข้อผิดพลาด: ${err?.message || err}`);
    } finally {
      setIsResettingDb(false);
      setTimeout(() => setDbResetFeedback(null), 6000);
    }
  };

  const handleResetRegistrations = async () => {
    if (!isAdmin) {
      alert('คุณต้องเข้าสู่ระบบในสิทธิ์ Admin ก่อนจึงจะสามารถ Reset ข้อมูลลงทะเบียนได้');
      return;
    }

    const provinceLabel = provinceToReset === 'ALL' ? 'ทุกจังหวัด (ทั้งหมดในตาราง)' : `จังหวัด ${provinceToReset}`;
    const confirmed = window.confirm(
      `⚠️ คำเตือนระบบผู้ดูแล (Admin):\n\nคุณต้องการลบข้อมูลผู้เข้าร่วมและหน่วยงานที่มาลงทะเบียนทั้งหมด (${provinceLabel}) จากตาราง pilot_agency_registrations ในระบบ PostgreSQL (DB-MDC) หรือไม่?\n\n(ข้อมูลการลงทะเบียนจะถูกลบออกจากระบบอย่างถาวร)`
    );
    if (!confirmed) return;

    setIsResettingRegistrations(true);
    setRegistrationResetFeedback(null);
    try {
      const res = await resetRegistrationsDatabaseFromApi(provinceToReset);
      if (res && res.success) {
        setRegistrationResetFeedback(`✓ ${res.message}`);
      } else {
        setRegistrationResetFeedback(`⚠️ ${res?.message || 'ไม่สามารถลบข้อมูลการลงทะเบียนได้'}`);
      }
    } catch (err: any) {
      setRegistrationResetFeedback(`❌ เกิดข้อผิดพลาด: ${err?.message || err}`);
    } finally {
      setIsResettingRegistrations(false);
      setTimeout(() => setRegistrationResetFeedback(null), 6000);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <MdcTopSearchBar
        defaultTitle="ตั้งค่าระบบ (System Settings)"
        defaultSubtitle="กำหนดรูปแบบธีมการแสดงผลของแพลตฟอร์ม และตั้งค่าการเชื่อมต่อ AI วิเคราะห์ผลกระทบโครงการ"
        style={{ borderBottom: '1px solid #e2e8f0' }}
        leftContent={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                background: 'linear-gradient(135deg, #2563eb 0%, #475569 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Settings size={17} />
            </div>
            <span
              style={{
                fontSize: '15.5px',
                fontWeight: 800,
                color: '#0f172a',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              ตั้งค่าระบบ (System Settings)
            </span>
          </div>
        }
      />
      <nav
        className="mdc-settings-subtab-bar no-print"
        data-export-ignore="true"
        aria-label="ตั้งค่าระบบ (System Settings)"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
          flexWrap: 'wrap',
          padding: '6px 24px 0 24px',
          background: '#ffffff',
          borderBottom: '1.5px solid #e2e8f0',
          width: '100%',
          boxSizing: 'border-box'
        }}
      >
        {settingsTabs.map((tab) => {
          const isActive = activeSettingsTab === tab.id;
          const accent = tab.accentColor || '#2563eb';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                const nextTab = tab.id as SettingsTabId;
                setActiveSettingsTab(nextTab);
                if (nextTab === 'socialeye') {
                  setSocialEyeSettingsLoaded(false);
                }
              }}
              className={`mdc-top-pillar-link ${isActive ? 'active' : ''}`}
              style={{
                background: 'none',
                border: 'none',
                padding: '10px 4px',
                fontFamily: "'Kanit', sans-serif",
                fontSize: '14.5px',
                fontWeight: isActive ? 800 : 500,
                color: isActive ? accent : '#64748b',
                cursor: 'pointer',
                position: 'relative',
                transition: 'color 0.18s ease',
                borderBottom: isActive ? `2.5px solid ${accent}` : '2.5px solid transparent',
                marginBottom: '-1.5px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap'
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.color = '#1e293b';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.color = '#64748b';
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: '999px',
                    backgroundColor: tab.badgeTone === 'danger' ? '#dc2626' : isActive ? `${accent}1a` : '#f1f5f9',
                    color: tab.badgeTone === 'danger' ? '#ffffff' : isActive ? accent : '#475569'
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <div
        className="settings-page-view"
        style={{
          padding: '28px clamp(16px, 3.5vw, 44px)',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}
      >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          borderBottom: '1.5px solid #e2e8f0',
          paddingBottom: '16px'
        }}
      >
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', margin: '0 0 6px 0', fontFamily: 'Kanit, sans-serif' }}>
            ตั้งค่าระบบ (System Settings)
          </h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '15px', lineHeight: 1.5, fontFamily: 'Kanit, sans-serif' }}>
            กำหนดรูปแบบธีมการแสดงผลของแพลตฟอร์ม และตั้งค่าการเชื่อมต่อ AI วิเคราะห์ผลกระทบโครงการ
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {activeSettingsTab === 'socialeye' && onNavigateToSocialEye && (
            <button
              type="button"
              onClick={onNavigateToSocialEye}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 16px',
                background: '#f0f9ff',
                color: '#0369a1',
                border: '1.5px solid #bae6fd',
                borderRadius: '12px',
                fontFamily: 'Kanit, sans-serif',
                fontSize: '13.5px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              title="กลับไปดูหน้า Social Eye Dashboard"
            >
              <Eye size={16} />
              <span>เปิดหน้า Social Eye</span>
            </button>
          )}

          {activeSettingsTab === 'system' && (
          <button
            type="button"
            onClick={toggleExpandAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 16px',
              background: '#f8fafc',
              color: '#475569',
              border: '1.5px solid #cbd5e1',
              borderRadius: '12px',
              fontFamily: 'Kanit, sans-serif',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            title={isAllExpanded ? 'คลิกเพื่อยุบหัวข้อทั้งหมด' : 'คลิกเพื่อขยายดูหัวข้อทั้งหมด'}
          >
            <ChevronDown
              size={17}
              style={{
                transform: isAllExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.25s ease'
              }}
            />
            <span>{isAllExpanded ? 'ยุบทั้งหมด' : 'ขยายทั้งหมด'}</span>
          </button>
          )}

          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                background: '#ffffff',
                color: '#334155',
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                fontFamily: 'Kanit, sans-serif',
                fontSize: '14.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                transition: 'all 0.2s ease'
              }}
              title="กลับสู่หน้าแรก (Overview Dashboard)"
            >
              <Home size={18} />
              <span>กลับหน้าแรก</span>
            </button>
          )}
        </div>
      </div>

      {activeSettingsTab === 'ai-provider' && <AdminAiProviderPanel />}
      {activeSettingsTab === 'agents' && (
        <AdminAgentManagementPanel
          onHitlQueued={() => {
            void fetchHitlQueue('pending_approval')
              .then((res) => setHitlPendingCount(res.pendingCount || 0))
              .catch(() => {});
          }}
        />
      )}
      {activeSettingsTab === 'hitl' && (
        <AdminHitlApprovalPanel onPendingCountChange={(cnt) => setHitlPendingCount(cnt)} />
      )}
      {activeSettingsTab === 'quota' && <AdminTokenQuotaPanel />}

      {activeSettingsTab === 'socialeye' && (
        <div
          style={{
            position: 'relative',
            width: '100%',
            background: '#f8fafc',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            minHeight: '680px'
          }}
        >
          {!socialEyeSettingsLoaded && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                background: 'rgba(248, 250, 252, 0.92)',
                zIndex: 5,
                pointerEvents: 'none',
                fontFamily: 'Kanit, sans-serif'
              }}
            >
              <RefreshCw size={24} color="#0284c7" className="spin-animation" />
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>
                กำลังโหลดการตั้งค่า Social Eye...
              </div>
            </div>
          )}
          <iframe
            ref={socialEyeSettingsRef}
            src="/socialeye/?embed=settings"
            title="ตั้งค่า Social Eye"
            onLoad={() => {
              setSocialEyeSettingsLoaded(true);
              notifySocialEyeSettingsAuth();
              setTimeout(syncSocialEyeSettingsLanguage, 150);
            }}
            style={{
              width: '100%',
              height: `${socialEyeSettingsHeight}px`,
              border: 'none',
              display: 'block',
              background: 'transparent'
            }}
          />
        </div>
      )}

      {activeSettingsTab === 'system' && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* =========================================================
          ROW 1: รูปแบบธีมของแพลตฟอร์ม (Platform Theme)
      ========================================================= */}
      <div
        className="moral-card"
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          padding: isThemeExpanded ? '24px' : '18px 24px',
          border: isThaiModern ? '1.5px solid rgba(212, 175, 55, 0.4)' : '1px solid #e2e8f0',
          boxShadow: isThaiModern ? '0 8px 24px rgba(212, 175, 55, 0.12)' : '0 4px 14px rgba(0,0,0,0.04)',
          transition: 'all 0.25s ease'
        }}
      >
        {/* Clickable Header Bar */}
        <div
          onClick={() => setIsThemeExpanded(!isThemeExpanded)}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer',
            userSelect: 'none',
            gap: '16px',
            flexWrap: 'wrap'
          }}
          title={isThemeExpanded ? 'คลิกเพื่อยุบหัวข้อ' : 'คลิกเพื่อแสดงข้อมูลภายใน'}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: '260px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: isThaiModern ? 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)' : '#eff6ff',
                border: isThaiModern ? '1.5px solid #38bdf8' : '1px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isThaiModern ? '#ffffff' : '#2563eb',
                flexShrink: 0
              }}
            >
              {isThaiModern ? <Sparkles size={20} /> : <Palette size={20} />}
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0, fontFamily: 'Kanit, sans-serif' }}>
                รูปแบบธีมของแพลตฟอร์ม (Platform Theme)
              </h2>
              <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px', fontFamily: 'Kanit, sans-serif' }}>
                สลับเฉดสี ลวดลาย และบรรยากาศ UX/UI ทั่วทั้งระบบแดชบอร์ด (บันทึกอัตโนมัติ)
              </div>
            </div>
          </div>

          {/* Right Status Badge & Down Arrow Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 12px',
                borderRadius: '20px',
                background: '#f1f5f9',
                color: '#334155',
                fontSize: '12.5px',
                fontWeight: 600,
                border: '1px solid #e2e8f0'
              }}
            >
              ธีม: {options.find((o) => o.id === theme)?.name || theme}
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsThemeExpanded(!isThemeExpanded);
              }}
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                border: '1.5px solid #cbd5e1',
                background: isThemeExpanded ? '#eff6ff' : '#f8fafc',
                color: isThemeExpanded ? '#2563eb' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.25s ease'
              }}
              title={isThemeExpanded ? 'คลิกเพื่อยุบหัวข้อ' : 'คลิกเพื่อแสดงข้อมูลภายใน'}
            >
              <ChevronDown
                size={20}
                style={{
                  transform: isThemeExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              />
            </button>
          </div>
        </div>

        {/* Inner Content - Displayed only when expanded */}
        {isThemeExpanded && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginTop: '18px' }}>
            {/* Theme Dropdown Selector Row */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>เลือกธีม:</span>
              <ThemeSwitcherDropdown />
            </div>

            {/* 2 Interactive Visual Selection Cards Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              {options.map((opt) => {
                const isSelected = opt.id === theme;
                const isThai = opt.id === 'thai-modern';

                return (
                  <div
                    key={opt.id}
                    onClick={() => setTheme(opt.id as MoralThemeMode)}
                    style={{
                      padding: '16px 18px',
                      borderRadius: '14px',
                      cursor: 'pointer',
                      border: isSelected
                        ? isThai
                          ? '2.5px solid #0284c7'
                          : '2px solid #2563eb'
                        : '1.5px solid #e2e8f0',
                      background: isSelected
                        ? isThai
                          ? 'linear-gradient(135deg, rgba(2, 132, 199, 0.08) 0%, rgba(14, 165, 233, 0.05) 100%)'
                          : '#eff6ff'
                        : '#f8fafc',
                      boxShadow: isSelected
                        ? isThai
                          ? '0 6px 20px rgba(2, 132, 199, 0.22)'
                          : '0 4px 14px rgba(37, 99, 235, 0.16)'
                        : 'none',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '14px'
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        fontSize: '22px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isSelected && isThai
                          ? 'linear-gradient(135deg, #0284c7 0%, #0ea5e9 100%)'
                          : '#ffffff',
                        border: isSelected && isThai ? '1.5px solid #38bdf8' : '1px solid #e2e8f0',
                        color: isSelected && isThai ? '#ffffff' : 'inherit',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                        flexShrink: 0
                      }}
                    >
                      {opt.icon}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                          {opt.name}
                        </strong>
                        {isSelected && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '12px',
                              background: isThai ? '#e0f2fe' : '#dbeafe',
                              color: isThai ? '#0284c7' : '#1e40af',
                              border: isThai ? '1px solid #bae6fd' : '1px solid #bfdbfe'
                            }}
                          >
                            <Check size={12} /> กำลังใช้งาน
                          </span>
                        )}
                      </div>
                      <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b', lineHeight: 1.4 }}>
                        {opt.tagline}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================
          ROW 3: การจัดการฐานข้อมูลและสิทธิ์ผู้ดูแลระบบ (Database & Admin Controls)
      ========================================================= */}
      <div
        className="moral-card"
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          padding: isAdminDbExpanded ? '24px' : '18px 24px',
          border: isThaiModern ? '1.5px solid rgba(37, 99, 235, 0.3)' : '1px solid #e2e8f0',
          boxShadow: isThaiModern ? '0 8px 24px rgba(37, 99, 235, 0.08)' : '0 4px 14px rgba(0,0,0,0.04)',
          transition: 'all 0.25s ease'
        }}
      >
        {/* Clickable Header Bar */}
        <div
          onClick={() => setIsAdminDbExpanded(!isAdminDbExpanded)}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer',
            userSelect: 'none',
            gap: '16px',
            flexWrap: 'wrap'
          }}
          title={isAdminDbExpanded ? 'คลิกเพื่อยุบหัวข้อ' : 'คลิกเพื่อแสดงข้อมูลภายใน'}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: '260px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: '#eff6ff',
                border: '1.5px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2563eb',
                flexShrink: 0
              }}
            >
              <Database size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0, fontFamily: 'Kanit, sans-serif' }}>
                การจัดการฐานข้อมูลและสิทธิ์ผู้ดูแลระบบ (Database & Admin Controls)
              </h2>
              <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px', fontFamily: 'Kanit, sans-serif' }}>
                ตรวจสอบโครงสร้างตารางฐานข้อมูลทั้งหมดในระบบ, รีเซ็ตข้อมูล Hackathon 4 จังหวัด และจัดการสิทธิ์ Admin
              </div>
            </div>
          </div>

          {/* Right Status Badge & Down Arrow Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {isAdmin ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '20px',
                  background: '#ecfdf5',
                  color: '#047857',
                  border: '1px solid #a7f3d0',
                  fontSize: '12.5px',
                  fontWeight: 700
                }}
              >
                <ShieldCheck size={15} /> สิทธิ์ผู้ดูแลระบบ (Admin)
              </span>
            ) : (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '20px',
                  background: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  fontSize: '12.5px',
                  fontWeight: 600
                }}
              >
                <Lock size={14} /> โหมดผู้ใช้ทั่วไป (Guest)
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsAdminDbExpanded(!isAdminDbExpanded);
              }}
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                border: '1.5px solid #cbd5e1',
                background: isAdminDbExpanded ? '#eff6ff' : '#f8fafc',
                color: isAdminDbExpanded ? '#2563eb' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.25s ease'
              }}
              title={isAdminDbExpanded ? 'คลิกเพื่อยุบหัวข้อ' : 'คลิกเพื่อแสดงข้อมูลภายใน'}
            >
              <ChevronDown
                size={20}
                style={{
                  transform: isAdminDbExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              />
            </button>
          </div>
        </div>

        {/* Inner Content - Displayed only when expanded */}
        {isAdminDbExpanded && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginTop: '18px' }}>
            {/* Top Toolbar in Row 3: Admin Status & Logout */}
            {isAdmin && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '10px',
                    background: '#fee2e2',
                    color: '#b91c1c',
                    border: '1.5px solid #fecaca',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  title="คลิกเพื่อออกจากระบบ Admin"
                >
                  <LogOut size={15} />
                  <span>Logout Admin</span>
                </button>
              </div>
            )}

            {/* Guest Login Section if not admin */}
            {!isAdmin && (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: '#f8fafc',
                  border: '1.5px dashed #cbd5e1',
                  marginBottom: '20px'
                }}
              >
                <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
                  🔐 เข้าสู่ระบบ Admin เพื่อเปิดใช้งานเครื่องมือ Reset ฐานข้อมูล และตรวจสอบฐานข้อมูลระดับสูง:
                </div>
                <form onSubmit={handleAdminLogin} autoComplete="off" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    name="settings_admin_pwd"
                    autoComplete="new-password"
                    placeholder="กรอกรหัสผ่าน (Password)"
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '13.5px',
                      minWidth: '280px',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 18px',
                      borderRadius: '8px',
                      background: '#0f172a',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Key size={15} />
                    <span>เข้าสู่ระบบ Admin</span>
                  </button>
                </form>
                {adminAuthFeedback && (
                  <div style={{ color: '#b91c1c', fontSize: '12.5px', marginTop: '8px', fontWeight: 600 }}>
                    ⚠️ {adminAuthFeedback}
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons Row: ตารางฐานข้อมูล & Reset ฐานข้อมูล */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', marginBottom: '20px' }}>
              {/* Card: ตารางฐานข้อมูล */}
              <div
                style={{
                  padding: '18px',
                  borderRadius: '14px',
                  border: isDbExplorerOpen ? '2px solid #2563eb' : '1.5px solid #e2e8f0',
                  background: isDbExplorerOpen ? '#eff6ff' : '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#dbeafe', color: '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <TableProperties size={18} />
                  </div>
                  <div>
                    <strong style={{ fontSize: '15px', color: '#0f172a' }}>ตารางฐานข้อมูล (Database Tables Explorer)</strong>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>ดูข้อมูลทั้งหมด 36 ตาราง พร้อมแยก 7 หมวดหมู่ระบบ</div>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                  เรียกดู schema, จำนวนแถว, คอลัมน์ และค้นหาข้อมูลในตารางระบบ PMS, กิจกรรม & โหวต Hackathon, ข้อมูลบูรณาการ Synergy, ดัชนีคุณธรรม, ทุนชีวิต, Moral Credit และวิทยากรคุณธรรม
                </p>

                {/* 2. ปุ่ม ตารางฐานข้อมูล */}
                <button
                  type="button"
                  onClick={() => setIsDbExplorerOpen(!isDbExplorerOpen)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    background: isDbExplorerOpen ? '#1e40af' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
                    marginTop: 'auto'
                  }}
                >
                  <TableProperties size={17} />
                  <span>{isDbExplorerOpen ? 'ซ่อนตารางฐานข้อมูล' : 'ตารางฐานข้อมูล'}</span>
                </button>
              </div>

              {/* Card 2: Reset โครงการ Hackathon */}
              <div
                style={{
                  padding: '18px',
                  borderRadius: '14px',
                  border: '1.5px solid #fed7aa',
                  background: '#fffaf5',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#ffedd5', color: '#c2410c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <RotateCcw size={18} />
                  </div>
                  <div>
                    <strong style={{ fontSize: '15px', color: '#0f172a' }}>Reset โครงการ Hackathon</strong>
                    <div style={{ fontSize: '12px', color: '#9a3412' }}>รีเซ็ตข้อมูลโครงการในระบบ PostgreSQL (DB-MDC) กลับสู่ชุดมาตรฐาน</div>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                  ล้างข้อเสนอโครงการและคะแนนที่ผู้ใช้ส่งทดสอบในตาราง <code>pilot_hackathon_projects</code> ของ PostgreSQL (DB-MDC) และคืนค่ากลับสู่ 15 โครงการมาตรฐาน
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: 'auto', flexWrap: 'wrap' }}>
                  <select
                    value={provinceToReset}
                    onChange={(e) => setProvinceToReset(e.target.value as any)}
                    disabled={!isAdmin || isResettingDb}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      color: '#1e293b',
                      flex: 1
                    }}
                  >
                    <option value="ALL">🌐 ทุกจังหวัด (4 จังหวัดนำร่อง)</option>
                    <option value="อยุธยา">จ.อยุธยา</option>
                    <option value="อุดรธานี">จ.อุดรธานี</option>
                    <option value="ลำปาง">จ.ลำปาง</option>
                    <option value="สุราษฎร์ธานี">จ.สุราษฎร์ธานี</option>
                  </select>

                  {/* 3. ปุ่ม Reset โครงการ Hackathon */}
                  <button
                    type="button"
                    onClick={handleResetDatabase}
                    disabled={!isAdmin || isResettingDb}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 16px',
                      borderRadius: '8px',
                      background: !isAdmin ? '#cbd5e1' : isResettingDb ? '#94a3b8' : '#ea580c',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: !isAdmin || isResettingDb ? 'not-allowed' : 'pointer',
                      boxShadow: !isAdmin ? 'none' : '0 2px 8px rgba(234, 88, 12, 0.25)'
                    }}
                    title={!isAdmin ? 'ต้องเข้าสู่ระบบ Admin ก่อนจึงจะ Reset ได้' : 'รีเซ็ตข้อมูลโครงการในฐานข้อมูล'}
                  >
                    <RotateCcw size={16} className={isResettingDb ? 'spin-animation' : ''} />
                    <span>{isResettingDb ? 'กำลังรีเซ็ต...' : 'Reset โครงการ Hackathon'}</span>
                  </button>
                </div>

                {dbResetFeedback && (
                  <div style={{ fontSize: '13px', fontWeight: 600, color: dbResetFeedback.startsWith('✓') ? '#047857' : '#b91c1c' }}>
                    {dbResetFeedback}
                  </div>
                )}
              </div>

              {/* Card 3: Reset Registrations */}
              <div
                style={{
                  padding: '18px',
                  borderRadius: '14px',
                  border: '1.5px solid #e9d5ff',
                  background: '#faf5ff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f3e8ff', color: '#7e22ce', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Users size={18} />
                  </div>
                  <div>
                    <strong style={{ fontSize: '15px', color: '#0f172a' }}>Reset Registrations (ลบข้อมูลการลงทะเบียน)</strong>
                    <div style={{ fontSize: '12px', color: '#6b21a8' }}>ลบข้อมูลผู้เข้าร่วมและหน่วยงานที่ลงทะเบียนทั้งหมดออกจากตาราง</div>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                  ล้างข้อมูลในตาราง <code>pilot_agency_registrations</code> (Step 1 ข้อมูลลงทะเบียน) ของระบบ SQLite และ LocalStorage
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: 'auto', flexWrap: 'wrap' }}>
                  <select
                    value={provinceToReset}
                    onChange={(e) => setProvinceToReset(e.target.value as any)}
                    disabled={!isAdmin || isResettingRegistrations}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: '13.5px',
                      fontWeight: 600,
                      color: '#1e293b',
                      flex: 1
                    }}
                  >
                    <option value="ALL">🌐 ทุกจังหวัด (ทั้งหมดในตาราง)</option>
                    <option value="อยุธยา">จ.อยุธยา</option>
                    <option value="อุดรธานี">จ.อุดรธานี</option>
                    <option value="ลำปาง">จ.ลำปาง</option>
                    <option value="สุราษฎร์ธานี">จ.สุราษฎร์ธานี</option>
                  </select>

                  {/* 4. ปุ่ม Reset Registrations */}
                  <button
                    type="button"
                    onClick={handleResetRegistrations}
                    disabled={!isAdmin || isResettingRegistrations}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 16px',
                      borderRadius: '8px',
                      background: !isAdmin ? '#cbd5e1' : isResettingRegistrations ? '#94a3b8' : '#7c3aed',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: !isAdmin || isResettingRegistrations ? 'not-allowed' : 'pointer',
                      boxShadow: !isAdmin ? 'none' : '0 2px 8px rgba(124, 58, 237, 0.25)'
                    }}
                    title={!isAdmin ? 'ต้องเข้าสู่ระบบ Admin ก่อนจึงจะ Reset ได้' : 'ลบข้อมูลคนที่มาลงทะเบียนทั้งหมดจากตาราง'}
                  >
                    <RotateCcw size={16} className={isResettingRegistrations ? 'spin-animation' : ''} />
                    <span>{isResettingRegistrations ? 'กำลังลบข้อมูล...' : 'Reset Registrations'}</span>
                  </button>
                </div>

                {registrationResetFeedback && (
                  <div style={{ fontSize: '13px', fontWeight: 600, color: registrationResetFeedback.startsWith('✓') ? '#047857' : '#b91c1c' }}>
                    {registrationResetFeedback}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Database Tables Explorer (เมื่อกดเปิดปุ่มตารางฐานข้อมูล) */}
            {isDbExplorerOpen && (
              <div style={{ marginTop: '16px', borderTop: '1.5px solid #e2e8f0', paddingTop: '20px' }}>
                <DatabaseTablesExplorer onClose={() => setIsDbExplorerOpen(false)} />
              </div>
            )}
          </div>
        )}
      </div>
      </div>
      )}
      </div>
    </div>
  );
};
