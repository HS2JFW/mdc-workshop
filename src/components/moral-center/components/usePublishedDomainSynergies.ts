import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchGeneratedSynergyDashboardsFromApi,
  onGeneratedSynergyDashboardsUpdated,
  type GeneratedSynergyDashboardRecord
} from '../data/aiSynergyDashboardGeneratorService';
import { fetchSynergyInitiativesFromApi } from '../data/dataCleansingService';
import {
  HIDDEN_BUILTIN_MARKER,
  normalizeDomainDimensionId,
  onHierarchicalSynergyChange,
  getHierarchicalDomainConfigs
} from '../data/domainSynergyRegistryService';
import type { SynergyTopicItem } from './MdcTopSynergyMenuBar';

export const PUBLISHED_SYNERGY_PREFIX = 'gen_syn:';

const DOMAIN_BUILTIN_DIMENSION_IDS: Record<string, string[]> = {
  'moral-index': ['responsibility', 'sufficiency', 'honesty', 'publicConsciousness', 'gratitude'],
  'life-capital': ['family', 'talent', 'friend', 'community', 'identity'],
  'moral-credit': ['responsibility', 'sufficiency', 'honesty', 'publicConsciousness', 'gratitude'],
  'moral-lecturers': ['integrity', 'sufficiency', 'discipline', 'gratitude', 'lifecapital']
};

export interface ExtraCustomSynergyDimension {
  id: string;
  title: string;
  color: string;
  topics: SynergyTopicItem[];
}

function recordToMenuItem(
  r: GeneratedSynergyDashboardRecord,
  normalizedDimId: string,
  fallbackIcon?: string | React.ReactNode
): SynergyTopicItem {
  return {
    id: `${PUBLISHED_SYNERGY_PREFIX}${r.initiativeId}`,
    name: r.topicTitle,
    shortLabel: r.topicTitle.replace(/^Synergy\s+/i, '').trim(),
    icon: fallbackIcon,
    externalAgency: r.dashboardSpec?.externalAgencyLabel || 'หน่วยงานภาคี',
    dimensionKey: normalizedDimId,
    dimensionName: r.dimensionTitle || r.domainTitle,
    dimensionColor: r.accentColor || '#059669'
  };
}

export function usePublishedDomainSynergies(
  domainId: string,
  builtInDimensionIdsOverride?: string[]
) {
  const [records, setRecords] = useState<GeneratedSynergyDashboardRecord[]>([]);
  const [suppressedBuiltInIds, setSuppressedBuiltInIds] = useState<Set<string>>(() => new Set());
  const [dimensionTitleMap, setDimensionTitleMap] = useState<Map<string, { title: string; color?: string }>>(
    () => new Map()
  );

  useEffect(() => {
    let mounted = true;

    const refreshDimensionTitlesFromRegistry = () => {
      try {
        const configs = getHierarchicalDomainConfigs();
        const dom = configs.find((d) => d.domainId === domainId);
        const map = new Map<string, { title: string; color?: string }>();
        if (dom) {
          for (const dim of dom.dimensions) {
            map.set(dim.id, { title: dim.title, color: dim.color });
          }
        }
        if (mounted) setDimensionTitleMap(map);
      } catch {
        // ignore storage errors
      }
    };

    const load = async () => {
      refreshDimensionTitlesFromRegistry();
      const [dashList, initRows] = await Promise.all([
        fetchGeneratedSynergyDashboardsFromApi({
          domainId,
          publishedOnly: true
        }).catch(() => [] as GeneratedSynergyDashboardRecord[]),
        fetchSynergyInitiativesFromApi().catch(() => [] as Array<any>)
      ]);

      if (!mounted) return;

      const normalizedDashList = (dashList || [])
        .filter((r) => Boolean(r && r.dashboardSpec))
        .map((r) => ({
          ...r,
          dimensionId: normalizeDomainDimensionId(domainId, r.dimensionId)
        }));

      const suppressed = new Set<string>();
      for (const row of initRows || []) {
        if (!row || !row.id) continue;
        if (row.domainId && row.domainId !== domainId) continue;
        if (row.description === HIDDEN_BUILTIN_MARKER || row.isPublishedToMain === false) {
          suppressed.add(String(row.id));
        }
      }

      setRecords(normalizedDashList);
      setSuppressedBuiltInIds(suppressed);
    };

    load();
    const unsubDash = onGeneratedSynergyDashboardsUpdated(load);
    const unsubHier = onHierarchicalSynergyChange(() => {
      refreshDimensionTitlesFromRegistry();
      load();
    });

    return () => {
      mounted = false;
      unsubDash();
      unsubHier();
    };
  }, [domainId]);

  const byTopicKey = useMemo(() => {
    const map = new Map<string, GeneratedSynergyDashboardRecord>();
    for (const r of records) {
      map.set(`${PUBLISHED_SYNERGY_PREFIX}${r.initiativeId}`, r);
    }
    return map;
  }, [records]);

  const byInitiativeId = useMemo(() => {
    const map = new Map<string, GeneratedSynergyDashboardRecord>();
    for (const r of records) {
      map.set(r.initiativeId, r);
    }
    return map;
  }, [records]);

  const builtInDimSet = useMemo(() => {
    const list = builtInDimensionIdsOverride || DOMAIN_BUILTIN_DIMENSION_IDS[domainId] || [];
    return new Set(list);
  }, [domainId, builtInDimensionIdsOverride]);

  const mergeDimensionTopics = useCallback(
    <T extends SynergyTopicItem>(dimensionId: string, builtInTopics: T[]): SynergyTopicItem[] => {
      const normDimId = normalizeDomainDimensionId(domainId, dimensionId);
      const consumedOverrideIds = new Set<string>();
      const merged: SynergyTopicItem[] = [];

      for (const topic of builtInTopics) {
        const overrideRec = byInitiativeId.get(topic.id);
        if (overrideRec) {
          consumedOverrideIds.add(overrideRec.initiativeId);
          merged.push(recordToMenuItem(overrideRec, normDimId, topic.icon));
          continue;
        }
        if (suppressedBuiltInIds.has(topic.id)) {
          continue;
        }
        merged.push(topic);
      }

      for (const rec of records) {
        if (rec.dimensionId !== normDimId) continue;
        if (consumedOverrideIds.has(rec.initiativeId)) continue;
        merged.push(recordToMenuItem(rec, normDimId));
      }

      return merged;
    },
    [domainId, records, byInitiativeId, suppressedBuiltInIds]
  );

  const extraCustomDimensions = useMemo<ExtraCustomSynergyDimension[]>(() => {
    const grouped = new Map<string, ExtraCustomSynergyDimension>();
    for (const rec of records) {
      const normDimId = rec.dimensionId;
      if (builtInDimSet.has(normDimId)) continue;

      let group = grouped.get(normDimId);
      if (!group) {
        const regMeta = dimensionTitleMap.get(normDimId);
        const fallbackTitle =
          normDimId === 'synergy_topics'
            ? 'หัวข้อ Synergy เพิ่มเติม'
            : regMeta?.title || rec.dimensionTitle || 'หัวข้อ Synergy เพิ่มเติม';
        group = {
          id: normDimId,
          title: fallbackTitle,
          color: regMeta?.color || rec.accentColor || '#059669',
          topics: []
        };
        grouped.set(normDimId, group);
      }
      group.topics.push(recordToMenuItem(rec, normDimId));
    }
    return Array.from(grouped.values());
  }, [records, builtInDimSet, dimensionTitleMap]);

  const toMenuItems = useCallback(
    (filterDimensionIds?: string[]): SynergyTopicItem[] => {
      const normFilters = filterDimensionIds
        ? filterDimensionIds.map((d) => normalizeDomainDimensionId(domainId, d))
        : null;
      const filtered = normFilters
        ? records.filter((r) => normFilters.includes(r.dimensionId))
        : records;
      return filtered.map((r) => recordToMenuItem(r, r.dimensionId));
    },
    [domainId, records]
  );

  return {
    records,
    byTopicKey,
    byInitiativeId,
    suppressedBuiltInIds,
    extraCustomDimensions,
    mergeDimensionTopics,
    toMenuItems
  };
}
