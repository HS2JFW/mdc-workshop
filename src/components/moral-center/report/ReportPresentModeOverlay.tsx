import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Play, X, Maximize2, Minimize2, Scan } from 'lucide-react';
import { getAspectRatioSpec, type ReportDocument } from './reportTypes';
import { computeFullCanvasGridRows, getTemplateThemeSpec } from './reportTemplates';
import {
  ReportPageFooter,
  ThemedKpiRow,
  ThemedReportTable,
  getThemedBadgeStyle,
  getThemedTextBoxStyle
} from './reportThemeRenderer';
import { AnimatedReportChart } from './AnimatedReportChart';

export interface ReportPresentModeOverlayProps {
  document: ReportDocument;
  initialPageIndex?: number;
  onClose: () => void;
}

export function computePresentationScale(params: {
  specWidth: number;
  specHeight: number;
  stageWidth: number;
  stageHeight: number;
  scaleMode: 'fit' | 'actual';
  paddingPx?: number;
  naturalContentHeight?: number;
  availableInnerHeight?: number;
}): {
  stageScale: number;
  contentScale: number;
  wrappedWidth: number;
  wrappedHeight: number;
} {
  const pad = params.paddingPx ?? 48;
  const availW = Math.max(240, params.stageWidth - pad);
  const availH = Math.max(200, params.stageHeight - pad);
  const stageScale =
    params.scaleMode === 'fit'
      ? Math.min(availW / params.specWidth, availH / params.specHeight)
      : 1;

  let contentScale = 1;
  if (
    typeof params.naturalContentHeight === 'number' &&
    typeof params.availableInnerHeight === 'number' &&
    params.availableInnerHeight > 0 &&
    params.naturalContentHeight > params.availableInnerHeight + 2
  ) {
    contentScale = Math.max(
      0.45,
      Math.min(1, params.availableInnerHeight / params.naturalContentHeight)
    );
  }

  return {
    stageScale,
    contentScale,
    wrappedWidth: Math.round(params.specWidth * stageScale),
    wrappedHeight: Math.round(params.specHeight * stageScale)
  };
}

/**
 * โหมดนำเสนอเต็มจอ (Interactive Present Mode) — ล็อกสัดส่วนตรงตามที่เลือก 100%,
 * ปรับขนาด Fit-to-Screen อัตโนมัติ, ย่อเนื้อหาภายในเมื่อสูงเกินกรอบ (แบบ PowerPoint/Canva)
 * และเล่นแอนิเมชันกราฟเคลื่อนไหวไล่จังหวะทุกครั้งที่เปลี่ยนสไลด์
 */
export const ReportPresentModeOverlay: React.FC<ReportPresentModeOverlayProps> = ({
  document: doc,
  initialPageIndex = 0,
  onClose
}) => {
  const [pageIdx, setPageIdx] = useState<number>(initialPageIndex);
  const [replayNonce, setReplayNonce] = useState<number>(1);
  const [scaleMode, setScaleMode] = useState<'fit' | 'actual'>('fit');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? Math.max(360, window.innerHeight - 64) : 720
  }));
  const [contentScale, setContentScale] = useState<number>(1);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slideSheetRef = useRef<HTMLDivElement | null>(null);
  const contentInnerRef = useRef<HTMLDivElement | null>(null);

  const spec = getAspectRatioSpec(doc.aspectRatio);
  const theme = getTemplateThemeSpec(doc.templateId);
  const activePage = doc.pages[pageIdx] || doc.pages[0];

  const { stageScale, wrappedWidth, wrappedHeight } = computePresentationScale({
    specWidth: spec.widthPx,
    specHeight: spec.heightPx,
    stageWidth: stageSize.w,
    stageHeight: stageSize.h,
    scaleMode
  });

  // Measure available stage viewport (Fit-to-Screen)
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const updateStageSize = () => {
      const w = stageEl.clientWidth || window.innerWidth;
      const h = stageEl.clientHeight || Math.max(360, window.innerHeight - 64);
      setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    updateStageSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateStageSize) : null;
    if (ro) ro.observe(stageEl);
    window.addEventListener('resize', updateStageSize);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateStageSize);
    };
  }, []);

  // Measure untransformed natural content height vs locked inner frame height
  // (Uses scrollHeight — never getBoundingClientRect().height — to avoid ResizeObserver loops)
  const updateContentFit = useCallback(() => {
    const sheetEl = slideSheetRef.current;
    const innerEl = contentInnerRef.current;
    if (!sheetEl || !innerEl) return;

    const cs = window.getComputedStyle(sheetEl);
    const padTop = parseFloat(cs.paddingTop) || 0;
    const padBottom = parseFloat(cs.paddingBottom) || 0;
    const availInnerH = Math.max(120, sheetEl.clientHeight - padTop - padBottom);
    const naturalH = innerEl.scrollHeight || 0;

    const nextScale =
      naturalH > availInnerH + 2
        ? Math.max(0.45, Math.min(1, availInnerH / naturalH))
        : 1;

    setContentScale((prev) => (Math.abs(prev - nextScale) > 0.005 ? nextScale : prev));
  }, []);

  useLayoutEffect(() => {
    updateContentFit();
    const raf = window.requestAnimationFrame(updateContentFit);
    const t = window.setTimeout(updateContentFit, 180);

    const innerEl = contentInnerRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && innerEl
        ? new ResizeObserver(() => {
            window.requestAnimationFrame(updateContentFit);
          })
        : null;
    if (ro && innerEl) ro.observe(innerEl);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      if (ro) ro.disconnect();
    };
  }, [activePage?.id, doc.aspectRatio, doc.templateId, replayNonce, updateContentFit]);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      } else {
        await overlayRef.current?.requestFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial/unsupported browser errors
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          // Let browser exit fullscreen first without closing overlay
          return;
        }
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setPageIdx((prev) => {
          const next = Math.min(doc.pages.length - 1, prev + 1);
          if (next !== prev) setReplayNonce((n) => n + 1);
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPageIdx((prev) => {
          const next = Math.max(0, prev - 1);
          if (next !== prev) setReplayNonce((n) => n + 1);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc.pages.length, onClose]);

  if (!activePage) return null;

  return (
    <div
      ref={overlayRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* Top Presenter Bar */}
      <div
        style={{
          padding: '10px 20px',
          background: '#1e293b',
          borderBottom: '1px solid #334155',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
          <Maximize2 size={16} color="#38bdf8" />
          <span style={{ fontSize: '15.5px', fontWeight: 800 }}>{doc.title}</span>
          <span
            style={{
              fontSize: '12px',
              color: '#cbd5e1',
              background: '#0f172a',
              border: '1px solid #334155',
              padding: '3px 10px',
              borderRadius: '999px',
              whiteSpace: 'nowrap'
            }}
          >
            {spec.shortLabel} ({spec.widthPx}×{spec.heightPx}) • {Math.round(stageScale * 100)}% • สไลด์ {pageIdx + 1} / {doc.pages.length}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => {
              setPageIdx((p) => Math.max(0, p - 1));
              setReplayNonce((n) => n + 1);
            }}
            style={{
              padding: '7px 12px',
              borderRadius: '9px',
              border: '1px solid #475569',
              background: pageIdx === 0 ? '#1e293b' : '#334155',
              color: pageIdx === 0 ? '#64748b' : '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: pageIdx === 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontFamily: 'inherit'
            }}
          >
            <ChevronLeft size={15} />
            <span>ก่อนหน้า</span>
          </button>

          <button
            type="button"
            disabled={pageIdx >= doc.pages.length - 1}
            onClick={() => {
              setPageIdx((p) => Math.min(doc.pages.length - 1, p + 1));
              setReplayNonce((n) => n + 1);
            }}
            style={{
              padding: '7px 12px',
              borderRadius: '9px',
              border: '1px solid #475569',
              background: pageIdx >= doc.pages.length - 1 ? '#1e293b' : '#334155',
              color: pageIdx >= doc.pages.length - 1 ? '#64748b' : '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: pageIdx >= doc.pages.length - 1 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontFamily: 'inherit'
            }}
          >
            <span>ถัดไป</span>
            <ChevronRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => setScaleMode((m) => (m === 'fit' ? 'actual' : 'fit'))}
            title={scaleMode === 'fit' ? 'แสดงขนาดจริง 100% (1:1 px)' : 'ปรับขนาดให้พอดีหน้าจออัตโนมัติ'}
            style={{
              padding: '7px 12px',
              borderRadius: '9px',
              border: scaleMode === 'fit' ? '1px solid #38bdf8' : '1px solid #475569',
              background: scaleMode === 'fit' ? 'rgba(56, 189, 248, 0.16)' : '#334155',
              color: scaleMode === 'fit' ? '#bae6fd' : '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            <Scan size={14} />
            <span>{scaleMode === 'fit' ? 'พอดีจอ (Fit)' : 'ขนาดจริง (100%)'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'ออกจากโหมดเต็มหน้าจอ' : 'ขยายเต็มหน้าจอ (Fullscreen)'}
            style={{
              padding: '7px 12px',
              borderRadius: '9px',
              border: '1px solid #475569',
              background: '#334155',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{isFullscreen ? 'ออกเต็มจอ' : 'เต็มหน้าจอ'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReplayNonce((n) => n + 1)}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              border: 'none',
              background: '#0284c7',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontFamily: 'inherit'
            }}
          >
            <Play size={14} />
            <span>เล่นแอนิเมชันซ้ำ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
              }
              onClose();
            }}
            style={{
              padding: '7px 12px',
              borderRadius: '9px',
              border: '1px solid #ef4444',
              background: 'rgba(239, 68, 68, 0.16)',
              color: '#fecaca',
              fontWeight: 800,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontFamily: 'inherit'
            }}
          >
            <X size={15} />
            <span>ออก (Esc)</span>
          </button>
        </div>
      </div>

      {/* Locked Aspect-Ratio Slide Stage */}
      <div
        ref={stageRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          display: 'flex',
          padding: '24px',
          boxSizing: 'border-box'
        }}
      >
        <style>{`
          .mdc-dark-header { color: #ffffff; }
          .mdc-dark-header h1, .mdc-dark-header h2, .mdc-dark-header h3, .mdc-dark-header p, .mdc-dark-header small, .mdc-dark-header li, .mdc-dark-header div { color: inherit; }
        `}</style>

        <div
          style={{
            width: `${wrappedWidth}px`,
            height: `${wrappedHeight}px`,
            position: 'relative',
            margin: 'auto',
            flexShrink: 0
          }}
        >
          <div
            ref={slideSheetRef}
            key={`${activePage.id}-${replayNonce}`}
            style={{
              width: `${spec.widthPx}px`,
              height: `${spec.heightPx}px`,
              overflow: 'hidden',
              background: theme.pageBg,
              borderRadius: '18px',
              border: theme.pageBorder,
              padding: theme.pagePadding,
              paddingTop: `calc(${theme.topAccentHeight}px + 16px)`,
              boxShadow: '0 26px 70px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              position: 'absolute',
              top: 0,
              left: 0,
              transform: `scale(${stageScale})`,
              transformOrigin: 'top left',
              boxSizing: 'border-box',
              fontFamily: theme.bodyFont
            }}
          >
            {/* Top Brand Bar */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: `${theme.topAccentHeight}px`,
                borderTopLeftRadius: '18px',
                borderTopRightRadius: '18px',
                background: theme.topAccentBar,
                zIndex: 2
              }}
            />

            <div
              ref={contentInnerRef}
              style={{
                width: '100%',
                minHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                transform: contentScale < 0.999 ? `scale(${contentScale})` : undefined,
                transformOrigin: 'top center'
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                  gridTemplateRows: computeFullCanvasGridRows(activePage.blocks),
                  gap: theme.gridGap,
                  alignItems: 'stretch'
                }}
              >
                {activePage.blocks.map((block) => (
                  <div
                    key={block.id}
                    style={{
                      gridColumn: `span ${Math.max(3, Math.min(12, block.colSpan || 12))}`,
                      minHeight: block.heightPx ? `${block.heightPx}px` : undefined,
                      height: '100%',
                      minWidth: 0
                    }}
                  >
                    {(block.type === 'header' || block.type === 'text' || block.type === 'callout') && (
                      <div
                        className={block.type === 'header' && theme.headerIsDark ? 'mdc-dark-header' : undefined}
                        style={getThemedTextBoxStyle(block, theme)}
                      >
                        {block.badgeText && (
                          <div style={{ marginBottom: '7px' }}>
                            <span style={getThemedBadgeStyle(block, theme)}>{block.badgeText}</span>
                          </div>
                        )}
                        <div
                          style={{
                            fontFamily:
                              block.textStyle?.fontFamily ||
                              (block.type === 'header' ? theme.headingFont : theme.bodyFont),
                            fontSize: `${block.textStyle?.fontSize || (block.type === 'header' ? 21 : 15)}px`,
                            color:
                              block.textStyle?.color ||
                              (block.type === 'header' ? theme.headerTextColor : '#0f172a'),
                            fontWeight: block.textStyle?.bold ? 700 : 400,
                            fontStyle: block.textStyle?.italic ? 'italic' : 'normal',
                            textDecoration: block.textStyle?.underline ? 'underline' : 'none',
                            textAlign: block.textStyle?.textAlign || 'left',
                            lineHeight: block.type === 'header' ? 1.38 : 1.68
                          }}
                          dangerouslySetInnerHTML={{ __html: block.htmlContent || '' }}
                        />
                      </div>
                    )}

                    {block.type === 'kpi-row' && block.kpis && (
                      <ThemedKpiRow kpis={block.kpis} theme={theme} colSpan={block.colSpan} />
                    )}

                    {block.type === 'chart' && block.chartConfig && (
                      <AnimatedReportChart
                        config={{
                          ...block.chartConfig,
                          animation: {
                            ...block.chartConfig.animation,
                            replayNonce
                          }
                        }}
                        heightPx={block.heightPx ? Math.max(220, block.heightPx) : 380}
                        hideChrome={true}
                        fontFamily={theme.bodyFont}
                        cardBorder={theme.cardBorder}
                        cardRadius={theme.cardRadius}
                        cardShadow={theme.cardShadow}
                      />
                    )}

                    {block.type === 'table' && block.tableData && (
                      <ThemedReportTable tableData={block.tableData} theme={theme} />
                    )}
                  </div>
                ))}
              </div>

              <ReportPageFooter
                doc={doc}
                pageIndex={pageIdx}
                totalPages={doc.pages.length}
                isPresentation={spec.category === 'presentation'}
                theme={theme}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
