import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Check, RotateCcw, X } from 'lucide-react';
import { MdcTopSearchBar } from '../components/MdcTopSearchBar';
import {
  DEFAULT_SYSTEM_CARD_PRESETS,
  TopicPedestalArtwork
} from '../components/AnalysisTopicArtTemplates';
import {
  fetchMdcCoreTopicsFromApi,
  onMdcCoreTopicsUpdated,
  fetchAnalysisLandingConfigFromApi,
  saveAnalysisLandingConfigToApi,
  onAnalysisLandingConfigUpdated,
  DEFAULT_ANALYSIS_LANDING_CONFIG,
  type MdcCoreTopicRecord,
  type AnalysisLandingConfig
} from '../data/dataCleansingService';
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
  isAdminAuthenticated,
  onAdminAuthChange,
  getCurrentUserProfile,
  onUserProfileChange
} from '../utils/adminAuthService';
import './PolicyMoralAnalysisDashboardView.css';

export interface PolicyMoralAnalysisDashboardViewProps {
  onNavigatePage: (pageId: string) => void;
  onExportPdf?: () => void | Promise<void>;
}

interface LandingCardItem {
  id: string;
  pageId: string;
  cardTitle: string;
  cardSubtitle: string;
  buttonLabel: string;
  accentColor: string;
  rimDark: string;
  cardBg: string;
  cardBorderOuter: string;
  cardBorderInner: string;
  imageUrl?: string;
  iconName?: string;
  tooltip: string;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = (hex || '#0284c7').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [2, 132, 199];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function darkenHex(hex: string, factor = 0.72): string {
  const [r, g, b] = hexToRgbTuple(hex);
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function buildPastelCardTheme(accentHex: string) {
  const [r, g, b] = hexToRgbTuple(accentHex);
  return {
    accentColor: accentHex || '#0284c7',
    rimDark: darkenHex(accentHex || '#0284c7', 0.72),
    cardBg: `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0.04) 0%, rgba(${r}, ${g}, ${b}, 0.11) 100%)`,
    cardBorderOuter: `rgba(${r}, ${g}, ${b}, 0.34)`,
    cardBorderInner: `rgba(${r}, ${g}, ${b}, 0.18)`
  };
}

export const PolicyMoralAnalysisDashboardView: React.FC<PolicyMoralAnalysisDashboardViewProps> = ({
  onNavigatePage,
  onExportPdf
}) => {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const p = getCurrentUserProfile();
    return Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated());
  });
  const [headerConfig, setHeaderConfig] = useState<AnalysisLandingConfig>({
    ...DEFAULT_ANALYSIS_LANDING_CONFIG
  });
  const [headerDraft, setHeaderDraft] = useState<AnalysisLandingConfig>({
    ...DEFAULT_ANALYSIS_LANDING_CONFIG
  });
  const [isEditingHeader, setIsEditingHeader] = useState<boolean>(false);
  const [isSavingHeader, setIsSavingHeader] = useState<boolean>(false);
  const [headerSaveMessage, setHeaderSaveMessage] = useState<string>('');

  const [topics, setTopics] = useState<MdcCoreTopicRecord[]>([]);
  const [generatedDashboards, setGeneratedDashboards] = useState<GeneratedDashboardRecord[]>([]);
  const [publishedSynergies, setPublishedSynergies] = useState<GeneratedSynergyDashboardRecord[]>([]);

  useEffect(() => {
    const syncAdmin = () => {
      const p = getCurrentUserProfile();
      const adminOk = Boolean(p.isAdmin && p.role === 'admin' && isAdminAuthenticated());
      setIsAdmin(adminOk);
      if (!adminOk) setIsEditingHeader(false);
    };
    const unsubA = onAdminAuthChange(syncAdmin);
    const unsubP = onUserProfileChange(syncAdmin);
    return () => {
      unsubA();
      unsubP();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadHeader = async () => {
      const cfg = await fetchAnalysisLandingConfigFromApi();
      if (!active) return;
      setHeaderConfig(cfg);
      setHeaderDraft(cfg);
    };
    loadHeader();
    const unsubHeader = onAnalysisLandingConfigUpdated((cfg) => {
      if (!active) return;
      if (cfg) {
        setHeaderConfig(cfg);
        setHeaderDraft(cfg);
      } else {
        loadHeader();
      }
    });
    return () => {
      active = false;
      unsubHeader();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadCardsData = async () => {
      const [topicList, dashboards, synergies] = await Promise.all([
        fetchMdcCoreTopicsFromApi(),
        fetchGeneratedDashboardsFromApi(),
        fetchGeneratedSynergyDashboardsFromApi({ publishedOnly: true })
      ]);
      if (!active) return;
      setTopics(topicList);
      setGeneratedDashboards(dashboards);
      setPublishedSynergies(synergies.filter((s) => Boolean(s.dashboardSpec)));
    };
    loadCardsData();
    const unsubTopics = onMdcCoreTopicsUpdated(loadCardsData);
    const unsubDash = onGeneratedDashboardsUpdated(loadCardsData);
    const unsubSyn = onGeneratedSynergyDashboardsUpdated(loadCardsData);
    return () => {
      active = false;
      unsubTopics();
      unsubDash();
      unsubSyn();
    };
  }, []);

  const cards = useMemo<LandingCardItem[]>(() => {
    const topicById = new Map<string, MdcCoreTopicRecord>();
    for (const t of topics) {
      if (t?.id) topicById.set(t.id, t);
    }

    // 1. 4 core cards in exact SYNERGY domain order: ดัชนีคุณธรรม -> ทุนชีวิต -> Moral Credit -> วิทยากรคุณธรรม
    const systemIds = new Set<string>(DEFAULT_SYSTEM_CARD_PRESETS.map((p) => p.domainId));
    const coreCards: LandingCardItem[] = DEFAULT_SYSTEM_CARD_PRESETS.map((preset) => {
      const override = topicById.get(preset.domainId);
      return {
        id: preset.domainId,
        pageId: preset.pageId,
        cardTitle: override?.cardTitle || override?.title || preset.cardTitle,
        cardSubtitle: override?.cardSubtitle || preset.cardSubtitle,
        buttonLabel: override?.title || preset.buttonLabel,
        accentColor: preset.accentColor,
        rimDark: preset.rimDark,
        cardBg: preset.cardBg,
        cardBorderOuter: preset.cardBorderOuter,
        cardBorderInner: preset.cardBorderInner,
        imageUrl: override?.imageUrl || preset.imageUrl,
        iconName: override?.iconName,
        tooltip: override?.description || preset.tooltip
      };
    });

    // 2. All custom topics created in Dataset Hub (1:1 with Synergy domains) + any extra generated/published domains
    const customDomainIds: string[] = [];
    const customSeen = new Set<string>();
    for (const t of topics) {
      if (t?.id && !t.isSystem && !systemIds.has(t.id) && !customSeen.has(t.id)) {
        customSeen.add(t.id);
        customDomainIds.push(t.id);
      }
    }

    const dashboardById = new Map<string, GeneratedDashboardRecord>();
    for (const d of generatedDashboards) {
      if (d?.topicId && d.dashboardSpec && !d.isSystemTopic && !systemIds.has(d.topicId)) {
        dashboardById.set(d.topicId, d);
        if (!customSeen.has(d.topicId)) {
          customSeen.add(d.topicId);
          customDomainIds.push(d.topicId);
        }
      }
    }

    const synergyByDomain = new Map<string, GeneratedSynergyDashboardRecord>();
    for (const s of publishedSynergies) {
      if (s?.domainId && !systemIds.has(s.domainId)) {
        if (!synergyByDomain.has(s.domainId)) synergyByDomain.set(s.domainId, s);
        if (!customSeen.has(s.domainId)) {
          customSeen.add(s.domainId);
          customDomainIds.push(s.domainId);
        }
      }
    }

    // Sort custom topics by orderIndex if present in DB
    customDomainIds.sort((a, b) => {
      const oa = Number(topicById.get(a)?.orderIndex ?? 100);
      const ob = Number(topicById.get(b)?.orderIndex ?? 100);
      return oa - ob;
    });

    const customCards: LandingCardItem[] = customDomainIds.map((domainId) => {
      const t = topicById.get(domainId);
      const d = dashboardById.get(domainId);
      const s = synergyByDomain.get(domainId);
      const accent = t?.color || d?.topicColor || s?.accentColor || '#0284c7';
      const theme = buildPastelCardTheme(accent);
      const fullTitle = t?.title || d?.topicTitle || s?.domainTitle || domainId;
      return {
        id: domainId,
        pageId: `custom-dashboard:${domainId}`,
        cardTitle: t?.cardTitle || fullTitle,
        cardSubtitle: t?.cardSubtitle || '',
        buttonLabel: fullTitle,
        ...theme,
        imageUrl: t?.imageUrl || '',
        iconName: t?.iconName || d?.topicIcon || 'FolderKanban',
        tooltip: t?.description || `เปิดแดชบอร์ดข้อมูล "${fullTitle}"`
      };
    });

    return [...coreCards, ...customCards];
  }, [topics, generatedDashboards, publishedSynergies]);

  const handleSaveHeader = async () => {
    setIsSavingHeader(true);
    setHeaderSaveMessage('');
    try {
      const res = await saveAnalysisLandingConfigToApi({
        titlePrefix: headerDraft.titlePrefix.trim(),
        titleHighlight: headerDraft.titleHighlight.trim(),
        titleSuffix: headerDraft.titleSuffix.trim(),
        subtitle: headerDraft.subtitle.trim(),
        gridColumns: headerDraft.gridColumns,
        gridAlign: headerDraft.gridAlign
      });
      if (!res.ok || !res.config) {
        setHeaderSaveMessage(`❌ บันทึกไม่สำเร็จ: ${res.error || 'กรุณาลองใหม่อีกครั้ง'}`);
        return;
      }
      setHeaderConfig(res.config);
      setHeaderDraft(res.config);
      setIsEditingHeader(false);
    } finally {
      setIsSavingHeader(false);
    }
  };

  return (
    <div className="mdc-baworn-analysis-wrapper">
      <MdcTopSearchBar
        activePillar="moral-analysis"
        onNavigatePillar={onNavigatePage}
        onExportPdf={onExportPdf}
        defaultTitle={`${headerConfig.titlePrefix} ${headerConfig.titleHighlight} ${headerConfig.titleSuffix}`.trim()}
        defaultSubtitle={headerConfig.subtitle}
      />

      <div className="mdc-baworn-canvas-container">
        {/* Soft decorative ambient blobs matching the mockup sky-white feel */}
        <div className="mdc-baworn-ambient-bg" aria-hidden="true" />

        <div className="mdc-baworn-content-inner">
          {/* Header Zone */}
          <header className="mdc-baworn-header-zone">
            <h1 className="mdc-baworn-main-title">
              {headerConfig.titlePrefix ? (
                <span className="mdc-title-navy">{headerConfig.titlePrefix} </span>
              ) : null}
              {headerConfig.titleHighlight ? (
                <span className="mdc-title-orange">{headerConfig.titleHighlight} </span>
              ) : null}
              {headerConfig.titleSuffix ? (
                <span className="mdc-title-navy">{headerConfig.titleSuffix}</span>
              ) : null}
            </h1>
            {headerConfig.subtitle ? (
              <p className="mdc-baworn-sub-title">{headerConfig.subtitle}</p>
            ) : null}

            {/* Admin-only Edit Zone trigger & inline editor */}
            {isAdmin && (
              <div className="mdc-header-edit-controls">
                {!isEditingHeader ? (
                  <button
                    type="button"
                    className="mdc-header-edit-btn"
                    onClick={() => {
                      setHeaderDraft(headerConfig);
                      setHeaderSaveMessage('');
                      setIsEditingHeader(true);
                    }}
                  >
                    <Pencil size={13} />
                    <span>แก้ไขข้อความหัวข้อ</span>
                  </button>
                ) : (
                  <div className="mdc-header-edit-panel">
                    <div className="mdc-header-edit-panel-head">
                      <span>✏️ แก้ไขข้อความหัวข้อด้านบน (บันทึกลงฐานข้อมูล PostgreSQL DB-MDC)</span>
                      <button
                        type="button"
                        className="mdc-header-edit-close"
                        onClick={() => setIsEditingHeader(false)}
                        aria-label="ปิดหน้าต่างแก้ไข"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="mdc-header-edit-grid">
                      <label>
                        <span>คำนำหน้า</span>
                        <input
                          type="text"
                          value={headerDraft.titlePrefix}
                          onChange={(e) => setHeaderDraft((p) => ({ ...p, titlePrefix: e.target.value }))}
                          maxLength={120}
                          placeholder="พลังแห่ง"
                        />
                      </label>
                      <label>
                        <span style={{ color: '#c2410c' }}>คำเน้นสีส้ม</span>
                        <input
                          type="text"
                          value={headerDraft.titleHighlight}
                          onChange={(e) => setHeaderDraft((p) => ({ ...p, titleHighlight: e.target.value }))}
                          maxLength={80}
                          placeholder="‘บวร’"
                        />
                      </label>
                      <label>
                        <span>คำต่อท้าย</span>
                        <input
                          type="text"
                          value={headerDraft.titleSuffix}
                          onChange={(e) => setHeaderDraft((p) => ({ ...p, titleSuffix: e.target.value }))}
                          maxLength={120}
                          placeholder="สร้างชุมชนยั่งยืน"
                        />
                      </label>
                      <label>
                        <span>คำบรรยายรอง</span>
                        <input
                          type="text"
                          value={headerDraft.subtitle}
                          onChange={(e) => setHeaderDraft((p) => ({ ...p, subtitle: e.target.value }))}
                          maxLength={200}
                          placeholder="เมนูหลักระบบข้อมูลชุมชนยั่งยืน"
                        />
                      </label>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        flexWrap: 'wrap',
                        padding: '8px 12px',
                        borderRadius: '10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>จำนวนคอลัมน์:</span>
                        <select
                          value={Math.max(3, Math.min(5, headerDraft.gridColumns || 4))}
                          onChange={(e) =>
                            setHeaderDraft((p) => ({
                              ...p,
                              gridColumns: Math.max(3, Math.min(5, Number(e.target.value) || 4))
                            }))
                          }
                          style={{
                            padding: '5px 10px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                            fontWeight: 700,
                            color: '#0f172a',
                            background: '#ffffff',
                            fontFamily: "'Kanit', sans-serif"
                          }}
                        >
                          {[3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n} คอลัมน์
                            </option>
                          ))}
                        </select>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>Layout:</span>
                        {(
                          [
                            { id: 'left', label: 'Left (ชิดซ้าย)' },
                            { id: 'center', label: 'Center (กึ่งกลาง)' },
                            { id: 'right', label: 'Right (ชิดขวา)' }
                          ] as const
                        ).map((opt) => {
                          const active = headerDraft.gridAlign === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setHeaderDraft((p) => ({ ...p, gridAlign: opt.id }))}
                              style={{
                                padding: '5px 11px',
                                borderRadius: '8px',
                                border: active ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                background: active ? '#e0f2fe' : '#ffffff',
                                color: active ? '#0369a1' : '#475569',
                                fontSize: '12px',
                                fontWeight: active ? 800 : 600,
                                cursor: 'pointer',
                                fontFamily: "'Kanit', sans-serif"
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {headerSaveMessage && (
                      <div className="mdc-header-edit-msg">{headerSaveMessage}</div>
                    )}
                    <div className="mdc-header-edit-actions">
                      <button
                        type="button"
                        className="mdc-header-reset-btn"
                        onClick={() => setHeaderDraft({ ...DEFAULT_ANALYSIS_LANDING_CONFIG })}
                      >
                        <RotateCcw size={13} />
                        <span>คืนค่าเริ่มต้น</span>
                      </button>
                      <button
                        type="button"
                        className="mdc-header-cancel-btn"
                        onClick={() => setIsEditingHeader(false)}
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        className="mdc-header-save-btn"
                        disabled={isSavingHeader}
                        onClick={handleSaveHeader}
                      >
                        <Check size={14} />
                        <span>{isSavingHeader ? 'กำลังบันทึก...' : 'บันทึก'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </header>

          {/* Configurable Wrapping Grid of 3D Pastel Cards */}
          <div
            className="mdc-baworn-cards-grid"
            data-align={headerConfig.gridAlign || 'center'}
            style={{ ['--mdc-grid-cols' as string]: String(Math.max(3, Math.min(5, headerConfig.gridColumns || 4))) }}
          >
            {cards.map((card) => (
              <div
                key={card.id}
                className="mdc-baworn-card-slot"
                onClick={() => onNavigatePage(card.pageId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigatePage(card.pageId);
                  }
                }}
                title={card.tooltip}
              >
                {/* Overhanging 3D Pedestal Illustration */}
                <div className="mdc-baworn-card-artwork">
                  <TopicPedestalArtwork
                    imageUrl={card.imageUrl}
                    iconName={card.iconName}
                    color={card.accentColor}
                    alt={card.cardTitle}
                    size="card"
                  />
                </div>

                {/* Pastel Double-Border Rounded Card Body */}
                <div
                  className="mdc-baworn-card-body"
                  style={{
                    background: card.cardBg,
                    borderColor: card.cardBorderOuter
                  }}
                >
                  <div
                    className="mdc-baworn-card-inner"
                    style={{
                      borderColor: card.cardBorderInner
                    }}
                  >
                    <div className="mdc-baworn-card-title" style={{ color: card.accentColor }}>
                      {card.cardTitle}
                    </div>
                    {card.cardSubtitle ? (
                      <div className="mdc-baworn-card-subtitle">{card.cardSubtitle}</div>
                    ) : null}
                    <button
                      type="button"
                      className="mdc-baworn-card-pill"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigatePage(card.pageId);
                      }}
                      style={{
                        background: `linear-gradient(180deg, ${card.accentColor} 0%, ${card.rimDark} 100%)`,
                        boxShadow: `0 5px 0 ${card.rimDark}, 0 9px 18px rgba(15, 23, 42, 0.18), inset 0 2px 3px rgba(255, 255, 255, 0.42)`
                      }}
                      title={card.tooltip}
                    >
                      <span>{card.buttonLabel}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
