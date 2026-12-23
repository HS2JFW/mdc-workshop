import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Eye,
  ExternalLink,
  RefreshCw,
  Maximize2,
  Minimize2,
  Radio,
  Settings
} from 'lucide-react';
import { useMoralTheme } from '../utils/moralThemeManager';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import {
  useMoralLanguage,
  applyDomLanguageTranslationToRoot
} from '../utils/moralLanguageTranslator';
import {
  isAdminAuthenticated,
  getCurrentUserProfile,
  onAdminAuthChange,
  onUserProfileChange
} from '../utils/adminAuthService';

export interface SocialEyeDashboardViewProps {
  onNavigatePage?: (pageId: string) => void;
  onOpenSocialEyeSettings?: () => void;
}

const SOCIAL_EYE_EMBED_URL = '/socialeye/?embed=app';
const SOCIAL_EYE_STANDALONE_URL = '/socialeye/';

export const SocialEyeDashboardView: React.FC<SocialEyeDashboardViewProps> = ({
  onOpenSocialEyeSettings
}) => {
  const { isThaiModern, isFamily } = useMoralTheme();
  const { language } = useMoralLanguage();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const p = getCurrentUserProfile();
    return Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated());
  });

  const pageBg = isFamily ? '#fffaf5' : isThaiModern ? '#faf8f5' : '#f1f5f9';
  const borderColor = isThaiModern ? '#e7dfd3' : '#e2e8f0';
  const textPrimary = '#0f172a';

  const notifyIframeAuthSync = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'mdc_auth_sync' },
        window.location.origin
      );
    } catch {
      // Ignore transient iframe readiness errors
    }
  }, []);

  const syncIframeLanguage = useCallback(() => {
    try {
      const body = iframeRef.current?.contentDocument?.body || null;
      if (body) {
        applyDomLanguageTranslationToRoot(language, body);
      }
    } catch {
      // Ignore if iframe not yet ready
    }
  }, [language]);

  useEffect(() => {
    const updateAuth = () => {
      const p = getCurrentUserProfile();
      setIsAdmin(Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated()));
      notifyIframeAuthSync();
    };
    const unsubAuth = onAdminAuthChange(updateAuth);
    const unsubProfile = onUserProfileChange(updateAuth);
    window.addEventListener('mdc_system_logout', updateAuth);
    return () => {
      unsubAuth();
      unsubProfile();
      window.removeEventListener('mdc_system_logout', updateAuth);
    };
  }, [notifyIframeAuthSync]);

  // Live language sync into same-origin SocialEye iframe DOM
  useEffect(() => {
    if (isLoading) return;
    syncIframeLanguage();
    if (language === 'th') return;

    let body: HTMLElement | null = null;
    try {
      body = iframeRef.current?.contentDocument?.body || null;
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
  }, [language, isLoading, iframeKey, syncIframeLanguage]);

  const handleReload = () => {
    setIsLoading(true);
    setIframeKey((prev) => prev + 1);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: isExpanded ? '100vh' : 'calc(100vh - 24px)',
        width: isExpanded ? '100vw' : '100%',
        position: isExpanded ? 'fixed' : 'relative',
        top: isExpanded ? 0 : undefined,
        left: isExpanded ? 0 : undefined,
        zIndex: isExpanded ? 9999 : 1,
        backgroundColor: pageBg,
        overflow: 'hidden'
      }}
    >
      {/* Unified Main Platform Top Bar (User Account + Language Dropdown + SocialEye Controls) */}
      <MdcTopSearchBar
        defaultTitle="SocialEye — ระบบติดตามดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์"
        defaultSubtitle="ระบบติดตามและวิเคราะห์ดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์"
        style={{ flexShrink: 0 }}
        leftContent={
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flexWrap: 'wrap' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                background: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0
              }}
            >
              <Eye size={17} />
            </div>
            <span
              style={{
                fontSize: '15.5px',
                fontWeight: 800,
                color: textPrimary,
                fontFamily: "'Kanit', sans-serif",
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              SocialEye — ระบบติดตามดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 9px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 700,
                backgroundColor: '#ecfdf5',
                color: '#047857',
                border: '1px solid #a7f3d0',
                whiteSpace: 'nowrap'
              }}
            >
              <Radio size={11} />
              Integrated
            </span>
          </div>
        }
        rightExtra={
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {isAdmin && onOpenSocialEyeSettings && (
              <button
                type="button"
                onClick={onOpenSocialEyeSettings}
                title="เปิดหน้าตั้งค่า Social Eye ในเมนูตั้งค่าระบบหลัก"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid #bae6fd',
                  backgroundColor: '#f0f9ff',
                  color: '#0369a1',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: "'Kanit', sans-serif",
                  whiteSpace: 'nowrap'
                }}
              >
                <Settings size={13} />
                ตั้งค่า Social Eye
              </button>
            )}

            <button
              type="button"
              onClick={handleReload}
              title="รีเฟรชหน้าจอ SocialEye"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: `1px solid ${borderColor}`,
                backgroundColor: '#ffffff',
                color: textPrimary,
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: "'Kanit', sans-serif",
                whiteSpace: 'nowrap'
              }}
            >
              <RefreshCw size={13} />
              รีเฟรช
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              title={isExpanded ? 'ย่อกลับสู่ขนาดปกติ' : 'ขยายเต็มหน้าจอ'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: `1px solid ${borderColor}`,
                backgroundColor: '#ffffff',
                color: textPrimary,
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: "'Kanit', sans-serif",
                whiteSpace: 'nowrap'
              }}
            >
              {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {isExpanded ? 'ย่อขนาด' : 'เต็มหน้าจอ'}
            </button>

            <a
              href={SOCIAL_EYE_STANDALONE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="เปิด SocialEye ในแท็บใหม่ (ใช้บัญชีและสิทธิ์ชุดเดียวกัน)"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 11px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                textDecoration: 'none',
                fontFamily: "'Kanit', sans-serif",
                whiteSpace: 'nowrap'
              }}
            >
              <ExternalLink size={13} />
              เปิดแท็บใหม่
            </a>
          </div>
        }
      />

      {/* Live SocialEye Platform Container */}
      <div style={{ position: 'relative', flex: 1, width: '100%', backgroundColor: '#f8fafc' }}>
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              backgroundColor: 'rgba(248, 250, 252, 0.92)',
              zIndex: 5,
              pointerEvents: 'none'
            }}
          >
            <RefreshCw size={26} color="#0284c7" className="animate-spin" />
            <div style={{ fontSize: '14px', fontWeight: 600, color: textPrimary }}>
              กำลังโหลดแพลตฟอร์ม SocialEye...
            </div>
          </div>
        )}

        <iframe
          ref={iframeRef}
          key={iframeKey}
          src={SOCIAL_EYE_EMBED_URL}
          title="SocialEye — ระบบติดตามดัชนีคุณธรรม 5 ด้านจากสื่อออนไลน์"
          onLoad={() => {
            setIsLoading(false);
            notifyIframeAuthSync();
            setTimeout(syncIframeLanguage, 120);
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block'
          }}
          allow="clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
};

export default SocialEyeDashboardView;
