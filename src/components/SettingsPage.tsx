import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Eye,
  RefreshCw,
  Settings
} from 'lucide-react';
import { MdcTopSearchBar, type MdcTopBarTabItem } from './moral-center/components/MdcTopSearchBar';
import {
  useMoralLanguage,
  applyDomLanguageTranslation,
  applyDomLanguageTranslationToRoot
} from './moral-center/utils/moralLanguageTranslator';
import { onAdminAuthChange } from './moral-center/utils/adminAuthService';
import { AdminAiProviderPanel } from './moral-center/views/AdminAiProviderPanel';
import { AdminAgentManagementPanel } from './moral-center/views/AdminAgentManagementPanel';
import { AdminHitlApprovalPanel } from './moral-center/views/AdminHitlApprovalPanel';
import { AdminTokenQuotaPanel } from './moral-center/views/AdminTokenQuotaPanel';
import { fetchHitlQueue, type AiTaskKey } from '../services/aiGovernanceService';

export type SettingsTabId = 'ai-provider' | 'agents' | 'hitl' | 'quota' | 'socialeye';

const VALID_SETTINGS_TABS: SettingsTabId[] = ['ai-provider', 'agents', 'hitl', 'quota', 'socialeye'];

export interface SettingsPageProps {
  onNavigateHome?: () => void;
  initialTab?: SettingsTabId;
  onNavigateToSocialEye?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialTab
}) => {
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
  const [selectedWorkflowTaskKey, setSelectedWorkflowTaskKey] = useState<AiTaskKey>('unstructured_ingest');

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
    { id: 'socialeye', label: '5. ตั้งค่า Social Eye', accentColor: '#0284c7', icon: <Eye size={15} /> }
  ];

  useEffect(() => {
    return onAdminAuthChange(() => {
      notifySocialEyeSettingsAuth();
    });
  }, [notifySocialEyeSettingsAuth]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <MdcTopSearchBar
        defaultTitle="ตั้งค่าระบบ (System Settings)"
        defaultSubtitle="จัดการการเชื่อมต่อ AI, ตัวแทน AI, คิวอนุมัติ, โควตา และการตั้งค่า Social Eye"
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
          padding: '20px clamp(16px, 3.5vw, 44px)',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}
      >
      {activeSettingsTab === 'ai-provider' && (
        <AdminAiProviderPanel
          onOpenAgenticWorkflow={(taskKey) => {
            setSelectedWorkflowTaskKey(taskKey);
            setActiveSettingsTab('agents');
          }}
        />
      )}
      {activeSettingsTab === 'agents' && (
        <AdminAgentManagementPanel
          initialTaskKey={selectedWorkflowTaskKey}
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
      </div>
    </div>
  );
};
