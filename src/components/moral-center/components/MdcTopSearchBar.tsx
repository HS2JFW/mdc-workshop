import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Download, LogIn, Loader2, ShieldCheck, Maximize2, Minimize2 } from 'lucide-react';
import { useMoralLanguage } from '../utils/moralLanguageTranslator';
import { exportDashboardToPdf } from '../utils/dashboardExportUtils';
import {
  isAdminAuthenticated,
  logoutAdmin,
  logoutSystem,
  isAccountLoggedIn,
  onAdminAuthChange,
  getCurrentUserProfile,
  onUserProfileChange,
  type UserProfile
} from '../utils/adminAuthService';
import { AdminProfileDropdownMenu } from './AdminProfileDropdownMenu';
import {
  fetchGeneratedDashboardsFromApi,
  onGeneratedDashboardsUpdated,
  type GeneratedDashboardRecord
} from '../data/aiDashboardGeneratorService';
import {
  fetchGeneratedSynergyDashboardsFromApi,
  onGeneratedSynergyDashboardsUpdated,
  type GeneratedSynergyDashboardRecord
} from '../data/aiSynergyDashboardGeneratorService';
import {
  fetchMdcCoreTopicsFromApi,
  onMdcCoreTopicsUpdated,
  type MdcCoreTopicRecord
} from '../data/dataCleansingService';

export interface MdcTopBarTabItem {
  id: string;
  label: string;
  accentColor?: string;
  badge?: string | number;
  badgeTone?: 'default' | 'danger';
  icon?: React.ReactNode;
}

export interface MdcTopSearchBarProps {
  onExportPdf?: () => void | Promise<void>;
  onOpenAdminModal?: () => void;
  className?: string;
  style?: React.CSSProperties;
  defaultTitle?: string;
  defaultSubtitle?: string;
  activePillar?: 'policy-1-1' | 'policy-1-2' | 'policy-moral-credit' | 'policy-moral-lecturers' | string;
  onNavigatePillar?: (pageId: string) => void;
  leftContent?: React.ReactNode;
  tabs?: MdcTopBarTabItem[];
  activeTabId?: string;
  onSelectTab?: (tabId: string) => void;
  rightExtra?: React.ReactNode;
  showExpandToggle?: boolean;
}

const PILLAR_NAV_ITEMS = [
  { id: 'policy-1-1', label: 'ดัชนีคุณธรรม' },
  { id: 'policy-1-2', label: 'ทุนชีวิต' },
  { id: 'policy-moral-credit', label: 'Moral Credit' },
  { id: 'policy-moral-lecturers', label: 'วิทยากรคุณธรรม' }
];

export const MdcTopSearchBar: React.FC<MdcTopSearchBarProps> = ({
  onExportPdf,
  onOpenAdminModal,
  className = '',
  style,
  defaultTitle = 'ศูนย์ข้อมูลคุณธรรม (MDC Dashboard)',
  defaultSubtitle = 'แดชบอร์ดสรุปภาพรวมและตัวชี้วัดเชิงประจักษ์',
  activePillar,
  onNavigatePillar,
  leftContent,
  tabs,
  activeTabId,
  onSelectTab,
  rightExtra,
  showExpandToggle
}) => {
  const effectiveShowExpandToggle =
    showExpandToggle ?? Boolean(activePillar && activePillar !== 'policy-nlp-sentiment');
  const [isWorkspaceExpanded, setIsWorkspaceExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean((window as any).__mdcWorkspaceExpanded) : false
  );

  useEffect(() => {
    if (!effectiveShowExpandToggle) return;
    const syncExpand = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setIsWorkspaceExpanded(typeof detail === 'boolean' ? detail : Boolean((window as any).__mdcWorkspaceExpanded));
    };
    setIsWorkspaceExpanded(Boolean((window as any).__mdcWorkspaceExpanded));
    window.addEventListener('mdc_workspace_expand_changed', syncExpand);
    return () => window.removeEventListener('mdc_workspace_expand_changed', syncExpand);
  }, [effectiveShowExpandToggle]);
  const { language, setLanguage } = useMoralLanguage();
  const [isLangOpen, setIsLangOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const langDropdownRef = useRef<HTMLDivElement | null>(null);
  const loginBtnRef = useRef<HTMLButtonElement | null>(null);

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const p = getCurrentUserProfile();
    return Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated());
  });
  const [userProfile, setUserProfile] = useState<UserProfile>(() => getCurrentUserProfile());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => isAccountLoggedIn());
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownCloseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [generatedDashboards, setGeneratedDashboards] = useState<GeneratedDashboardRecord[]>([]);
  const [publishedSynergies, setPublishedSynergies] = useState<GeneratedSynergyDashboardRecord[]>([]);
  const [mdcTopics, setMdcTopics] = useState<MdcCoreTopicRecord[]>([]);
  const [topicTitleOverrides, setTopicTitleOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activePillar) return;
    let mounted = true;
    const loadDynamicMenus = async () => {
      const [dashboards, topics, synergies] = await Promise.all([
        fetchGeneratedDashboardsFromApi(),
        fetchMdcCoreTopicsFromApi(),
        fetchGeneratedSynergyDashboardsFromApi({ publishedOnly: true })
      ]);
      if (!mounted) return;
      setGeneratedDashboards(dashboards);
      setPublishedSynergies(synergies.filter((s) => Boolean(s.dashboardSpec)));
      setMdcTopics(topics);
      const map: Record<string, string> = {};
      for (const t of topics) {
        if (t?.id && t?.title) map[t.id] = t.title;
      }
      setTopicTitleOverrides(map);
    };
    loadDynamicMenus();
    const unsub = onGeneratedDashboardsUpdated(loadDynamicMenus);
    const unsubSyn = onGeneratedSynergyDashboardsUpdated(loadDynamicMenus);
    const unsubTopics = onMdcCoreTopicsUpdated(loadDynamicMenus);
    return () => {
      mounted = false;
      unsub();
      unsubSyn();
      unsubTopics();
    };
  }, [activePillar]);

  const dynamicPillarNavItems = React.useMemo(() => {
    const builtInIdMap: Record<string, string> = {
      'policy-1-1': 'moral-index',
      'policy-1-2': 'life-capital',
      'policy-moral-credit': 'moral-credit',
      'policy-moral-lecturers': 'moral-lecturers'
    };
    const systemDomainIds = new Set(Object.values(builtInIdMap));
    const baseItems = PILLAR_NAV_ITEMS.map((item) => {
      const domainKey = builtInIdMap[item.id];
      return {
        id: item.id,
        label: (domainKey && topicTitleOverrides[domainKey]) || item.label,
        accentColor: '#2563eb'
      };
    });

    const customById = new Map<string, { id: string; label: string; accentColor: string }>();
    const sortedCustomTopics = [...mdcTopics]
      .filter((t) => t?.id && !t.isSystem && !systemDomainIds.has(t.id))
      .sort((a, b) => Number(a.orderIndex ?? 100) - Number(b.orderIndex ?? 100));
    for (const t of sortedCustomTopics) {
      customById.set(t.id, {
        id: `custom-dashboard:${t.id}`,
        label: t.title || t.id,
        accentColor: t.color || '#2563eb'
      });
    }
    for (const d of generatedDashboards) {
      if (!d.isSystemTopic && d.topicId && d.dashboardSpec && !systemDomainIds.has(d.topicId) && !customById.has(d.topicId)) {
        customById.set(d.topicId, {
          id: `custom-dashboard:${d.topicId}`,
          label: topicTitleOverrides[d.topicId] || d.topicTitle,
          accentColor: d.topicColor || '#2563eb'
        });
      }
    }
    // Also surface custom MDC domains that have at least one published Synergy dashboard even if Overview wasn't generated yet
    for (const s of publishedSynergies) {
      if (s.domainId && !systemDomainIds.has(s.domainId) && !customById.has(s.domainId)) {
        customById.set(s.domainId, {
          id: `custom-dashboard:${s.domainId}`,
          label: topicTitleOverrides[s.domainId] || s.domainTitle || s.domainId,
          accentColor: s.accentColor || '#059669'
        });
      }
    }

    return [...baseItems, ...Array.from(customById.values())];
  }, [mdcTopics, generatedDashboards, publishedSynergies, topicTitleOverrides]);

  const handleDropdownMouseEnter = () => {
    if (dropdownCloseTimerRef.current) {
      clearTimeout(dropdownCloseTimerRef.current);
      dropdownCloseTimerRef.current = null;
    }
    setIsDropdownOpen(true);
  };

  const handleDropdownMouseLeave = () => {
    if (dropdownCloseTimerRef.current) {
      clearTimeout(dropdownCloseTimerRef.current);
    }
    dropdownCloseTimerRef.current = setTimeout(() => {
      setIsDropdownOpen(false);
    }, 280);
  };

  useEffect(() => {
    const unsubAuth = onAdminAuthChange((adminState) => {
      const p = getCurrentUserProfile();
      setIsAdmin(Boolean(adminState && p.isAdmin && p.role === 'admin'));
      setUserProfile(p);
      setIsLoggedIn(isAccountLoggedIn());
      if (!adminState) setIsDropdownOpen(false);
    });
    const unsubProfile = onUserProfileChange((p) => {
      setUserProfile(p);
      setIsAdmin(Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated()));
      setIsLoggedIn(isAccountLoggedIn());
    });
    const handleLogoutEvent = () => {
      setIsAdmin(false);
      setIsLoggedIn(false);
      setUserProfile(getCurrentUserProfile());
      setIsDropdownOpen(false);
    };
    window.addEventListener('mdc_system_logout', handleLogoutEvent);
    return () => {
      unsubAuth();
      unsubProfile();
      window.removeEventListener('mdc_system_logout', handleLogoutEvent);
    };
  }, []);

  // Click outside to close language dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExport = async () => {
    if (isExporting) return;
    try {
      setIsExporting(true);
      if (onExportPdf) {
        await onExportPdf();
      } else {
        await exportDashboardToPdf({
          sectorTitle: 'ศูนย์คุณธรรม (องค์การมหาชน)',
          viewTitle: defaultTitle,
          viewSubtitle: defaultSubtitle
        });
      }
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleLoginClick = () => {
    if (onOpenAdminModal) {
      onOpenAdminModal();
    } else {
      window.dispatchEvent(new CustomEvent('mdc_open_admin_modal'));
    }
  };

  return (
    <header
      className={`mdc-top-search-row ${className} no-print`}
      data-export-ignore="true"
      data-report-ui-chrome="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 24px',
        background: '#ffffff',
        borderBottom: '1.5px solid #e2e8f0',
        width: '100%',
        boxSizing: 'border-box',
        ...style
      }}
    >
      {/* Left Side: Page-specific Tabs > Custom Left Content > Analytics Pillar Nav */}
      {tabs && tabs.length > 0 ? (
        <nav
          className="mdc-top-pillar-nav"
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '18px',
            marginRight: 'auto',
            flexWrap: 'wrap'
          }}
          aria-label={defaultTitle}
        >
          {tabs.map((tab) => {
            const isActive = activeTabId === tab.id;
            const accent = tab.accentColor || '#2563eb';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab?.(tab.id)}
                className={`mdc-top-pillar-link ${isActive ? 'active' : ''}`}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '6px 4px',
                  fontFamily: "'Kanit', sans-serif",
                  fontSize: '14.5px',
                  fontWeight: isActive ? 800 : 500,
                  color: isActive ? accent : '#64748b',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'color 0.18s ease',
                  borderBottom: isActive ? `2.5px solid ${accent}` : '2.5px solid transparent',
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
      ) : leftContent ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flex: '1 1 auto',
            minWidth: 0,
            flexWrap: 'wrap'
          }}
        >
          {leftContent}
        </div>
      ) : activePillar ? (
        <nav
          className="mdc-top-pillar-nav"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '22px',
            marginRight: 'auto',
            flexWrap: 'wrap'
          }}
          aria-label="เมนูย่อยส่วนวิเคราะห์"
        >
          {dynamicPillarNavItems.map((item) => {
            const isActive = activePillar === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (onNavigatePillar) {
                    onNavigatePillar(item.id);
                  }
                  window.dispatchEvent(
                    new CustomEvent('mdc_navigate_page', { detail: item.id })
                  );
                }}
                className={`mdc-top-pillar-link ${isActive ? 'active' : ''}`}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '6px 4px',
                  fontFamily: "'Kanit', sans-serif",
                  fontSize: '15px',
                  fontWeight: isActive ? 800 : 500,
                  color: isActive ? '#1e40af' : '#64748b',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'color 0.18s ease',
                  borderBottom: isActive ? `2.5px solid ${item.accentColor || '#2563eb'}` : '2.5px solid transparent'
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.color = '#1e293b';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.color = '#64748b';
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* Right Side Actions Cluster: Optional Extra -> Language Dropdown -> Login/Profile (Far Right) */}
      <div
        className="mdc-top-actions"
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          flexShrink: 0
        }}
      >
        {rightExtra}
        {effectiveShowExpandToggle && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('mdc_workspace_expand_toggle'))}
            title={isWorkspaceExpanded ? 'ย่อกลับสู่ขนาดปกติ' : 'ขยายเต็มหน้าจอ'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid #e7dfd3',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: "'Kanit', sans-serif",
              whiteSpace: 'nowrap'
            }}
          >
            {isWorkspaceExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {isWorkspaceExpanded ? 'ย่อขนาด' : 'เต็มหน้าจอ'}
          </button>
        )}
        {/* 1. Dropdown list เปลี่ยนภาษา */}
        <div ref={langDropdownRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="mdc-lang-pill"
            onClick={() => setIsLangOpen((prev) => !prev)}
            title="เปลี่ยนภาษา (Change Language)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#ffffff',
              border: '1.2px solid #cbd5e1',
              borderRadius: '20px',
              padding: '6px 14px',
              fontFamily: "'Kanit', sans-serif",
              fontSize: '13px',
              fontWeight: 700,
              color: '#1e293b',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ fontSize: '15px' }}>
              {language === 'th' ? '🇹🇭' : language === 'en' ? '🇬🇧' : '🇨🇳'}
            </span>
            <span>
              {language === 'th' ? 'TH' : language === 'en' ? 'EN' : 'ZH'}
            </span>
            <ChevronDown
              size={14}
              style={{
                color: '#64748b',
                transition: 'transform 0.2s ease',
                transform: isLangOpen ? 'rotate(180deg)' : 'none'
              }}
            />
          </button>

          {isLangOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '6px',
                background: '#ffffff',
                border: '1.5px solid #e2e8f0',
                borderRadius: '12px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                padding: '6px',
                zIndex: 100,
                minWidth: '150px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px'
              }}
            >
              <button
                type="button"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: language === 'th' ? '#eff6ff' : 'transparent',
                  color: language === 'th' ? '#1d4ed8' : '#334155',
                  fontWeight: language === 'th' ? 800 : 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontFamily: "'Kanit', sans-serif"
                }}
                onClick={() => {
                  setLanguage('th');
                  setIsLangOpen(false);
                }}
              >
                <span>🇹🇭</span>
                <span>TH ไทย</span>
              </button>
              <button
                type="button"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: language === 'en' ? '#eff6ff' : 'transparent',
                  color: language === 'en' ? '#1d4ed8' : '#334155',
                  fontWeight: language === 'en' ? 800 : 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontFamily: "'Kanit', sans-serif"
                }}
                onClick={() => {
                  setLanguage('en');
                  setIsLangOpen(false);
                }}
              >
                <span>🇬🇧</span>
                <span>EN English</span>
              </button>
              <button
                type="button"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: language === 'zh' ? '#eff6ff' : 'transparent',
                  color: language === 'zh' ? '#1d4ed8' : '#334155',
                  fontWeight: language === 'zh' ? 800 : 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontFamily: "'Kanit', sans-serif"
                }}
                onClick={() => {
                  setLanguage('zh');
                  setIsLangOpen(false);
                }}
              >
                <span>🇨🇳</span>
                <span>ZH 中文</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. การเข้าระบบ / ข้อมูลบัญชีผู้ใช้งาน (ปุ่ม Export ด้านบนถูกย้ายไปจัดการในเมนู รายงาน) */}
        {!isLoggedIn ? (
          <button
            type="button"
            className="mdc-login-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleLoginClick();
            }}
            title="เข้าสู่ระบบ (Login)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'linear-gradient(135deg, #1e3a8a, #2563eb)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '20px',
              padding: '6px 16px',
              fontFamily: "'Kanit', sans-serif",
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.35)',
              transition: 'all 0.2s ease'
            }}
          >
            <LogIn size={15} />
            <span>Login</span>
          </button>
        ) : (
          <div
            style={{ position: 'relative', zIndex: isDropdownOpen ? 99999 : 10 }}
            onMouseEnter={handleDropdownMouseEnter}
            onMouseLeave={handleDropdownMouseLeave}
          >
            <button
              ref={loginBtnRef}
              type="button"
              className="mdc-login-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (dropdownCloseTimerRef.current) {
                  clearTimeout(dropdownCloseTimerRef.current);
                  dropdownCloseTimerRef.current = null;
                }
                setIsDropdownOpen((prev) => !prev);
              }}
              title={isAdmin ? 'ผู้ดูแลระบบ (admin) คลิกหรือเลื่อนเมาส์เพื่อเปิดเมนู Database / Dataset' : `ผู้ใช้งาน: ${userProfile.name} คลิกเพื่อจัดการบัญชีหรือออกจากระบบ`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: isAdmin ? 'linear-gradient(135deg, #059669, #10b981)' : '#ffffff',
                color: isAdmin ? '#ffffff' : '#2544a8',
                border: isAdmin ? '1.5px solid #10b981' : '1.5px solid #2544a8',
                borderRadius: '20px',
                padding: '5px 14px',
                fontFamily: "'Kanit', sans-serif",
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: isAdmin ? '0 4px 12px rgba(16, 185, 129, 0.35)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <img
                src={userProfile.avatarUrl}
                alt={isAdmin ? 'admin' : userProfile.name}
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: isAdmin ? '1px solid #ffffff' : '1px solid #2544a8'
                }}
              />
              <span style={{ fontWeight: 800 }}>{isAdmin ? 'admin' : userProfile.name.split(' ')[0]}</span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '12px',
                  background: (userProfile.tier === 'A1' || isAdmin) ? '#e0f2fe' : userProfile.tier === 'A2' ? '#dcfce7' : '#fef3c7',
                  color: (userProfile.tier === 'A1' || isAdmin) ? '#0284c7' : userProfile.tier === 'A2' ? '#15803d' : '#b45309',
                  border: `1px solid ${(userProfile.tier === 'A1' || isAdmin) ? '#bae6fd' : userProfile.tier === 'A2' ? '#bbf7d0' : '#fde68a'}`
                }}
              >
                {(userProfile.tier === 'A1' || isAdmin) ? 'A1 นโยบาย' : userProfile.tier === 'A2' ? 'A2 ปฏิบัติงาน' : 'A3 ประชาชน'}
              </span>
              {isAdmin ? <ShieldCheck size={14} color="#ffffff" /> : <ChevronDown size={13} />}
            </button>

            <AdminProfileDropdownMenu
              isOpen={isDropdownOpen}
              onClose={() => {
                if (dropdownCloseTimerRef.current) {
                  clearTimeout(dropdownCloseTimerRef.current);
                  dropdownCloseTimerRef.current = null;
                }
                setIsDropdownOpen(false);
              }}
              isAdmin={isAdmin}
              profile={userProfile}
              isLoggedIn={isLoggedIn}
              onOpenDatabase={() => window.dispatchEvent(new CustomEvent('mdc_open_database_modal'))}
              onOpenDataset={() => window.dispatchEvent(new CustomEvent('mdc_open_dataset_pool_modal'))}
              onLogoutAdmin={() => logoutAdmin()}
              onLogoutSystem={() => logoutSystem()}
              onOpenAdminLogin={handleLoginClick}
              position="below"
              align="right"
              triggerRef={loginBtnRef}
            />
          </div>
        )}
      </div>
    </header>
  );
};
