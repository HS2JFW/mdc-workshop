import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Table as TableIcon,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  Download,
  Loader2,
  Layers,
  Network,
  BarChart3,
  HeartHandshake,
  MapPin,
  GraduationCap,
  Coins,
  Activity,
  Award,
  FolderKanban,
  RefreshCw,
  Eye,
  Server,
  HardDrive,
  FileText,
  KeyRound,
  AlertTriangle
} from 'lucide-react';
import {
  MASTER_PAGES_REGISTRY,
  fetchUnifiedTableData,
  fetchLiveDatabaseInventory,
  getTableDatabaseEngine,
  DATABASE_TABLE_DESCRIPTIONS,
  type PageMetaItem,
  type UnifiedTableDataResult,
  type DatabaseEngineType,
  type LiveDatabaseInventory,
  type LiveDatabaseTableInfo
} from '../data/centralDatasetPoolService';
import { downloadStructuredJson } from '../utils/jsonExportUtils';
import { MdcTopSearchBar } from './MdcTopSearchBar';
import {
  useMoralLanguage,
  applyDomLanguageTranslation
} from '../utils/moralLanguageTranslator';

interface AdminDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigatePage?: (pageId: string) => void;
  initialTable?: string;
  initialPageId?: string;
}

export const AdminDatabaseModal: React.FC<AdminDatabaseModalProps> = ({
  isOpen,
  onClose,
  onNavigatePage,
  initialTable,
  initialPageId
}) => {
  const { language } = useMoralLanguage();
  const [activeDomainTab, setActiveDomainTab] = useState<'live_db' | 'platform' | 'synergy' | 'activity' | 'all'>(
    initialPageId || initialTable ? 'platform' : 'live_db'
  );
  const [liveInventory, setLiveInventory] = useState<LiveDatabaseInventory | null>(null);
  const [isLoadingInventory, setIsLoadingInventory] = useState<boolean>(false);
  const [liveDbEngineFilter, setLiveDbEngineFilter] = useState<
    'all' | 'postgres_core' | 'postgres_api_dynamic' | 'sqlite_pms' | 'duckdb' | 'master_dataset'
  >('all');
  const [liveDbSearch, setLiveDbSearch] = useState<string>('');
  const [selectedPageId, setSelectedPageId] = useState<string>(
    initialPageId || MASTER_PAGES_REGISTRY[0].pageId
  );
  const [selectedTableName, setSelectedTableName] = useState<string>(
    initialTable || MASTER_PAGES_REGISTRY[0].relatedTableNames[0]
  );
  const [tableDataResult, setTableDataResult] = useState<UnifiedTableDataResult | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedProvinceFilter, setSelectedProvinceFilter] = useState<string>('all');

  useEffect(() => {
    if (language === 'th') return;
    const timer = setTimeout(() => {
      applyDomLanguageTranslation(language);
    }, 80);
    return () => clearTimeout(timer);
  }, [language, activeDomainTab, selectedTableName]);

  const loadLiveInventory = async () => {
    setIsLoadingInventory(true);
    try {
      const inv = await fetchLiveDatabaseInventory();
      setLiveInventory(inv);
    } catch (err) {
      console.error('Error loading live database inventory:', err);
    } finally {
      setIsLoadingInventory(false);
    }
  };

  // Fetch live database table list whenever the view opens
  useEffect(() => {
    if (isOpen) {
      loadLiveInventory();
    }
  }, [isOpen]);

  // Quick lookup from live inventory by table name
  const liveTableMap = useMemo(() => {
    const map = new Map<string, LiveDatabaseTableInfo>();
    for (const t of liveInventory?.tables || []) {
      map.set(t.name, t);
    }
    return map;
  }, [liveInventory]);

  // Dynamically enrich 'datasets' page card with any live dynamic api_* (or unmapped PG) tables discovered from DB
  const enrichedPagesRegistry: PageMetaItem[] = useMemo(() => {
    const dynamicApiNames = (liveInventory?.tables || [])
      .filter((t) => t.subCategory === 'postgres_api_dynamic')
      .map((t) => t.name);
    if (dynamicApiNames.length === 0) return MASTER_PAGES_REGISTRY;
    return MASTER_PAGES_REGISTRY.map((p) => {
      if (p.pageId !== 'datasets') return p;
      const merged = Array.from(new Set([...p.relatedTableNames, ...dynamicApiNames]));
      return { ...p, relatedTableNames: merged };
    });
  }, [liveInventory]);

  // Filtered live DB tables for the Live Inventory tab
  const filteredLiveTables = useMemo(() => {
    const list = liveInventory?.tables || [];
    const q = liveDbSearch.trim().toLowerCase();
    return list.filter((t) => {
      if (liveDbEngineFilter !== 'all' && t.subCategory !== liveDbEngineFilter) return false;
      if (q) {
        const hay = `${t.name} ${t.displayName} ${t.description} ${t.dbName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [liveInventory, liveDbEngineFilter, liveDbSearch]);

  // Sync initial selection
  useEffect(() => {
    if (initialPageId) {
      setSelectedPageId(initialPageId);
      const foundPage = enrichedPagesRegistry.find((p) => p.pageId === initialPageId);
      if (foundPage) {
        if (foundPage.sectionGroup) {
          setActiveDomainTab(foundPage.sectionGroup);
        }
        if (foundPage.relatedTableNames.length > 0) {
          setSelectedTableName(initialTable || foundPage.relatedTableNames[0]);
        }
      }
    } else if (initialTable) {
      setSelectedTableName(initialTable);
      const foundPage = enrichedPagesRegistry.find((p) => p.relatedTableNames.includes(initialTable));
      if (foundPage) {
        setSelectedPageId(foundPage.pageId);
        if (foundPage.sectionGroup) {
          setActiveDomainTab(foundPage.sectionGroup);
        }
      } else {
        setActiveDomainTab('live_db');
      }
    }
  }, [initialPageId, initialTable, enrichedPagesRegistry]);

  // Load table data when selectedTableName changes
  useEffect(() => {
    let isCancelled = false;
    const load = async () => {
      setIsLoadingData(true);
      setSearchQuery('');
      setSelectedProvinceFilter('all');
      setCurrentPage(1);
      try {
        const res = await fetchUnifiedTableData(selectedTableName);
        if (!isCancelled) {
          setTableDataResult(res);
        }
      } catch (err) {
        console.error('Error fetching table data:', err);
      } finally {
        if (!isCancelled) {
          setIsLoadingData(false);
        }
      }
    };
    if (isOpen && selectedTableName) {
      load();
    }
    return () => {
      isCancelled = true;
    };
  }, [isOpen, selectedTableName]);

  // Check if current table has a province column
  const hasProvinceColumn = useMemo(() => {
    return (
      tableDataResult?.columns.some(
        (c) => c.name.toLowerCase() === 'province' || c.name.toLowerCase() === 'จังหวัด'
      ) ?? false
    );
  }, [tableDataResult]);

  // Filtered and sorted rows
  const processedRows = useMemo(() => {
    if (!tableDataResult || !tableDataResult.rows) return [];
    let rows = [...tableDataResult.rows];

    // Filter by province if selected
    if (hasProvinceColumn && selectedProvinceFilter !== 'all') {
      rows = rows.filter((row) => {
        const provVal = String(row.province || row['จังหวัด'] || '').trim();
        return provVal.toLowerCase().includes(selectedProvinceFilter.toLowerCase());
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      rows = rows.filter((row) =>
        Object.values(row).some((val) =>
          String(val ?? '').toLowerCase().includes(q)
        )
      );
    }

    if (sortCol) {
      rows.sort((a, b) => {
        const valA = a[sortCol];
        const valB = b[sortCol];
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortAsc ? valA - valB : valB - valA;
        }
        return sortAsc
          ? String(valA ?? '').localeCompare(String(valB ?? ''))
          : String(valB ?? '').localeCompare(String(valA ?? ''));
      });
    }

    return rows;
  }, [tableDataResult, selectedProvinceFilter, hasProvinceColumn, searchQuery, sortCol, sortAsc]);

  // Pagination calculation
  const totalRowsCount = processedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRowsCount / rowsPerPage));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return processedRows.slice(start, start + rowsPerPage);
  }, [processedRows, currentPage, rowsPerPage]);

  const handleSelectTable = (pageId: string, tableName: string) => {
    setSelectedPageId(pageId);
    setSelectedTableName(tableName);
  };

  const handleExportCsv = () => {
    if (!tableDataResult || !tableDataResult.rows || tableDataResult.rows.length === 0) return;
    const cols = tableDataResult.columns.map((c) => c.name);
    const csvHeader = cols.join(',');
    const csvRows = tableDataResult.rows.map((row) =>
      cols
        .map((col) => {
          const val = row[col] ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const csvContent = '\uFEFF' + [csvHeader, ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedTableName}_data_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!tableDataResult || !tableDataResult.rows || tableDataResult.rows.length === 0) return;
    const cols = tableDataResult.columns.map((c) => c.name);
    downloadStructuredJson(`${selectedTableName}_data_${new Date().toISOString().split('T')[0]}.json`, {
      datasetName: selectedTableName,
      source: `Admin Master View (${currentTableEngine})`,
      privacyMode: 'full_admin',
      columns: cols,
      records: processedRows,
      extraMeta: { tableName: selectedTableName, engine: currentTableEngine }
    });
  };

  const renderPageIcon = (iconName: string, color = '#0284c7') => {
    const props = { size: 18, color };
    switch (iconName) {
      case 'Database': return <Database {...props} />;
      case 'FileText': return <FileText {...props} />;
      case 'KeyRound': return <KeyRound {...props} />;
      case 'Network': return <Network {...props} />;
      case 'BarChart3': return <BarChart3 {...props} />;
      case 'HeartHandshake': return <HeartHandshake {...props} />;
      case 'MapPin': return <MapPin {...props} />;
      case 'GraduationCap': return <GraduationCap {...props} />;
      case 'Coins': return <Coins {...props} />;
      case 'Activity': return <Activity {...props} />;
      case 'Award': return <Award {...props} />;
      case 'FolderKanban': return <FolderKanban {...props} />;
      default: return <TableIcon {...props} />;
    }
  };

  const activePageMeta = enrichedPagesRegistry.find((p) => p.pageId === selectedPageId);
  const activeLiveTableMeta = liveTableMap.get(selectedTableName) || null;

  const currentTableEngine: DatabaseEngineType = useMemo(() => {
    return tableDataResult?.engine || activeLiveTableMeta?.engine || getTableDatabaseEngine(selectedTableName);
  }, [tableDataResult, activeLiveTableMeta, selectedTableName]);

  const filteredPages = useMemo(() => {
    if (activeDomainTab === 'all') return enrichedPagesRegistry;
    if (activeDomainTab === 'live_db') return [];
    return enrichedPagesRegistry.filter((p) => p.sectionGroup === activeDomainTab);
  }, [activeDomainTab, enrichedPagesRegistry]);

  const renderEngineBadge = (engine: DatabaseEngineType | string, compact = false) => {
    const isPostgres = engine === 'PostgreSQL' || engine.includes('PostgreSQL');
    const isDuckDb = engine === 'DuckDB' || engine.includes('DuckDB');
    const isSqlite = engine === 'SQLite' || engine.includes('SQLite');

    let bg = '#eef2ff';
    let border = '1px solid #c7d2fe';
    let color = '#4338ca';
    let label = 'PostgreSQL 16 (DB-MDC)';
    let icon = '🐘';

    if (isDuckDb) {
      bg = '#fffbeb';
      border = '1px solid #fde68a';
      color = '#b45309';
      label = 'DuckDB (Analytical)';
      icon = '🦆';
    } else if (isSqlite) {
      bg = '#ecfdf5';
      border = '1px solid #a7f3d0';
      color = '#047857';
      label = 'SQLite (Local Edge)';
      icon = '🗄️';
    }

    if (compact) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            backgroundColor: bg,
            color,
            border,
            borderRadius: '6px',
            padding: '1px 6px',
            fontSize: '9.5px',
            fontWeight: 700,
            lineHeight: 1.3
          }}
          title={label}
        >
          <span>{icon}</span>
          <span>{isPostgres ? 'Postgres' : isDuckDb ? 'DuckDB' : 'SQLite'}</span>
        </span>
      );
    }

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          backgroundColor: bg,
          color,
          border,
          borderRadius: '20px',
          padding: '4px 12px',
          fontSize: '12px',
          fontWeight: 700
        }}
      >
        <span>{icon}</span>
        <span>{label}</span>
      </span>
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="admin-db-page-view"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        minHeight: '100%',
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontFamily: "'Kanit', sans-serif"
      }}
    >
      {/* TOP SEARCH BAR (Language Switcher, User Account, Fullscreen Expand Toggle) */}
      <MdcTopSearchBar
        defaultTitle="ฐานข้อมูลและตารางประจำหน้า (Database)"
        defaultSubtitle="PostgreSQL 16 • DuckDB Analytical • SQLite PMS"
        showExpandToggle={true}
        style={{ borderBottom: '1px solid #e2e8f0' }}
        leftContent={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 2px 8px rgba(2, 132, 199, 0.25)'
              }}
            >
              <Database size={17} />
            </div>
            <span
              style={{
                fontSize: '15.5px',
                fontWeight: 800,
                color: '#0f172a',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              ฐานข้อมูลและตารางประจำหน้า (Database)
            </span>
            <span
              style={{
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                border: '1px solid #bfdbfe',
                borderRadius: '999px',
                padding: '2px 10px',
                fontSize: '11px',
                fontWeight: 700
              }}
            >
              Admin Master View
            </span>
          </div>
        }
      />

      {/* PAGE CONTENT */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: '20px clamp(16px, 3vw, 36px) 56px',
          gap: '18px',
          width: '100%',
          boxSizing: 'border-box'
        }}
      >
        {/* SUB-HEADER & QUICK ACTIONS */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '14px 20px',
            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              ตรวจสอบโครงสร้างฐานข้อมูลและชุดข้อมูลสด (PostgreSQL 16 • SQLite PMS • DuckDB)
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              คลิกเลือกการ์ดฐานข้อมูลหรือหน้าในระบบเพื่อดูรายชื่อ Table ที่เกี่ยวข้อง และเรียกดูข้อมูล (Data Records) ด้านล่าง
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={loadLiveInventory}
              disabled={isLoadingInventory}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#ecfdf5',
                color: '#047857',
                border: '1px solid #a7f3d0',
                borderRadius: '10px',
                padding: '8px 14px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: isLoadingInventory ? 'wait' : 'pointer',
                transition: 'all 0.2s',
                fontFamily: "'Kanit', sans-serif"
              }}
              title="ดึงรายชื่อตารางและจำนวนแถวสดจากฐานข้อมูลทั้งหมด"
            >
              <RefreshCw size={14} className={isLoadingInventory ? 'animate-spin' : ''} />
              <span>{isLoadingInventory ? 'กำลังสแกนฐานข้อมูล...' : 'รีเฟรชฐานข้อมูลสด'}</span>
            </button>

            {activePageMeta && onNavigatePage && (
              <button
                type="button"
                onClick={() => {
                  onNavigatePage(activePageMeta.pageId);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '8px 14px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: "'Kanit', sans-serif"
                }}
                title={`ข้ามไปยังหน้า ${activePageMeta.pageTitle}`}
              >
                <ExternalLink size={14} />
                <span>เปิดหน้านี้ในระบบ</span>
              </button>
            )}
          </div>
        </div>

        {/* LIVE DATABASE ENGINE SUMMARY STRIP */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
            gap: '12px'
          }}
        >
          {[
            {
              key: 'all' as const,
              icon: '🗄️',
              label: 'ตารางทั้งหมดในระบบ (Live)',
              count: liveInventory?.counts.total ?? 0,
              sub: 'สแกนสดทุกฐานข้อมูล',
              accent: '#0284c7',
              bg: '#f0f9ff',
              border: '#bae6fd'
            },
            {
              key: 'postgres_core' as const,
              icon: '🐘',
              label: 'PostgreSQL 16 (DB-MDC)',
              count: liveInventory?.counts.postgresCore ?? 0,
              sub:
                (liveInventory?.counts.postgresDynamicApi ?? 0) > 0
                  ? `+ ${liveInventory?.counts.postgresDynamicApi} ตาราง API Dynamic`
                  : 'Core + Synergy + Workshop',
              accent: '#4338ca',
              bg: '#eef2ff',
              border: '#c7d2fe'
            },
            {
              key: 'sqlite_pms' as const,
              icon: '📋',
              label: 'SQLite (PMS Exclusive)',
              count: liveInventory?.counts.sqlitePms ?? 0,
              sub: 'แผนยุทธศาสตร์ / โครงการ / KPI',
              accent: '#047857',
              bg: '#ecfdf5',
              border: '#a7f3d0'
            },
            {
              key: 'duckdb' as const,
              icon: '🦆',
              label: 'DuckDB Analytical',
              count: liveInventory?.counts.duckdb ?? 0,
              sub: 'ดัชนีคุณธรรม + ทุนชีวิต + ภายนอก',
              accent: '#b45309',
              bg: '#fffbeb',
              border: '#fde68a'
            },
            {
              key: 'master_dataset' as const,
              icon: '📚',
              label: 'Master Datasets (MDC)',
              count: liveInventory?.counts.masterDataset ?? 0,
              sub: 'Moral Credit + วิทยากรคุณธรรม',
              accent: '#be185d',
              bg: '#fdf2f8',
              border: '#fbcfe8'
            }
          ].map((card) => {
            const isCardSelected = activeDomainTab === 'live_db' && liveDbEngineFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => {
                  setActiveDomainTab('live_db');
                  setLiveDbEngineFilter(card.key);
                }}
                style={{
                  textAlign: 'left',
                  padding: '14px 16px',
                  borderRadius: '14px',
                  backgroundColor: isCardSelected ? card.bg : '#ffffff',
                  border: isCardSelected ? `1.5px solid ${card.accent}` : '1px solid #e2e8f0',
                  boxShadow: isCardSelected
                    ? `0 4px 14px ${card.border}99`
                    : '0 2px 6px rgba(15, 23, 42, 0.03)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  transition: 'all 0.16s ease',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: card.accent }}>
                    {card.icon} {card.label}
                  </span>
                  <span style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
                    {isLoadingInventory && !liveInventory ? '...' : card.count}
                  </span>
                </div>
                <span style={{ fontSize: '11px', color: '#64748b' }}>{card.sub}</span>
              </button>
            );
          })}
        </div>

        {/* DOMAIN NAVIGATION TABS */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px',
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
            width: 'fit-content',
            maxWidth: '100%',
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            onClick={() => setActiveDomainTab('live_db')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 15px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: activeDomainTab === 'live_db' ? '#059669' : 'transparent',
              color: activeDomainTab === 'live_db' ? '#ffffff' : '#475569',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              boxShadow: activeDomainTab === 'live_db' ? '0 3px 10px rgba(5, 150, 105, 0.28)' : 'none',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            <Server size={14} />
            <span>ตารางจริงทั้งหมดในฐานข้อมูล</span>
            <span
              style={{
                fontSize: '11px',
                padding: '1px 7px',
                borderRadius: '999px',
                backgroundColor: activeDomainTab === 'live_db' ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                color: activeDomainTab === 'live_db' ? '#ffffff' : '#475569'
              }}
            >
              {liveInventory?.counts.total ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDomainTab('platform');
              const firstPlat = enrichedPagesRegistry.find((p) => p.sectionGroup === 'platform');
              if (firstPlat && (!activePageMeta || activePageMeta.sectionGroup !== 'platform')) {
                setSelectedPageId(firstPlat.pageId);
                setSelectedTableName(firstPlat.relatedTableNames[0]);
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 15px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: activeDomainTab === 'platform' ? '#4f46e5' : 'transparent',
              color: activeDomainTab === 'platform' ? '#ffffff' : '#475569',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              boxShadow: activeDomainTab === 'platform' ? '0 3px 10px rgba(79, 70, 229, 0.28)' : 'none',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            <span>⚙️</span>
            <span>คลังข้อมูล, รายงาน & Open API</span>
            <span
              style={{
                fontSize: '11px',
                padding: '1px 7px',
                borderRadius: '999px',
                backgroundColor: activeDomainTab === 'platform' ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                color: activeDomainTab === 'platform' ? '#ffffff' : '#475569'
              }}
            >
              🐘 Postgres
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDomainTab('synergy');
              const firstSynergy = enrichedPagesRegistry.find((p) => p.sectionGroup === 'synergy');
              if (firstSynergy && (!activePageMeta || activePageMeta.sectionGroup !== 'synergy')) {
                setSelectedPageId(firstSynergy.pageId);
                setSelectedTableName(firstSynergy.relatedTableNames[0]);
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 15px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: activeDomainTab === 'synergy' ? '#0284c7' : 'transparent',
              color: activeDomainTab === 'synergy' ? '#ffffff' : '#475569',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              boxShadow: activeDomainTab === 'synergy' ? '0 3px 10px rgba(2, 132, 199, 0.28)' : 'none',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            <span>🌐</span>
            <span>Moral Synergy & ดัชนีคุณธรรม</span>
            <span
              style={{
                fontSize: '11px',
                padding: '1px 7px',
                borderRadius: '999px',
                backgroundColor: activeDomainTab === 'synergy' ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                color: activeDomainTab === 'synergy' ? '#ffffff' : '#475569'
              }}
            >
              🦆 DuckDB
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDomainTab('activity');
              const firstAct = enrichedPagesRegistry.find((p) => p.sectionGroup === 'activity');
              if (firstAct && (!activePageMeta || activePageMeta.sectionGroup !== 'activity')) {
                setSelectedPageId(firstAct.pageId);
                setSelectedTableName(firstAct.relatedTableNames[0]);
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 15px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: activeDomainTab === 'activity' ? '#7c3aed' : 'transparent',
              color: activeDomainTab === 'activity' ? '#ffffff' : '#475569',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              boxShadow: activeDomainTab === 'activity' ? '0 3px 10px rgba(124, 58, 237, 0.28)' : 'none',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            <span>🏆</span>
            <span>กิจกรรม 4 ภูมิภาค & PMS</span>
            <span
              style={{
                fontSize: '11px',
                padding: '1px 7px',
                borderRadius: '999px',
                backgroundColor: activeDomainTab === 'activity' ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                color: activeDomainTab === 'activity' ? '#ffffff' : '#475569'
              }}
            >
              🐘 + 🗄️
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDomainTab('all')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: activeDomainTab === 'all' ? '#334155' : 'transparent',
              color: activeDomainTab === 'all' ? '#ffffff' : '#475569',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            <span>📑 ทุกหน้าระบบ ({enrichedPagesRegistry.length})</span>
          </button>
        </div>

        {/* SECTION 1A: LIVE DATABASE INVENTORY TABLE LIST */}
        {activeDomainTab === 'live_db' ? (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <HardDrive size={18} color="#059669" />
                <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                  รายชื่อตารางทั้งหมดในฐานข้อมูลปัจจุบัน ({filteredLiveTables.length} / {liveInventory?.counts.total ?? 0} ตาราง)
                </span>
                {liveInventory?.fetchedAt && (
                  <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                    • อัปเดตล่าสุด {new Date(liveInventory.fetchedAt).toLocaleTimeString('th-TH')}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {(liveInventory?.counts.postgresDynamicApi ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLiveDbEngineFilter(
                        liveDbEngineFilter === 'postgres_api_dynamic' ? 'all' : 'postgres_api_dynamic'
                      )
                    }
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border:
                        liveDbEngineFilter === 'postgres_api_dynamic'
                          ? '1.5px solid #0284c7'
                          : '1px solid #bae6fd',
                      backgroundColor:
                        liveDbEngineFilter === 'postgres_api_dynamic'
                          ? '#e0f2fe'
                          : '#f0f9ff',
                      color: '#0369a1',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: "'Kanit', sans-serif"
                    }}
                  >
                    🔌 ตาราง API Dynamic ({liveInventory?.counts.postgresDynamicApi})
                  </button>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '6px 12px'
                  }}
                >
                  <Search size={14} color="#64748b" />
                  <input
                    type="text"
                    value={liveDbSearch}
                    onChange={(e) => setLiveDbSearch(e.target.value)}
                    placeholder="ค้นหาชื่อตาราง หรือคำอธิบาย..."
                    style={{
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: '#0f172a',
                      fontSize: '12.5px',
                      width: '220px',
                      fontFamily: 'inherit'
                    }}
                  />
                  {liveDbSearch && (
                    <button
                      type="button"
                      onClick={() => setLiveDbSearch('')}
                      style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0 }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {isLoadingInventory && !liveInventory ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
                <Loader2 size={24} className="animate-spin" color="#0284c7" style={{ marginBottom: '8px' }} />
                <div>กำลังตรวจสอบรายชื่อตารางทั้งหมดจาก PostgreSQL, SQLite และ DuckDB...</div>
              </div>
            ) : (
              <div
                style={{
                  maxHeight: '340px',
                  overflowY: 'auto',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                  gap: '10px',
                  paddingRight: '4px'
                }}
              >
                {filteredLiveTables.map((tbl) => {
                  const isSelected = tbl.name === selectedTableName;
                  const primaryPageId = tbl.linkedPageIds[0] || 'datasets';
                  return (
                    <button
                      key={tbl.name}
                      type="button"
                      onClick={() => handleSelectTable(primaryPageId, tbl.name)}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        backgroundColor: isSelected ? '#f0f9ff' : '#f8fafc',
                        border: isSelected ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                        boxShadow: isSelected ? '0 4px 12px rgba(2, 132, 199, 0.12)' : 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                        transition: 'all 0.14s ease',
                        fontFamily: "'Kanit', sans-serif"
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span
                          style={{
                            fontSize: '12.5px',
                            fontWeight: 800,
                            fontFamily: 'monospace',
                            color: isSelected ? '#0369a1' : '#0f172a',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                          title={tbl.name}
                        >
                          {tbl.name}
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                          {tbl.subCategory === 'postgres_api_dynamic' && (
                            <span
                              style={{
                                fontSize: '9.5px',
                                fontWeight: 800,
                                padding: '1px 6px',
                                borderRadius: '6px',
                                backgroundColor: '#e0f2fe',
                                color: '#0369a1',
                                border: '1px solid #bae6fd'
                              }}
                            >
                              API Dynamic
                            </span>
                          )}
                          {renderEngineBadge(tbl.engine, true)}
                        </div>
                      </div>

                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', lineHeight: 1.3 }}>
                        {tbl.displayName}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', lineHeight: 1.35 }}>
                        {tbl.description}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          marginTop: '3px',
                          paddingTop: '6px',
                          borderTop: '1px solid #e2e8f0',
                          fontSize: '11px',
                          color: '#64748b'
                        }}
                      >
                        <span>
                          <strong style={{ color: '#0f172a' }}>{tbl.rowCount.toLocaleString()}</strong> แถว •{' '}
                          <strong style={{ color: '#0f172a' }}>{tbl.columnCount}</strong> คอลัมน์
                        </span>
                        <span style={{ color: '#0284c7', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Eye size={12} />
                          <span>ดูข้อมูล</span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* SECTION 1B: PAGE CARDS GRID */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={18} color="#0284c7" />
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                  {activeDomainTab === 'platform'
                    ? 'หมวดหมู่ คลังข้อมูล, Synergy Hub, รายงาน & Agency Open API (PostgreSQL 16 DB-MDC)'
                    : activeDomainTab === 'synergy'
                    ? 'หมวดหมู่ Moral Synergy (ยุทธศาสตร์ 20 ปี, ดัชนีคุณธรรม, ทุนชีวิต & Master Datasets)'
                    : activeDomainTab === 'activity'
                    ? 'หมวดหมู่ กิจกรรมเชิงพื้นที่ 4 ภูมิภาค & PMS (PostgreSQL 16 + SQLite PMS)'
                    : `หน้าระบบทั้งหมด (${enrichedPagesRegistry.length} Pages)`}{' '}
                  ({filteredPages.length} Pages แสดงผล)
                </span>
              </div>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                * คลิกที่ชื่อ Table ภายในการ์ด เพื่อแสดงชุดข้อมูลด้านล่าง
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(295px, 1fr))',
                gap: '14px'
              }}
            >
              {filteredPages.map((page) => {
                const isPageActive = page.pageId === selectedPageId;
                return (
                  <div
                    key={page.pageId}
                    style={{
                      backgroundColor: isPageActive ? '#f0f9ff' : '#ffffff',
                      borderRadius: '16px',
                      border: isPageActive ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      transition: 'all 0.2s',
                      boxShadow: isPageActive
                        ? '0 6px 18px rgba(2, 132, 199, 0.14)'
                        : '0 2px 8px rgba(15, 23, 42, 0.03)'
                    }}
                  >
                    {/* Card Top: Icon & Title */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            backgroundColor: isPageActive ? '#e0f2fe' : '#f1f5f9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {renderPageIcon(page.iconName, isPageActive ? '#0284c7' : '#334155')}
                        </div>
                        <div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: isPageActive ? '#0369a1' : '#0f172a' }}>
                            {page.pageTitle}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '11px',
                                color:
                                  page.sectionGroup === 'platform'
                                    ? '#4338ca'
                                    : page.sectionGroup === 'synergy'
                                    ? '#0369a1'
                                    : '#6d28d9',
                                backgroundColor:
                                  page.sectionGroup === 'platform'
                                    ? '#eef2ff'
                                    : page.sectionGroup === 'synergy'
                                    ? '#e0f2fe'
                                    : '#f5f3ff',
                                border:
                                  page.sectionGroup === 'platform'
                                    ? '1px solid #c7d2fe'
                                    : page.sectionGroup === 'synergy'
                                    ? '1px solid #bae6fd'
                                    : '1px solid #ddd6fe',
                                padding: '1px 7px',
                                borderRadius: '6px',
                                fontWeight: 600
                              }}
                            >
                              {page.sectionGroup === 'platform'
                                ? 'ระบบกลาง'
                                : page.sectionGroup === 'synergy'
                                ? 'Synergy'
                                : 'กิจกรรม/PMS'}
                            </span>
                            <span
                              style={{
                                fontSize: '11px',
                                color: '#475569',
                                backgroundColor: '#f1f5f9',
                                padding: '1px 7px',
                                borderRadius: '6px'
                              }}
                            >
                              {page.category}
                            </span>
                          </div>
                        </div>
                      </div>

                      {onNavigatePage && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigatePage(page.pageId);
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                            padding: '4px'
                          }}
                          title={`เปิดหน้า ${page.pageTitle}`}
                        >
                          <ExternalLink size={15} />
                        </button>
                      )}
                    </div>

                    <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4, minHeight: '32px' }}>
                      {page.description}
                    </div>

                    {/* Table Pills inside Card */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                        ตารางที่ผูกไว้ ({page.relatedTableNames.length}):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {page.relatedTableNames.map((tbl) => {
                          const isTableActive = tbl === selectedTableName;
                          const liveInfo = liveTableMap.get(tbl);
                          const tblEngine = liveInfo?.engine || getTableDatabaseEngine(tbl);
                          return (
                            <button
                              key={tbl}
                              type="button"
                              onClick={() => handleSelectTable(page.pageId, tbl)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                backgroundColor: isTableActive ? '#0284c7' : '#f1f5f9',
                                color: isTableActive ? '#ffffff' : '#334155',
                                border: isTableActive ? '1px solid #0284c7' : '1px solid #cbd5e1',
                                borderRadius: '8px',
                                padding: '4px 8px',
                                fontSize: '11px',
                                fontFamily: 'monospace',
                                cursor: 'pointer',
                                transition: 'all 0.15s'
                              }}
                              title={`คลิกเพื่อดูชุดข้อมูลของตาราง ${tbl} (${tblEngine})${liveInfo ? ` • ${liveInfo.rowCount.toLocaleString()} แถว` : ''}`}
                            >
                              <TableIcon size={11} />
                              <span>{tbl}</span>
                              {liveInfo !== undefined && (
                                <span style={{ fontSize: '10px', opacity: 0.88, fontFamily: "'Kanit', sans-serif" }}>
                                  ({liveInfo.rowCount.toLocaleString()})
                                </span>
                              )}
                              {renderEngineBadge(tblEngine, true)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================
            SECTION 2: SUMMARY DASHBOARD CARD & DATA RECORDS VIEWER
        =================================================================== */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '18px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px'
          }}
        >
          {/* SUMMARY DASHBOARD CARD */}
          <div
            style={{
              background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
              borderRadius: '14px',
              border: '1px solid #bfdbfe',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            {/* Header Row: Domain badge, Table Name, Engine Badge & Action Buttons */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px',
                borderBottom: '1px solid #dbeafe',
                paddingBottom: '14px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background:
                      activePageMeta?.sectionGroup === 'platform'
                        ? 'linear-gradient(135deg, #4f46e5, #6366f1)'
                        : activePageMeta?.sectionGroup === 'synergy'
                        ? 'linear-gradient(135deg, #0284c7, #2563eb)'
                        : 'linear-gradient(135deg, #7c3aed, #9333ea)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.22)'
                  }}
                >
                  {activePageMeta ? renderPageIcon(activePageMeta.iconName, '#ffffff') : <TableIcon size={20} color="#ffffff" />}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 9px',
                        borderRadius: '6px',
                        backgroundColor:
                          activePageMeta?.sectionGroup === 'platform'
                            ? '#eef2ff'
                            : activePageMeta?.sectionGroup === 'synergy'
                            ? '#e0f2fe'
                            : '#f5f3ff',
                        color:
                          activePageMeta?.sectionGroup === 'platform'
                            ? '#4338ca'
                            : activePageMeta?.sectionGroup === 'synergy'
                            ? '#0369a1'
                            : '#6d28d9',
                        border: `1px solid ${
                          activePageMeta?.sectionGroup === 'platform'
                            ? '#c7d2fe'
                            : activePageMeta?.sectionGroup === 'synergy'
                            ? '#bae6fd'
                            : '#ddd6fe'
                        }`
                      }}
                    >
                      {activePageMeta?.sectionGroup === 'platform'
                        ? '⚙️ ระบบกลาง & Synergy Hub'
                        : activePageMeta?.sectionGroup === 'synergy'
                        ? '🌐 Moral Synergy'
                        : '🏆 กิจกรรม & PMS'}
                    </span>
                    <span style={{ fontSize: '13px', color: '#475569', fontWeight: 500 }}>
                      • {activeLiveTableMeta?.displayName || DATABASE_TABLE_DESCRIPTIONS[selectedTableName]?.displayName || activePageMeta?.pageTitle}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>
                      {selectedTableName}
                    </h3>
                    {renderEngineBadge(currentTableEngine)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={!tableDataResult || !tableDataResult.rows || tableDataResult.rows.length === 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: tableDataResult?.rows?.length ? 'pointer' : 'not-allowed',
                    opacity: tableDataResult?.rows?.length ? 1 : 0.5,
                    transition: 'all 0.15s',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                  title="ดาวน์โหลดข้อมูลตารางนี้เป็นไฟล์ CSV"
                >
                  <Download size={14} />
                  <span>ดาวน์โหลด CSV ({processedRows.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={!tableDataResult || !tableDataResult.rows || tableDataResult.rows.length === 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#f5f3ff',
                    color: '#6d28d9',
                    border: '1px solid #ddd6fe',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: tableDataResult?.rows?.length ? 'pointer' : 'not-allowed',
                    opacity: tableDataResult?.rows?.length ? 1 : 0.5,
                    transition: 'all 0.15s',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                  title="ดาวน์โหลดข้อมูลตารางนี้เป็นไฟล์ JSON (UTF-8)"
                >
                  <Download size={14} />
                  <span>ดาวน์โหลด JSON ({processedRows.length})</span>
                </button>

                {activePageMeta && onNavigatePage && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigatePage(activePageMeta.pageId);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      border: '1px solid #bfdbfe',
                      borderRadius: '10px',
                      padding: '8px 14px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      fontFamily: "'Kanit', sans-serif"
                    }}
                    title={`เปิดไปยังหน้า ${activePageMeta.pageTitle}`}
                  >
                    <ExternalLink size={14} />
                    <span>ไปยังหน้านี้ในระบบ</span>
                  </button>
                )}
              </div>
            </div>

            {/* Metrics Summary Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                gap: '12px'
              }}
            >
              {/* Metric 1: Total Records */}
              <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>📊 จำนวนแถวข้อมูล (Total Records)</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                  {tableDataResult ? `${tableDataResult.totalRows.toLocaleString()} แถว` : 'กำลังโหลด...'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                  {searchQuery ? `กรองพบ ${processedRows.length} แถว` : 'ข้อมูลพร้อมใช้งาน'}
                </div>
              </div>

              {/* Metric 2: Column Fields */}
              <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>📋 โครงสร้างคอลัมน์ (Schema Fields)</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                  {tableDataResult ? `${tableDataResult.columns.length} คอลัมน์` : '-'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tableDataResult?.columns.slice(0, 3).map((c) => c.name).join(', ')}
                  {tableDataResult && tableDataResult.columns.length > 3 ? '...' : ''}
                </div>
              </div>

              {/* Metric 3: Storage Engine */}
              <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>🗄️ ฐานข้อมูลจัดเก็บ (Engine)</div>
                <div
                  style={{
                    fontSize: '15px',
                    fontWeight: 700,
                    color:
                      currentTableEngine === 'PostgreSQL'
                        ? '#4338ca'
                        : currentTableEngine === 'DuckDB'
                        ? '#b45309'
                        : '#047857',
                    marginTop: '6px'
                  }}
                >
                  {currentTableEngine === 'PostgreSQL'
                    ? '🐘 PostgreSQL 16 (DB-MDC)'
                    : currentTableEngine === 'DuckDB'
                    ? '🦆 DuckDB In-Memory'
                    : '🗄️ SQLite Local Edge'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                  {currentTableEngine === 'PostgreSQL'
                    ? 'Dual-Engine Server Database'
                    : currentTableEngine === 'DuckDB'
                    ? 'High-Speed Analytic DB'
                    : 'Embedded Local Database'}
                </div>
              </div>

              {/* Metric 4: Connection & Sync Status */}
              <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>⚡ สถานะการเชื่อมต่อ (Sync Status)</div>
                {tableDataResult?.error ? (
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#dc2626', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={14} color="#dc2626" />
                    <span>ไม่พบตาราง / เชื่อมต่อไม่ได้</span>
                  </div>
                ) : (
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#059669', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 0 3px #d1fae5' }} />
                    <span>เชื่อมต่อสมบูรณ์ (Online)</span>
                  </div>
                )}
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tableDataResult?.error ||
                    activeLiveTableMeta?.description ||
                    DATABASE_TABLE_DESCRIPTIONS[selectedTableName]?.description ||
                    activePageMeta?.description}
                </div>
              </div>
            </div>
          </div>

          {/* Table Viewer Header: Search & Record Filter Controls */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              borderBottom: '1px solid #e2e8f0',
              paddingBottom: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>
                รายการข้อมูลในตาราง{' '}
                <code
                  style={{
                    color: '#0369a1',
                    backgroundColor: '#f0f9ff',
                    padding: '2px 7px',
                    borderRadius: '6px',
                    border: '1px solid #bae6fd'
                  }}
                >
                  {selectedTableName}
                </code>
              </span>
              <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                ({processedRows.length} รายการที่กำลังแสดงผล)
              </span>
            </div>

            {/* Action Controls: Province Filter, Search & CSV/JSON Export */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {hasProvinceColumn && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '4px 10px'
                  }}
                >
                  <MapPin size={13} color="#0284c7" />
                  <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>จังหวัด:</span>
                  <select
                    value={selectedProvinceFilter}
                    onChange={(e) => {
                      setSelectedProvinceFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    style={{
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      outline: 'none',
                      cursor: 'pointer',
                      fontFamily: "'Kanit', sans-serif"
                    }}
                  >
                    <option value="all">📍 ทุกจังหวัด (ทั้งหมด)</option>
                    <option value="พระนครศรีอยุธยา">🏛️ พระนครศรีอยุธยา</option>
                    <option value="เชียงราย">🏔️ เชียงราย</option>
                    <option value="อุดรธานี">🌸 อุดรธานี</option>
                    <option value="สุราษฎร์ธานี">🌊 สุราษฎร์ธานี</option>
                  </select>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '6px 12px'
                }}
              >
                <Search size={14} color="#64748b" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหาข้อมูลในตาราง..."
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#0f172a',
                    fontSize: '12.5px',
                    width: '190px',
                    fontFamily: 'inherit'
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!tableDataResult || tableDataResult.rows.length === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '7px 13px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: !tableDataResult || tableDataResult.rows.length === 0 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s',
                  fontFamily: "'Kanit', sans-serif"
                }}
                title="ดาวน์โหลดชุดข้อมูลเป็น CSV"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                disabled={!tableDataResult || tableDataResult.rows.length === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#f5f3ff',
                  color: '#6d28d9',
                  border: '1px solid #ddd6fe',
                  borderRadius: '10px',
                  padding: '7px 13px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: !tableDataResult || tableDataResult.rows.length === 0 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s',
                  fontFamily: "'Kanit', sans-serif"
                }}
                title="ดาวน์โหลดชุดข้อมูลเป็น JSON (UTF-8)"
              >
                <Download size={14} />
                <span>Export JSON</span>
              </button>
            </div>
          </div>

          {/* Table Content Grid */}
          <div
            style={{
              position: 'relative',
              maxHeight: '460px',
              overflowX: 'auto',
              overflowY: 'auto',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff'
            }}
          >
            {isLoadingData ? (
              <div
                style={{
                  padding: '60px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  color: '#64748b'
                }}
              >
                <Loader2 size={30} className="animate-spin" color="#0284c7" />
                <span style={{ fontSize: '13.5px' }}>กำลังดึงชุดข้อมูลจากฐานข้อมูล...</span>
              </div>
            ) : !tableDataResult || paginatedRows.length === 0 ? (
              <div
                style={{
                  padding: '60px 20px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '14px'
                }}
              >
                {searchQuery ? 'ไม่พบข้อมูลที่ตรงกับคำค้นหา' : 'ไม่มีข้อมูลในตารางนี้'}
              </div>
            ) : (
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '12.5px',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                <thead
                  style={{
                    position: 'sticky',
                    top: 0,
                    backgroundColor: '#f8fafc',
                    zIndex: 10,
                    boxShadow: '0 1px 0 #e2e8f0'
                  }}
                >
                  <tr>
                    <th
                      style={{
                        padding: '11px 14px',
                        textAlign: 'left',
                        color: '#475569',
                        fontWeight: 700,
                        borderBottom: '1px solid #e2e8f0',
                        width: '45px'
                      }}
                    >
                      #
                    </th>
                    {tableDataResult.columns.map((col) => (
                      <th
                        key={col.name}
                        onClick={() => {
                          if (sortCol === col.name) {
                            setSortAsc(!sortAsc);
                          } else {
                            setSortCol(col.name);
                            setSortAsc(true);
                          }
                        }}
                        style={{
                          padding: '11px 14px',
                          textAlign: 'left',
                          color: sortCol === col.name ? '#0284c7' : '#334155',
                          fontWeight: 700,
                          borderBottom: '1px solid #e2e8f0',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <span>{col.name}</span>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 500 }}>({col.type})</span>
                          {sortCol === col.name && (
                            <span style={{ fontSize: '11px' }}>{sortAsc ? '▲' : '▼'}</span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.map((row, rowIdx) => {
                    const absoluteIndex = (currentPage - 1) * rowsPerPage + rowIdx + 1;
                    const baseRowBg = rowIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
                    return (
                      <tr
                        key={rowIdx}
                        style={{
                          backgroundColor: baseRowBg,
                          transition: 'background-color 0.1s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#f0f9ff';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = baseRowBg;
                        }}
                      >
                        <td
                          style={{
                            padding: '10px 14px',
                            color: '#64748b',
                            fontSize: '11.5px',
                            borderBottom: '1px solid #f1f5f9'
                          }}
                        >
                          {absoluteIndex}
                        </td>
                        {tableDataResult.columns.map((col) => {
                          const val = row[col.name];
                          const isProvinceCol = col.name.toLowerCase() === 'province' || col.name.toLowerCase() === 'จังหวัด';

                          if (isProvinceCol && val) {
                            const pStr = String(val).trim();
                            let bg = '#f1f5f9';
                            let textCol = '#334155';
                            let border = '1px solid #cbd5e1';
                            let pIcon = '📍';

                            if (pStr.includes('อยุธยา')) {
                              bg = '#fffbeb';
                              textCol = '#b45309';
                              border = '1px solid #fde68a';
                              pIcon = '🏛️';
                            } else if (pStr.includes('เชียงราย')) {
                              bg = '#ecfdf5';
                              textCol = '#047857';
                              border = '1px solid #a7f3d0';
                              pIcon = '🏔️';
                            } else if (pStr.includes('อุดร')) {
                              bg = '#f5f3ff';
                              textCol = '#6d28d9';
                              border = '1px solid #ddd6fe';
                              pIcon = '🌸';
                            } else if (pStr.includes('สุราษฎร์')) {
                              bg = '#f0f9ff';
                              textCol = '#0369a1';
                              border = '1px solid #bae6fd';
                              pIcon = '🌊';
                            }

                            return (
                              <td
                                key={col.name}
                                style={{
                                  padding: '10px 14px',
                                  borderBottom: '1px solid #f1f5f9',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    backgroundColor: bg,
                                    color: textCol,
                                    border,
                                    borderRadius: '6px',
                                    padding: '2px 8px',
                                    fontSize: '11.5px',
                                    fontWeight: 700
                                  }}
                                >
                                  <span>{pIcon}</span>
                                  <span>{pStr}</span>
                                </span>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={col.name}
                              style={{
                                padding: '10px 14px',
                                color: '#1e293b',
                                borderBottom: '1px solid #f1f5f9',
                                whiteSpace: 'nowrap',
                                maxWidth: '320px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                              title={String(val ?? '')}
                            >
                              {val !== null && val !== undefined ? String(val) : '-'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* ===================================================================
              PAGINATION & NAVIGATOR TOOLBAR
          =================================================================== */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              paddingTop: '4px'
            }}
          >
            {/* Left: Rows Per Page & Record Range */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '13px', color: '#475569' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>แสดงแถว:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '4px 8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    outline: 'none',
                    cursor: 'pointer',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <span>
                แสดง {totalRowsCount === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} -{' '}
                {Math.min(currentPage * rowsPerPage, totalRowsCount)} จากทั้งหมด{' '}
                <strong style={{ color: '#0f172a' }}>{totalRowsCount}</strong> รายการ
              </span>
            </div>

            {/* Right: Page Navigation Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage <= 1}
                style={{
                  backgroundColor: '#ffffff',
                  color: currentPage <= 1 ? '#cbd5e1' : '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 9px',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
                title="หน้าแรก"
              >
                <ChevronsLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                style={{
                  backgroundColor: '#ffffff',
                  color: currentPage <= 1 ? '#cbd5e1' : '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 9px',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
                title="หน้าก่อนหน้า"
              >
                <ChevronLeft size={16} />
              </button>

              {/* Page Number indicator */}
              <span
                style={{
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  borderRadius: '8px',
                  padding: '5px 12px',
                  fontSize: '12.5px',
                  fontWeight: 700
                }}
              >
                หน้า {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                style={{
                  backgroundColor: '#ffffff',
                  color: currentPage >= totalPages ? '#cbd5e1' : '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 9px',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
                title="หน้าถัดไป"
              >
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage >= totalPages}
                style={{
                  backgroundColor: '#ffffff',
                  color: currentPage >= totalPages ? '#cbd5e1' : '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 9px',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
                title="หน้าสุดท้าย"
              >
                <ChevronsRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
