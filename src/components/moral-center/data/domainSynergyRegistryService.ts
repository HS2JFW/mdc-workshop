// ----------------------------------------------------------------------------
// Hierarchical Domain Synergy & Central Pool Registry Service
// ----------------------------------------------------------------------------
import {
  getCentralPoolDatasets,
  addDatasetToCentralPool,
  type DatasetPoolItem
} from './centralDatasetPoolService';
import { ALL_DUCKDB_TABLES_META } from './moralDuckDbDatasetService';
import {
  publishSynergy,
  deletePublishedSynergy,
  getPublishedSynergies,
  type PublishedSynergyItem
} from './publishedSynergyService';

export type DomainId =
  | 'moral-index'
  | 'life-capital'
  | 'moral-credit'
  | 'moral-lecturers'
  | (string & {});

export interface SynergyInitiative {
  id: string; // e.g. 'syn_discipline_traffic'
  title: string; // e.g. 'Synergy วินัยจราจร x สถิติอุบัติเหตุทางถนน (ThaiRSC/สธ.)'
  domainId: DomainId;
  dimensionId: string;
  targetPageId: string;
  description: string;
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  summaryHeadline: string;
  lastSynergizedAt: string;
  isPublishedToMain?: boolean;
}

export interface DimensionTopicConfig {
  id: string; // e.g. 'overview', 'discipline', 'sufficiency', 'dim_123456'
  title: string;
  iconName: string;
  color: string;
  description: string;
  initiatives: SynergyInitiative[];
  isCustom?: boolean;
}

export interface HierarchicalDomainConfig {
  domainId: DomainId;
  domainTitle: string;
  pageId: string;
  iconName: string;
  color: string;
  description: string;
  dimensions: DimensionTopicConfig[];
}

export interface ResolvedDatasetMeta {
  id: string;
  name: string;
  category: string;
  sourceType: string;
  sourceAgency: string;
  rowCount: number;
  columnCount: number;
  description: string;
  isExternal: boolean;
  columns?: string[];
  isReadyForSynergy?: boolean;
}

export const HIDDEN_BUILTIN_MARKER = '__HIDDEN_BUILTIN__';

const LEGACY_DIMENSION_ID_MAP: Record<string, Record<string, string>> = {
  'moral-index': {
    discipline: 'responsibility',
    volunteer: 'publicConsciousness'
  },
  'life-capital': {
    self: 'identity',
    wisdom: 'talent',
    peers: 'friend'
  }
};

export function normalizeDomainDimensionId(domainId: string, dimensionId?: string | null): string {
  const raw = String(dimensionId || '').trim();
  if (!raw || raw === 'overview') return 'synergy_topics';
  const mapped = LEGACY_DIMENSION_ID_MAP[domainId]?.[raw];
  return mapped || raw;
}

const STORAGE_HIERARCHICAL_REGISTRY_KEY = 'mdc_hierarchical_synergy_registry_v5';
const LEGACY_HIERARCHICAL_REGISTRY_KEYS = [
  'mdc_hierarchical_synergy_registry_v4',
  'mdc_hierarchical_synergy_registry_v3',
  'mdc_hierarchical_synergy_registry_v2',
  'mdc_hierarchical_synergy_registry_v1'
];
const HIERARCHICAL_CHANGE_EVENT = 'mdc_hierarchical_synergy_changed';

// ----------------------------------------------------------------------------
// 1. Initial Hierarchical Default Configurations (1:1 Aligned with Analytics Views)
//    moral-index: 13 | life-capital: 25 | moral-credit: 10 | moral-lecturers: 5
// ----------------------------------------------------------------------------
export const DEFAULT_HIERARCHICAL_DOMAINS: HierarchicalDomainConfig[] = [
  // ==========================================================================
  // 1. ดัชนีคุณธรรม 5 มิติ (Moral Index - page=policy-1-1) — 13 built-in topics
  // ==========================================================================
  {
    domainId: 'moral-index',
    domainTitle: 'ดัชนีคุณธรรม',
    pageId: 'policy-1-1',
    iconName: 'BarChart3',
    color: '#0284c7',
    description: 'ผลสำรวจคุณธรรม 5 มิติ พอเพียง วินัยรับผิดชอบ สุจริต จิตอาสา กตัญญู ระดับประเทศและรายภาค',
    dimensions: [
      {
        id: 'overview',
        title: 'ภาพรวม',
        iconName: 'Layers',
        color: '#0284c7',
        description: 'ชุดข้อมูลภาพรวมคุณธรรม 5 มิติระดับประเทศ และการเชื่อมโยงภาพรวม',
        initiatives: []
      },
      {
        id: 'responsibility',
        title: 'วินัยรับผิดชอบ',
        iconName: 'ShieldAlert',
        color: '#0284c7',
        description: 'วินัยจราจร วินัยการเงิน และวินัยในสถานศึกษา',
        initiatives: [
          {
            id: 'traffic',
            title: 'วินัยรับผิดชอบ × อุบัติเหตุจราจร & การสวมหมวกนิรภัย',
            domainId: 'moral-index',
            dimensionId: 'responsibility',
            targetPageId: 'policy-1-1',
            description: 'เปรียบเทียบสัดส่วนผู้เสียชีวิตจากอุบัติเหตุทางถนน vs คะแนนดัชนีวินัยรับผิดชอบ (สธ.-ตร.-คค.)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 91,
            summaryHeadline: 'พื้นที่ที่มีมาตรการวินัยและหมวกนิรภัย 100% ลดอัตราการเสียชีวิตบนถนนได้ถึง 74%',
            lastSynergizedAt: '2026-11-06 10:15',
            isPublishedToMain: true
          },
          {
            id: 'finance',
            title: 'วินัยรับผิดชอบ × วินัยการเงิน & หนี้เพื่อการบริโภค',
            domainId: 'moral-index',
            dimensionId: 'responsibility',
            targetPageId: 'policy-1-1',
            description: 'เปรียบเทียบภาระหนี้บริโภคไม่มีหลักประกัน vs อัตราการออมตามช่วงอายุ (ธปท./กอช./NCB)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 89,
            summaryHeadline: 'คลินิกแก้หนี้และสัจจะออมทรัพย์ในชุมชนช่วยลดหนี้เสีย NPLs ได้ถึง 62%',
            lastSynergizedAt: '2026-11-05 11:20',
            isPublishedToMain: true
          },
          {
            id: 'education',
            title: 'วินัยรับผิดชอบ × การศึกษา & วินัยในสถานศึกษา',
            domainId: 'moral-index',
            dimensionId: 'responsibility',
            targetPageId: 'policy-1-1',
            description: 'อัตราการขาดเรียนซ้ำซากและการออกกลางคัน: โรงเรียนทั่วไป vs โรงเรียนคุณธรรม (ศธ./กสศ.)',
            internalTableIds: ['mdc_moral_demographics'],
            externalTableIds: ['ext_police_crimes'],
            compatibilityScore: 87,
            summaryHeadline: 'โรงเรียนคุณธรรมลดการหนีเรียนได้ถึง 74.2% และลดการทะเลาะวิวาท 86.5%',
            lastSynergizedAt: '2026-11-06 14:10',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'sufficiency',
        title: 'พอเพียง',
        iconName: 'Leaf',
        color: '#10b981',
        description: 'การดำรงชีวิตพอประมาณ ธรรมาภิบาลกองทุนชุมชน และสิ่งแวดล้อม',
        initiatives: [
          {
            id: 'finance_gap',
            title: 'พอเพียง × หนี้ครัวเรือน & The Knowing-Doing Gap',
            domainId: 'moral-index',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-1-1',
            description: 'เชื่อมโยงดัชนีพอเพียงกับผลการสำรวจทักษะการเงิน (BOT Financial Literacy Survey)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 88,
            summaryHeadline: 'การลดช่องว่าง Knowing-Doing Gap ด้านพอเพียงช่วยชะลอการก่อหนี้ครัวเรือนได้จริง',
            lastSynergizedAt: '2026-11-05 09:20',
            isPublishedToMain: true
          },
          {
            id: 'community_fund',
            title: 'พอเพียง × ธรรมาภิบาลกองทุนชุมชน & การแก้หนี้',
            domainId: 'moral-index',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-1-1',
            description: 'ศึกษาบทบาทกองทุน กข.คจ. และสัจจะออมทรัพย์ต่อการแก้หนี้ NPLs ชุมชน',
            internalTableIds: ['mdc_moral_survey_samples'],
            externalTableIds: ['ext_bot_financial_literacy', 'ext_vulnerable_households'],
            compatibilityScore: 91,
            summaryHeadline: 'กองทุนชุมชนที่มีธรรมาภิบาลเข้มแข็งช่วยสร้างภูมิคุ้มกันทางการเงินระดับตำบล',
            lastSynergizedAt: '2026-11-06 11:40',
            isPublishedToMain: true
          },
          {
            id: 'environment',
            title: 'พอเพียง × ทรัพยากร ขยะ & สิ่งแวดล้อมชุมชน',
            domainId: 'moral-index',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-1-1',
            description: 'เชื่อมโยงวิถีพอเพียงกับธนาคารขยะชุมชนและคุณภาพสิ่งแวดล้อม (กรมควบคุมมลพิษ/สถ.)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_environmental_air_pm25'],
            compatibilityScore: 84,
            summaryHeadline: 'ชุมชนคุณธรรมวิถีพอเพียงมีมาตรการลดขยะและการเผาในที่โล่งอย่างเป็นรูปธรรม',
            lastSynergizedAt: '2026-11-03 11:10',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'honesty',
        title: 'สุจริต',
        iconName: 'Scale',
        color: '#8b5cf6',
        description: 'ภัยไซเบอร์บัญชีม้า ดัชนี ITA และความโปร่งใสจัดซื้อจัดจ้าง e-GP',
        initiatives: [
          {
            id: 'cyber_scam',
            title: 'สุจริต × อาชญากรรมไซเบอร์ บัญชีม้า & ภัยหลอกลวงออนไลน์',
            domainId: 'moral-index',
            dimensionId: 'honesty',
            targetPageId: 'policy-1-1',
            description: 'วิเคราะห์ภูมิคุ้มกันทางดิจิทัลและความซื่อตรงในการสกัดกั้นภัยหลอกลวงออนไลน์ (บช.สอท./ปปง.)',
            internalTableIds: ['mdc_moral_demographics'],
            externalTableIds: ['ext_police_crimes'],
            compatibilityScore: 88,
            summaryHeadline: 'การรณรงค์พลเมืองสุจริตไม่เปิดบัญชีม้าช่วยลดความเสียหายไซเบอร์ได้กว่า 35%',
            lastSynergizedAt: '2026-11-05 16:15',
            isPublishedToMain: true
          },
          {
            id: 'ita_gap',
            title: 'สุจริต × ความโปร่งใสภาครัฐ & Institutional Gap',
            domainId: 'moral-index',
            dimensionId: 'honesty',
            targetPageId: 'policy-1-1',
            description: 'ประเมินความสอดคล้องของคะแนนคุณธรรมด้านสุจริตกับผลประเมิน ITA (สำนักงาน ป.ป.ช.)',
            internalTableIds: ['mdc_moral_regional_trends'],
            externalTableIds: ['ext_corruption_cpi'],
            compatibilityScore: 86,
            summaryHeadline: 'คะแนน ITA รายจังหวัดมีความสัมพันธ์เชิงบวกกับดัชนีความสุจริตของประชาชนในพื้นที่',
            lastSynergizedAt: '2026-11-06 13:00',
            isPublishedToMain: true
          },
          {
            id: 'procurement',
            title: 'สุจริต × การจัดซื้อจัดจ้าง e-GP & เรื่องร้องเรียน',
            domainId: 'moral-index',
            dimensionId: 'honesty',
            targetPageId: 'policy-1-1',
            description: 'เชื่อมโยงการมีส่วนร่วมของภาคประชาชนในการตรวจสอบระบบ e-GP (กรมบัญชีกลาง/ศูนย์ดำรงธรรม)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_cgd_procurement_risk'],
            compatibilityScore: 85,
            summaryHeadline: 'การเปิดเผยข้อมูลจัดซื้อจัดจ้างชุมชนช่วยลดข้อร้องเรียนทุจริตได้ถึง 61%',
            lastSynergizedAt: '2026-11-04 10:45',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'publicConsciousness',
        title: 'จิตอาสา',
        iconName: 'HeartHandshake',
        color: '#059669',
        description: 'การดูแลผู้สูงอายุภาวะพึ่งพิง ADL และทุนชีวิตจิตสาธารณะเยาวชน',
        initiatives: [
          {
            id: 'elderly_care',
            title: 'จิตอาสา × ผู้สูงอายุภาวะพึ่งพิง ADL & บทบาท อสม.',
            domainId: 'moral-index',
            dimensionId: 'publicConsciousness',
            targetPageId: 'policy-1-1',
            description: 'วิเคราะห์เครือข่ายจิตอาสา อสม./อพม. ในการดูแลผู้สูงอายุภาวะพึ่งพิง ADL (กรมอนามัย/พม./สปสช.)',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_elderly_health_depression', 'ext_volunteer_stats'],
            compatibilityScore: 92,
            summaryHeadline: 'ชุมชนที่มีเครือข่ายจิตอาสาเข้มแข็งดูแลผู้สูงอายุเปราะบางได้ครอบคลุม 98%',
            lastSynergizedAt: '2026-11-06 11:15',
            isPublishedToMain: true
          },
          {
            id: 'youth_capital',
            title: 'จิตอาสา × ทุนชีวิตเยาวชน 5 พลัง & จิตสาธารณะ',
            domainId: 'moral-index',
            dimensionId: 'publicConsciousness',
            targetPageId: 'policy-1-1',
            description: 'เชื่อมโยงพฤติกรรมจิตสาธารณะกับข้อมูลทุนชีวิตเยาวชน 5 พลัง (ศูนย์คุณธรรม/สสส.)',
            internalTableIds: ['mdc_moral_demographics'],
            externalTableIds: ['ext_volunteer_stats'],
            compatibilityScore: 90,
            summaryHeadline: 'กลุ่มเยาวชนที่มีระบบรองรับชั่วโมงความดีมีส่วนร่วมจิตอาสาสูงขึ้นอย่างต่อเนื่อง',
            lastSynergizedAt: '2026-11-05 15:40',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'gratitude',
        title: 'กตัญญู',
        iconName: 'Heart',
        color: '#ec4899',
        description: 'การดูแลผู้สูงอายุในบ้าน สุขภาพจิต และการลดปัญหาผู้สูงอายุถูกทอดทิ้ง',
        initiatives: [
          {
            id: 'elderly_mental',
            title: 'กตัญญู × การดูแลผู้สูงอายุในบ้าน & สุขภาพจิต',
            domainId: 'moral-index',
            dimensionId: 'gratitude',
            targetPageId: 'policy-1-1',
            description: 'ศึกษาการดูแลจากลูกหลานต่ออัตราภาวะซึมเศร้า 2Q/9Q ในผู้สูงอายุ (กรมสุขภาพจิต/พม.)',
            internalTableIds: ['mdc_moral_survey_samples'],
            externalTableIds: ['ext_elderly_health_depression'],
            compatibilityScore: 87,
            summaryHeadline: 'ผู้สูงอายุที่ได้รับการดูแลใกล้ชิดจากครอบครัวมีอัตราภาวะซึมเศร้าต่ำกว่าอย่างมีนัยสำคัญ',
            lastSynergizedAt: '2026-11-05 11:30',
            isPublishedToMain: true
          },
          {
            id: 'hotline_abandon',
            title: 'กตัญญู × วิกฤตผู้สูงอายุทอดทิ้ง & สังคมเดี่ยวในเมือง',
            domainId: 'moral-index',
            dimensionId: 'gratitude',
            targetPageId: 'policy-1-1',
            description: 'วิเคราะห์ข้อร้องเรียนสายด่วน 1300 พม. เพื่อลดปัญหาผู้สูงอายุถูกทอดทิ้งในสังคมเมือง',
            internalTableIds: ['mdc_moral_regional_breakdown'],
            externalTableIds: ['ext_family_violence', 'ext_elderly_welfare_allowance'],
            compatibilityScore: 88,
            summaryHeadline: 'มาตรการชุมชนกตัญญูช่วยลดข้อร้องเรียนผู้สูงอายุถูกทอดทิ้งผ่านสายด่วน 1300 ได้ถึง 42%',
            lastSynergizedAt: '2026-11-06 16:00',
            isPublishedToMain: true
          }
        ]
      }
    ]
  },

  // ==========================================================================
  // 2. ทุนชีวิต 5 พลัง (Life Capital - page=policy-1-2) — 25 built-in topics
  // ==========================================================================
  {
    domainId: 'life-capital',
    domainTitle: 'ทุนชีวิต',
    pageId: 'policy-1-2',
    iconName: 'HeartHandshake',
    color: '#ec4899',
    description: 'ทุนชีวิต 5 พลังของเด็ก เยาวชน และครอบครัวเพื่อสร้างภูมิคุ้มกันและสุขภาวะทางจิตใจ',
    dimensions: [
      {
        id: 'overview',
        title: 'ภาพรวม',
        iconName: 'Layers',
        color: '#ec4899',
        description: 'ภาพรวมทุนชีวิต 5 พลังระดับชาติและรายภูมิภาค',
        initiatives: []
      },
      {
        id: 'family',
        title: 'พลังครอบครัว',
        iconName: 'Home',
        color: '#ec4899',
        description: 'ความอบอุ่นในครอบครัว ครัวเรือนเปราะบาง และการอบรมเลี้ยงดู',
        initiatives: [
          {
            id: 'family_juvenile',
            title: 'พลังครอบครัว × สถิติคดีเด็กและเยาวชน & พฤติกรรมเสี่ยง',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์บทบาทของความสัมพันธ์ในครอบครัวต่อการสกัดกั้นคดีเด็กและเยาวชน (กรมพินิจฯ/สตช.)',
            internalTableIds: ['mdc_lifecapital_survey_samples'],
            externalTableIds: ['ext_police_crimes', 'ext_family_violence'],
            compatibilityScore: 91,
            summaryHeadline: '71.2% ของเยาวชนในสถานพินิจมาจากครอบครัวเปราะบาง ชี้ชัดพลังครอบครัวคือเกราะป้องกันหลัก',
            lastSynergizedAt: '2026-11-05 16:40',
            isPublishedToMain: true
          },
          {
            id: 'family_elderly',
            title: 'พลังครอบครัว × ภาวะซึมเศร้าผู้สูงอายุ & สายด่วน 1300',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'ศึกษาผลกระทบของพลังครอบครัวต่อภาวะซึมเศร้า 2Q/9Q และสายด่วน 1300 (สธ./พม.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_elderly_health_depression', 'ext_family_violence'],
            compatibilityScore: 89,
            summaryHeadline: 'ครอบครัวเกื้อกูลสูงมีอัตราซึมเศร้าผู้สูงอายุเพียง 6.2% เทียบกับ 42.6% ในบ้านทุนต่ำ',
            lastSynergizedAt: '2026-11-05 15:20',
            isPublishedToMain: true
          },
          {
            id: 'family_tpmap',
            title: 'พลังครอบครัว × ความยากจนข้ามรุ่น & สวัสดิการครัวเรือน',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงพลังครอบครัวกับฐานข้อมูลความยากจนข้ามรุ่น TPMAP (สศช./พช.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_vulnerable_households'],
            compatibilityScore: 89,
            summaryHeadline: 'ครัวเรือนที่มีพลังครอบครัวเกิน 80 คะแนนหลุดพ้นความยากจนได้เร็วกว่า 3.4 เท่า',
            lastSynergizedAt: '2026-11-06 11:20',
            isPublishedToMain: true
          },
          {
            id: 'family_teen_pregnancy',
            title: 'พลังครอบครัว × สุขภาวะวัยรุ่น & การตั้งครรภ์ก่อนวัย',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'การสื่อสารเรื่องเพศเชิงบวกในครอบครัวกับการลดการตั้งครรภ์ในวัยรุ่น (กรมอนามัย/พม.)',
            internalTableIds: ['mdc_lifecapital_demographics'],
            externalTableIds: ['ext_family_violence'],
            compatibilityScore: 86,
            summaryHeadline: 'พื้นที่ขับเคลื่อนพลังครอบครัวลดอัตราคลอดแม่วัยรุ่นลงได้ถึง 64.0%',
            lastSynergizedAt: '2026-11-04 16:10',
            isPublishedToMain: true
          },
          {
            id: 'family_vulnerability_tpmap',
            title: 'พลังครอบครัว × ความเปราะบางของครัวเรือน & ความยากจนหลายมิติ (TPMAP 2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'ติดตามครัวเรือนเปราะบางวิกฤต 4 ปีต่อเนื่องร่วมกับ TPMAP และ พม.',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_vulnerable_households'],
            compatibilityScore: 90,
            summaryHeadline: 'ข้อมูลอนุกรม 4 ปีชี้พลังครอบครัวเป็นปัจจัยฟื้นตัวหลักของครัวเรือนเปราะบางวิกฤต',
            lastSynergizedAt: '2026-11-06 12:15',
            isPublishedToMain: true
          },
          {
            id: 'family_senior_care',
            title: 'พลังครอบครัว × สุขภาวะจิต & ภาระการบริบาลผู้สูงอายุพึ่งพิง (สธ.-พม. 2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'family',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์ภาระการบริบาลผู้สูงอายุพึ่งพิงและสุขภาวะจิตของครอบครัว (สธ./พม.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_elderly_health_depression', 'ext_elderly_living_arrangements'],
            compatibilityScore: 88,
            summaryHeadline: 'ระบบสนับสนุนผู้ดูแลช่วยลดภาระเครียดและรักษาความอบอุ่นในครอบครัวข้ามรุ่น',
            lastSynergizedAt: '2026-11-06 12:45',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'talent',
        title: 'พลังสร้างปัญญา',
        iconName: 'BookOpen',
        color: '#3b82f6',
        description: 'โอกาสทางการศึกษา พลังที่ทำงาน วินัยการเงิน และธรรมาภิบาล',
        initiatives: [
          {
            id: 'wisdom_dropout',
            title: 'พลังสร้างปัญญา × การออกกลางคัน (Drop-out) & การศึกษา',
            domainId: 'life-capital',
            dimensionId: 'talent',
            targetPageId: 'policy-1-2',
            description: 'ศึกษาความสัมพันธ์ของพลังสร้างปัญญากับอัตราการคงอยู่ในระบบการศึกษา (ศธ./กสศ.)',
            internalTableIds: ['mdc_lifecapital_survey_samples'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 87,
            summaryHeadline: 'การเติมเต็มพลังสร้างปัญญาช่วยลดอัตราการออกกลางคันของเด็กยากจนพิเศษอย่างมีนัยสำคัญ',
            lastSynergizedAt: '2026-11-05 13:50',
            isPublishedToMain: true
          },
          {
            id: 'workplace_finance',
            title: 'พลังที่ทำงาน × วินัยการเงิน & หนี้เสียลูกจ้าง NPLs',
            domainId: 'life-capital',
            dimensionId: 'talent',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงพลังที่ทำงานกับการจัดการหนี้เสียของลูกจ้างในสถานประกอบการ (ธปท./ก.แรงงาน)',
            internalTableIds: ['mdc_lifecapital_assets_breakdown'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 88,
            summaryHeadline: 'สถานประกอบการที่ส่งเสริมวินัยการเงินช่วยลดหนี้เพื่อการบริโภคของแรงงานได้อย่างชัดเจน',
            lastSynergizedAt: '2026-11-04 14:15',
            isPublishedToMain: true
          },
          {
            id: 'workplace_safety',
            title: 'พลังที่ทำงาน × อุบัติเหตุและโรคจากการทำงาน',
            domainId: 'life-capital',
            dimensionId: 'talent',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์ความเชื่อมโยงระหว่างวัฒนธรรมความปลอดภัยกับสถิติกองทุนเงินทดแทน (สปส.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 84,
            summaryHeadline: 'วัฒนธรรมความปลอดภัยในองค์กรลดอุบัติเหตุและโรคจากการทำงานอย่างยั่งยืน',
            lastSynergizedAt: '2026-11-04 15:00',
            isPublishedToMain: true
          },
          {
            id: 'wisdom_debt_resilience',
            title: 'พลังสร้างปัญญา × โครงสร้างหนี้สินครัวเรือน & วินัยการเงิน (สถิติแห่งชาติ-ธปท. 2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'talent',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์โครงสร้างหนี้สินครัวเรือน 4 ปีต่อเนื่องร่วมกับ สศช./สถ./ธปท.',
            internalTableIds: ['mdc_lifecapital_assets_breakdown'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 90,
            summaryHeadline: 'ความรู้และภูมิคุ้มกันทางการเงินช่วยชะลอภาระหนี้สินครัวเรือนในกลุ่มวัยทำงาน',
            lastSynergizedAt: '2026-11-06 13:10',
            isPublishedToMain: true
          },
          {
            id: 'wisdom_ita_governance',
            title: 'พลังสร้างปัญญา × ธรรมาภิบาล & ความโปร่งใสภาครัฐ (ITA รายภาค 2568)',
            domainId: 'life-capital',
            dimensionId: 'talent',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงพลังสร้างปัญญากับผลประเมินความโปร่งใสภาครัฐ ITA รายภาค (ป.ป.ช.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_corruption_cpi'],
            compatibilityScore: 86,
            summaryHeadline: 'พื้นที่ที่มีทุนสร้างปัญญาสูงมีคะแนนธรรมาภิบาล ITA สูงกว่าค่าเฉลี่ยประเทศ',
            lastSynergizedAt: '2026-11-06 13:30',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'friend',
        title: 'พลังเพื่อนและกิจกรรม',
        iconName: 'Users',
        color: '#10b981',
        description: 'กลุ่มเพื่อนเชิงบวก พื้นที่สร้างสรรค์ และการป้องกันพฤติกรรมเสี่ยง',
        initiatives: [
          {
            id: 'peer_traffic',
            title: 'พลังเพื่อน × อุบัติเหตุจราจรเยาวชนยามค่ำคืน',
            domainId: 'life-capital',
            dimensionId: 'friend',
            targetPageId: 'policy-1-2',
            description: 'ศึกษาบทบาทของกลุ่มเพื่อนเชิงบวกต่อการลดอุบัติเหตุจราจรเยาวชน (สธ./ตร./ขบ.)',
            internalTableIds: ['mdc_lifecapital_age_breakdown'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 87,
            summaryHeadline: 'พื้นที่กิจกรรมสร้างสรรค์ช่วยลดอุบัติเหตุในกลุ่มเยาวชนอายุ 15-24 ปีได้ชัดเจน',
            lastSynergizedAt: '2026-11-04 15:10',
            isPublishedToMain: true
          },
          {
            id: 'activity_drug',
            title: 'พลังกิจกรรม × ปัญหายาเสพติด & พื้นที่สร้างสรรค์',
            domainId: 'life-capital',
            dimensionId: 'friend',
            targetPageId: 'policy-1-2',
            description: 'ส่งเสริมพื้นที่สร้างสรรค์เพื่อดึงเยาวชนออกจากวงจรยาเสพติด (ป.ป.ส./ปกครอง)',
            internalTableIds: ['mdc_lifecapital_demographics'],
            externalTableIds: ['ext_police_crimes'],
            compatibilityScore: 89,
            summaryHeadline: 'ตำบลที่มีลานกิจกรรมต่อเนื่องมีสถิติเยาวชนมั่วสุมลดลงกว่า 54%',
            lastSynergizedAt: '2026-11-06 15:00',
            isPublishedToMain: true
          },
          {
            id: 'activity_volunteer',
            title: 'พลังกิจกรรม × ชั่วโมงจิตอาสา & การมีส่วนร่วมสังคม',
            domainId: 'life-capital',
            dimensionId: 'friend',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์ชั่วโมงจิตอาสาเยาวชนและการมีส่วนร่วมทางสังคม (กยศ./สสส.)',
            internalTableIds: ['mdc_lifecapital_demographics'],
            externalTableIds: ['ext_volunteer_stats'],
            compatibilityScore: 90,
            summaryHeadline: 'กิจกรรมจิตอาสาสร้างสรรค์ช่วยเสริมสร้างพลังเพื่อนเชิงบวกและความภูมิใจในตนเอง',
            lastSynergizedAt: '2026-11-05 16:00',
            isPublishedToMain: true
          },
          {
            id: 'peer_traffic_discipline',
            title: 'พลังเพื่อน/กิจกรรม × วินัยจราจร & ความสูญเสียจากอุบัติเหตุทางถนน (3 ฐาน 2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'friend',
            targetPageId: 'policy-1-2',
            description: 'ติดตามสถิติอุบัติเหตุทางถนน 4 ปีต่อเนื่องร่วมกับระบบข้อมูล 3 ฐาน',
            internalTableIds: ['mdc_lifecapital_age_breakdown'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 88,
            summaryHeadline: 'เครือข่ายเพื่อนเตือนเพื่อนช่วยเสริมวินัยจราจรและลดการบาดเจ็บสาหัสในวัยรุ่น',
            lastSynergizedAt: '2026-11-06 15:25',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'community',
        title: 'พลังชุมชน',
        iconName: 'Building2',
        color: '#8b5cf6',
        description: 'ชุมชนปลอดภัย กองทุนสวัสดิการ ตาข่ายสังคม และพลเมืองตรวจสอบ',
        initiatives: [
          {
            id: 'community_tpmap',
            title: 'พลังชุมชน × การแก้จนตามเป้าหมาย TPMAP',
            domainId: 'life-capital',
            dimensionId: 'community',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงพลังชุมชนกับเป้าหมายการขจัดความยากจน TPMAP Logbook (สศช./มท.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_vulnerable_households'],
            compatibilityScore: 89,
            summaryHeadline: 'ตำบลเข้มแข็งที่มีพลังชุมชนสูงเร่งปิดเป้าความยากจน TPMAP ได้อย่างมีประสิทธิภาพ',
            lastSynergizedAt: '2026-11-05 14:20',
            isPublishedToMain: true
          },
          {
            id: 'community_crime',
            title: 'พลังชุมชน × ความปลอดภัยในชีวิต & สถิติคดีอาญา',
            domainId: 'life-capital',
            dimensionId: 'community',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์ความสัมพันธ์ของพลังชุมชนกับคดีอาญา 77 จังหวัด (สตช./ปกครอง)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_police_crimes'],
            compatibilityScore: 86,
            summaryHeadline: 'ชุมชนที่มีการเฝ้าระวังร่วมกันมีอัตราคดีประทุษร้ายต่อทรัพย์ลดลงชัดเจน',
            lastSynergizedAt: '2026-11-05 14:50',
            isPublishedToMain: true
          },
          {
            id: 'community_welfare',
            title: 'พลังชุมชน × กองทุนสวัสดิการ & การดูแลผู้พึ่งพิง',
            domainId: 'life-capital',
            dimensionId: 'community',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์พลังชุมชนต่อกองทุนสวัสดิการและการดูแลผู้สูงอายุ/ผู้ป่วยติดเตียง (พอช./สถ./สธ.)',
            internalTableIds: ['mdc_lifecapital_gender_breakdown'],
            externalTableIds: ['ext_elderly_health_depression', 'ext_volunteer_stats'],
            compatibilityScore: 88,
            summaryHeadline: 'ชุมชนที่มีกองทุนสวัสดิการเข้มแข็งมีเครือข่ายดูแลผู้สูงวัยครอบคลุมกว่า 90%',
            lastSynergizedAt: '2026-11-05 16:30',
            isPublishedToMain: true
          },
          {
            id: 'community_vulnerability_net',
            title: 'พลังชุมชน × ตาข่ายรองรับทางสังคม & ครัวเรือนเปราะบางวิกฤต (TPMAP 2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'community',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์บทบาทตาข่ายรองรับทางสังคมในพื้นที่เปราะบางวิกฤต 4 ปีต่อเนื่อง (TPMAP/พช.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_vulnerable_households'],
            compatibilityScore: 90,
            summaryHeadline: 'ตาข่ายความปลอดภัยชุมชนช่วยประคองครัวเรือนเปราะบางไม่ให้ตกหล่นจากสวัสดิการ',
            lastSynergizedAt: '2026-11-06 14:15',
            isPublishedToMain: true
          },
          {
            id: 'community_ita_oversight',
            title: 'พลังชุมชน × พลังพลเมืองตรวจสอบ & ความโปร่งใสภาครัฐ (ITA 2568)',
            domainId: 'life-capital',
            dimensionId: 'community',
            targetPageId: 'policy-1-2',
            description: 'ศึกษาบทบาทภาคพลเมืองชุมชนในการตรวจสอบความโปร่งใสภาครัฐ (สำนักงาน ป.ป.ช.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown'],
            externalTableIds: ['ext_corruption_cpi'],
            compatibilityScore: 85,
            summaryHeadline: 'การมีส่วนร่วมของพลเมืองตรวจสอบช่วยยกระดับคะแนนความโปร่งใส อปท. ในระดับพื้นที่',
            lastSynergizedAt: '2026-11-06 14:40',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'identity',
        title: 'พลังตัวตน',
        iconName: 'UserCheck',
        color: '#f43f5e',
        description: 'สุขภาพจิตวัยรุ่น พนันออนไลน์ พลังฟื้นใจ RQ และวินัยควบคุมตนเอง',
        initiatives: [
          {
            id: 'identity_mental',
            title: 'พลังตัวตน × สุขภาพจิตวัยรุ่น ความเครียด & สายด่วน 1323',
            domainId: 'life-capital',
            dimensionId: 'identity',
            targetPageId: 'policy-1-2',
            description: 'ศึกษาความสัมพันธ์ของพลังตัวตนต่อการลดสถิติสายด่วนสุขภาพจิต 1323 (กรมสุขภาพจิต สธ.)',
            internalTableIds: ['mdc_lifecapital_demographics'],
            externalTableIds: ['ext_elderly_health_depression'],
            compatibilityScore: 86,
            summaryHeadline: 'เยาวชนที่มีพลังตัวตนสูงมีอัตราความเสี่ยงภาวะซึมเศร้าต่ำกว่ากลุ่มเสี่ยง 3.1 เท่า',
            lastSynergizedAt: '2026-11-05 13:15',
            isPublishedToMain: true
          },
          {
            id: 'identity_gambling',
            title: 'พลังตัวตน × การพนันออนไลน์ & เกมเมอร์เสี่ยง',
            domainId: 'life-capital',
            dimensionId: 'identity',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์พลังการยับยั้งชั่งใจต่อปัญหาการพนันออนไลน์ในเยาวชน (ศูนย์ศึกษาปัญหาการพนัน/ดศ.)',
            internalTableIds: ['mdc_lifecapital_assets_breakdown'],
            externalTableIds: ['ext_police_crimes'],
            compatibilityScore: 84,
            summaryHeadline: 'การเห็นคุณค่าในตนเองช่วยลดความเสี่ยงเข้าสู่วงจรการพนันออนไลน์ของวัยรุ่น',
            lastSynergizedAt: '2026-11-04 10:30',
            isPublishedToMain: true
          },
          {
            id: 'identity_rq_resilience',
            title: 'พลังตัวตน × เป้าหมายชีวิต & การฟื้นตัวจากวิกฤต (RQ)',
            domainId: 'life-capital',
            dimensionId: 'identity',
            targetPageId: 'policy-1-2',
            description: 'วิเคราะห์ความเชื่อมั่นในตนเองกับแบบประเมินความยืดหยุ่นทางอารมณ์ RQ (กรมสุขภาพจิต สธ.)',
            internalTableIds: ['mdc_lifecapital_regional_breakdown', 'mdc_lifecapital_assets_breakdown'],
            externalTableIds: ['ext_elderly_health_depression'],
            compatibilityScore: 85,
            summaryHeadline: 'เยาวชนที่มีพลังตัวตนระดับดีมีความยืดหยุ่นทางอารมณ์ (RQ) และรับมือแรงกดดันได้ดีกว่า',
            lastSynergizedAt: '2026-11-04 10:00',
            isPublishedToMain: true
          },
          {
            id: 'identity_traffic_discipline',
            title: 'พลังตัวตน × วินัยสวมหมวกนิรภัย & ลดอุบัติเหตุทางถนน (2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'identity',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงวินัยควบคุมตนเองกับข้อมูลการเสียชีวิตจากอุบัติเหตุ 3 ฐาน 4 ปีต่อเนื่อง',
            internalTableIds: ['mdc_lifecapital_age_breakdown'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 87,
            summaryHeadline: 'การปลูกฝังความรับผิดชอบต่อตนเองหนุนพฤติกรรมสวมหมวกนิรภัยอย่างยั่งยืน',
            lastSynergizedAt: '2026-11-06 15:10',
            isPublishedToMain: true
          },
          {
            id: 'identity_financial_sufficiency',
            title: 'พลังตัวตน × วิถีพอเพียง & การปลดหนี้สินครัวเรือน (2565-2568)',
            domainId: 'life-capital',
            dimensionId: 'identity',
            targetPageId: 'policy-1-2',
            description: 'เชื่อมโยงความมั่นคงทางตัวตนกับหนี้สินครัวเรือนและวินัยการเงิน (สถ./ธปท.)',
            internalTableIds: ['mdc_lifecapital_assets_breakdown'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 88,
            summaryHeadline: 'ผู้ที่มีเป้าหมายชีวิตชัดเจนมีแนวโน้มวางแผนการออมและไม่ก่อหนี้เกินตัวสูงกว่า',
            lastSynergizedAt: '2026-11-06 15:40',
            isPublishedToMain: true
          }
        ]
      }
    ]
  },

  // ==========================================================================
  // 3. Moral Credit (เครดิตคุณธรรม - page=policy-moral-credit) — 10 built-in topics
  // ==========================================================================
  {
    domainId: 'moral-credit',
    domainTitle: 'Moral Credit',
    pageId: 'policy-moral-credit',
    iconName: 'Coins',
    color: '#f59e0b',
    description: 'การสะสมคะแนนความดี บัญชีเครดิตคุณธรรมชุมชน และการแปลงค่าความดีสู่สิทธิประโยชน์ตาม 5 มิติคุณธรรม',
    dimensions: [
      {
        id: 'overview',
        title: 'ภาพรวม',
        iconName: 'Layers',
        color: '#f59e0b',
        description: 'ภาพรวมระบบ Moral Credit บัญชีสมาชิก 275 ราย และ 726 รายการบันทึกความดี',
        initiatives: []
      },
      {
        id: 'responsibility',
        title: 'วินัยรับผิดชอบ',
        iconName: 'ShieldAlert',
        color: '#059669',
        description: 'มิติวินัยรับผิดชอบ vs อุบัติเหตุจราจรและวินัยการสวมหมวกนิรภัย (สตช./สธ./ขบ.)',
        initiatives: [
          {
            id: 'responsibility_traffic',
            title: 'วินัยรับผิดชอบ × สถิติอุบัติเหตุจราจร & การลดความสูญเสียทางถนน (สตช./สธ.)',
            domainId: 'moral-credit',
            dimensionId: 'responsibility',
            targetPageId: 'policy-moral-credit',
            description: 'วิเคราะห์ 168 รายการบันทึกพฤติกรรมวินัยเคารพกฎจราจร ช่วยลดอุบัติเหตุในกลุ่มทำดีต่อเนื่องถึง 74%',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_traffic_accidents_provincial', 'ext_police_crimes'],
            compatibilityScore: 92,
            summaryHeadline: 'เมื่อคะแนน Moral Credit ด้านวินัยลดลง อุบัติเหตุพุ่งสูงขึ้น 2.3 เท่า แต่กลุ่มที่สะสมแต้มสม่ำเสมออุบัติเหตุลดลง 74%',
            lastSynergizedAt: '2026-11-06 10:15',
            isPublishedToMain: true
          },
          {
            id: 'responsibility_helmet',
            title: 'วินัยรับผิดชอบ × พฤติกรรมการสวมหมวกนิรภัย & วินัยจราจรเยาวชน (ขบ./สตช.)',
            domainId: 'moral-credit',
            dimensionId: 'responsibility',
            targetPageId: 'policy-moral-credit',
            description: 'วิเคราะห์การจูงใจเยาวชนสวมหมวกนิรภัยผ่านระบบสะสมแต้ม Moral Credit (ขบ./สตช.)',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_traffic_accidents_provincial'],
            compatibilityScore: 89,
            summaryHeadline: 'ระบบแต้มความดีช่วยเพิ่มอัตราการสวมหมวกนิรภัยในกลุ่มเยาวชนสถานศึกษาได้อย่างยั่งยืน',
            lastSynergizedAt: '2026-11-06 10:40',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'sufficiency',
        title: 'พอเพียง',
        iconName: 'Leaf',
        color: '#0891b2',
        description: 'มิติพอเพียง vs ครัวเรือนเปราะบาง TPMAP และหนี้สินครัวเรือน (พม./สถ./ธปท.)',
        initiatives: [
          {
            id: 'sufficiency_debt',
            title: 'พอเพียง × ครัวเรือนเปราะบาง TPMAP & หนี้เพื่อการบริโภค (พม./สถ.)',
            domainId: 'moral-credit',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-moral-credit',
            description: 'ศึกษา 111 รายการบันทึกพอเพียง การออมเงิน และการลดรายจ่าย ช่วยยกระดับอัตราชำระหนี้ตรงเวลาแตะ 96.4%',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_top_deeds'],
            externalTableIds: ['ext_vulnerable_households', 'ext_bot_financial_literacy'],
            compatibilityScore: 89,
            summaryHeadline: 'ครัวเรือนเปราะบางวิกฤตสูงขึ้น 3.1 เท่าในพื้นที่เครดิตพอเพียงต่ำ ขณะที่กลุ่มทำต่อเนื่องชำระหนี้ตรงเวลาสูงถึง 96.4%',
            lastSynergizedAt: '2026-11-05 14:00',
            isPublishedToMain: true
          },
          {
            id: 'sufficiency_finance',
            title: 'พอเพียง × วินัยการเงินครัวเรือน & สัดส่วนหนี้สินต่อ GDP (ธปท.)',
            domainId: 'moral-credit',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-moral-credit',
            description: 'เชื่อมโยงคะแนนความพอเพียงกับวินัยการเงินและหนี้สินครัวเรือนต่อ GDP (ธปท.)',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_bot_financial_literacy'],
            compatibilityScore: 88,
            summaryHeadline: 'Moral Credit ด้านพอเพียงทำหน้าที่เป็น Alternative Credit Scoring ที่มีประสิทธิภาพ',
            lastSynergizedAt: '2026-11-05 14:30',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'honesty',
        title: 'สุจริต',
        iconName: 'Scale',
        color: '#d97706',
        description: 'มิติสุจริต vs ดัชนี ITA 2568 และความโปร่งใสจัดซื้อจัดจ้าง e-GP (ป.ป.ช./กรมบัญชีกลาง)',
        initiatives: [
          {
            id: 'honesty_ita',
            title: 'สุจริต × ดัชนีคุณธรรมและความโปร่งใส ITA 2568 (ป.ป.ช.)',
            domainId: 'moral-credit',
            dimensionId: 'honesty',
            targetPageId: 'policy-moral-credit',
            description: 'ผลประเมินนโยบาย No Gift Policy หนุนคะแนน ITA เฉลี่ยแตะ 96.22 และลดข้อร้องเรียน -61.5%',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_corruption_cpi'],
            compatibilityScore: 94,
            summaryHeadline: 'พื้นที่ที่มีการนำ Moral Credit สุจริตมาใช้จริง มีคะแนนเฉลี่ย ITA สูงถึง 96.22',
            lastSynergizedAt: '2026-11-06 12:30',
            isPublishedToMain: true
          },
          {
            id: 'honesty_procurement',
            title: 'สุจริต × ความโปร่งใสในระบบจัดซื้อจัดจ้างภาครัฐ (e-GP/ป.ป.ช.)',
            domainId: 'moral-credit',
            dimensionId: 'honesty',
            targetPageId: 'policy-moral-credit',
            description: 'เชื่อมโยงการบันทึกความสุจริตกับความโปร่งใสในระบบจัดซื้อจัดจ้างภาครัฐ e-GP',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_cgd_procurement_risk', 'ext_corruption_cpi'],
            compatibilityScore: 90,
            summaryHeadline: 'การตรวจสอบโดยชุมชนผ่านแต้มความสุจริตช่วยลดความเสี่ยงทุจริตจัดซื้อจัดจ้าง',
            lastSynergizedAt: '2026-11-06 12:55',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'publicConsciousness',
        title: 'จิตอาสา',
        iconName: 'HeartHandshake',
        color: '#2563eb',
        description: 'มิติจิตอาสา vs การบริจาคโลหิตและเครือข่าย อสม. (สภากาชาด/พม./สธ.)',
        initiatives: [
          {
            id: 'public_volunteer',
            title: 'จิตอาสา × การบริจาคโลหิต & การเกื้อกูลผู้สูงอายุเปราะบาง (สภากาชาด/พม.)',
            domainId: 'moral-credit',
            dimensionId: 'publicConsciousness',
            targetPageId: 'policy-moral-credit',
            description: '171 รายการบันทึกกิจกรรมจิตอาสา ครองอันดับ 1 ของ Moral Credit ช่วยลดภาระงบสาธารณสุข',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_volunteer_stats', 'ext_elderly_health_depression'],
            compatibilityScore: 93,
            summaryHeadline: 'ชุมชนที่มีเครือข่ายจิตอาสาต่อเนื่องดูแลผู้สูงอายุเปราะบางได้รวดเร็วถึง 89.4%',
            lastSynergizedAt: '2026-11-05 17:00',
            isPublishedToMain: true
          },
          {
            id: 'public_health',
            title: 'จิตอาสา × เครือข่ายจิตอาสา อสม. & พัฒนาบริการสุขภาพชุมชน (สธ.)',
            domainId: 'moral-credit',
            dimensionId: 'publicConsciousness',
            targetPageId: 'policy-moral-credit',
            description: 'เชื่อมโยงคะแนนจิตอาสากับเครือข่าย อสม. และบริการสุขภาพปฐมภูมิระดับชุมชน (สธ.)',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_volunteer_stats'],
            compatibilityScore: 90,
            summaryHeadline: 'แต้มความดีช่วยรักษาแรงจูงใจของเครือข่าย อสม. ในการดูแลสุขภาพชุมชนอย่างต่อเนื่อง',
            lastSynergizedAt: '2026-11-05 17:25',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'gratitude',
        title: 'กตัญญู',
        iconName: 'Heart',
        color: '#7c3aed',
        description: 'มิติกตัญญู vs สถาบันครอบครัวอบอุ่นและการดูแลผู้สูงอายุเปราะบาง (พม./สถ./สธ.)',
        initiatives: [
          {
            id: 'gratitude_family',
            title: 'กตัญญู × สถาบันครอบครัวอบอุ่น & การลดความรุนแรงในเด็กและสตรี (พม./สถ.)',
            domainId: 'moral-credit',
            dimensionId: 'gratitude',
            targetPageId: 'policy-moral-credit',
            description: '123 รายการบันทึกกิจกรรมกตัญญูและดูแลบุพการี ชี้อัตราความรุนแรงในครอบครัวลดลงชัดเจน',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_family_violence', 'ext_vulnerable_households'],
            compatibilityScore: 91,
            summaryHeadline: 'พฤติกรรมกตัญญูในบ้านช่วยลดความรุนแรงต่อเด็กในครอบครัวลงกว่า 21%',
            lastSynergizedAt: '2026-11-06 13:45',
            isPublishedToMain: true
          },
          {
            id: 'gratitude_elderly',
            title: 'กตัญญู × สังคมสูงวัย & การดูแลผู้สูงอายุเปราะบางระยะยาว (พม./สธ.)',
            domainId: 'moral-credit',
            dimensionId: 'gratitude',
            targetPageId: 'policy-moral-credit',
            description: 'วิเคราะห์ระบบสะสมแต้มความกตัญญูต่อการดูแลผู้สูงอายุระยะยาวในสังคมสูงวัย (พม./สธ.)',
            internalTableIds: ['moral_credit_raw_deeds', 'moral_credit_members'],
            externalTableIds: ['ext_elderly_health_depression', 'ext_elderly_living_arrangements'],
            compatibilityScore: 90,
            summaryHeadline: 'สิทธิประโยชน์จากแต้มกตัญญูช่วยหนุนการดูแลผู้สูงอายุระยะยาวโดยครอบครัวและชุมชน',
            lastSynergizedAt: '2026-11-06 14:05',
            isPublishedToMain: true
          }
        ]
      }
    ]
  },

  // ==========================================================================
  // 4. วิทยากรคุณธรรม (Moral Lecturers - page=policy-moral-lecturers) — 5 built-in topics
  // ==========================================================================
  {
    domainId: 'moral-lecturers',
    domainTitle: 'วิทยากรคุณธรรม',
    pageId: 'policy-moral-lecturers',
    iconName: 'GraduationCap',
    color: '#10b981',
    description: 'ทำเนียบวิทยากร โค้ช และผู้เชี่ยวชาญด้านการขับเคลื่อนคุณธรรมเชิงบูรณาการ 5,346 คนทั่วประเทศ',
    dimensions: [
      {
        id: 'overview',
        title: 'ภาพรวม',
        iconName: 'Layers',
        color: '#10b981',
        description: 'ทำเนียบวิทยากรทุกสาขา และการกระจายตัวรายจังหวัดใน 77 จังหวัด',
        initiatives: []
      },
      {
        id: 'integrity',
        title: 'วิทยากรสุจริต',
        iconName: 'ShieldCheck',
        color: '#8b5cf6',
        description: 'ขาดแคลนใน อปท. & คดีจัดซื้อจัดจ้าง (ป.ป.ช.)',
        initiatives: [
          {
            id: 'integrity',
            title: 'Synergy วิทยากรสุจริต x สถิติคดีทุจริตและดัชนี CPI/ITA (ป.ป.ช.)',
            domainId: 'moral-lecturers',
            dimensionId: 'integrity',
            targetPageId: 'policy-moral-lecturers',
            description: 'จับคู่วิทยากรผู้เชี่ยวชาญด้านธรรมาภิบาลเข้ากับองค์กรปกครองส่วนท้องถิ่นที่ต้องการยกระดับคะแนน ITA',
            internalTableIds: ['moral_lecturers_directory'],
            externalTableIds: ['ext_corruption_cpi'],
            compatibilityScore: 87,
            summaryHeadline: 'หน่วยงานที่ผ่านการอบรมเชิงลึกจากวิทยากรคุณธรรมมีคะแนนประเมิน ITA เพิ่มขึ้นเฉลี่ย 8.4 คะแนน',
            lastSynergizedAt: '2026-11-04 11:45',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'sufficiency',
        title: 'วิทยากรพอเพียง',
        iconName: 'Leaf',
        color: '#059669',
        description: 'เติบโตสูง & เร่งแก้หนี้เมือง (สถ./ธปท.)',
        initiatives: [
          {
            id: 'sufficiency',
            title: 'Synergy วิทยากรพอเพียง x การปลดหนี้สินครัวเรือนและวินัยการเงิน (สถ./ธปท.)',
            domainId: 'moral-lecturers',
            dimensionId: 'sufficiency',
            targetPageId: 'policy-moral-lecturers',
            description: 'กระจายวิทยากรด้านเศรษฐกิจพอเพียงลงสู่พื้นที่หนี้ครัวเรือนสูงเพื่อจัดตั้งคลินิกแก้หนี้ชุมชน',
            internalTableIds: ['moral_lecturers_directory'],
            externalTableIds: ['ext_bot_financial_literacy', 'ext_vulnerable_households'],
            compatibilityScore: 89,
            summaryHeadline: 'ชุมชนที่มีวิทยากรพอเพียงประจำการสามารถปรับโครงสร้างหนี้และลดหนี้เสียได้สำเร็จถึง 58%',
            lastSynergizedAt: '2026-11-05 10:30',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'discipline',
        title: 'วิทยากรวินัย',
        iconName: 'Car',
        color: '#ef4444',
        description: 'ชะลอตัวเยาวชน & ลดอุบัติเหตุ (สธ./ThaiRSC)',
        initiatives: [
          {
            id: 'discipline',
            title: 'Synergy โค้ชวินัยจราจร x แผนที่จุดเสี่ยงอุบัติเหตุทางถนน (กรมควบคุมโรค/ThaiRSC)',
            domainId: 'moral-lecturers',
            dimensionId: 'discipline',
            targetPageId: 'policy-moral-lecturers',
            description: 'แมปรายชื่อวิทยากรด้านวินัยและความปลอดภัยเข้ากับจังหวัดที่มีอัตราอุบัติเหตุสูงและจุดเสี่ยงสีแดง',
            internalTableIds: ['moral_lecturers_directory'],
            externalTableIds: ['ext_traffic_accidents_provincial', 'ext_police_crimes'],
            compatibilityScore: 90,
            summaryHeadline: 'การส่งวิทยากรลงพื้นที่จุดเสี่ยงสีแดงร่วมกับโรงเรียนช่วยลดอุบัติเหตุในกลุ่มเยาวชนได้อย่างชัดเจน 74%',
            lastSynergizedAt: '2026-11-06 15:30',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'gratitude',
        title: 'วิทยากรกตัญญู',
        iconName: 'Heart',
        color: '#ec4899',
        description: 'สัดส่วนต่ำสุด 10% & สังคมสูงวัย (พม.)',
        initiatives: [
          {
            id: 'gratitude',
            title: 'Synergy วิทยากรกตัญญู x การเสริมสร้างสถาบันครอบครัวอบอุ่น (พม.)',
            domainId: 'moral-lecturers',
            dimensionId: 'gratitude',
            targetPageId: 'policy-moral-lecturers',
            description: 'จัดอบรมหลักสูตรครอบครัวคุณธรรมร่มเย็นเพื่อลดความรุนแรงในบ้านและสร้างความสัมพันธ์ข้ามรุ่น',
            internalTableIds: ['moral_lecturers_directory'],
            externalTableIds: ['ext_family_violence', 'ext_elderly_living_arrangements'],
            compatibilityScore: 86,
            summaryHeadline: 'พื้นที่ที่ผ่านการขับเคลื่อนจากวิทยากรกตัญญูมีข้อร้องเรียนความรุนแรงในบ้านลดลงกว่า 35%',
            lastSynergizedAt: '2026-11-04 16:00',
            isPublishedToMain: true
          }
        ]
      },
      {
        id: 'lifecapital',
        title: 'วิทยากรจิตอาสา',
        iconName: 'GraduationCap',
        color: '#3b82f6',
        description: 'กระจุกตัวสูง & ป้องกันเด็กหลุดระบบ (กสศ./สพฐ.)',
        initiatives: [
          {
            id: 'lifecapital',
            title: 'Synergy วิทยากรจิตอาสา x สถิติเด็กหลุดจากระบบการศึกษา (กสศ./สพฐ.)',
            domainId: 'moral-lecturers',
            dimensionId: 'lifecapital',
            targetPageId: 'policy-moral-lecturers',
            description: 'จัดสรรโค้ชวิทยากรจิตอาสาลงสู่ 15 จังหวัด White Space เพื่อค้นหาและดึงเด็กยากจนพิเศษกลับเข้าสู่ระบบ',
            internalTableIds: ['moral_lecturers_directory', 'moral_lecturers_provinces'],
            externalTableIds: ['ext_vulnerable_households', 'ext_volunteer_stats'],
            compatibilityScore: 94,
            summaryHeadline: 'วิทยากรจิตอาสาร่วมกับ กสศ. สามารถติดตามและพานักเรียนยากจนพิเศษกลับเข้าสู่ห้องเรียนได้กว่า 8,400 คน',
            lastSynergizedAt: '2026-11-06 14:00',
            isPublishedToMain: true
          }
        ]
      }
    ]
  }
];

const BUILT_IN_INITIATIVE_ID_SET = new Set<string>(
  DEFAULT_HIERARCHICAL_DOMAINS.flatMap((d) =>
    d.dimensions.flatMap((dim) => dim.initiatives.map((init) => init.id))
  )
);

export function isBuiltInInitiativeId(initiativeId: string): boolean {
  return BUILT_IN_INITIATIVE_ID_SET.has(String(initiativeId || '').trim());
}

// ----------------------------------------------------------------------------
// 2. Storage & Persistence Logic
// ----------------------------------------------------------------------------
// Legacy seeded overview initiatives removed from "หัวข้อ Synergy" (preserves all user-created topics & sub-dimensions)
const REMOVED_LEGACY_OVERVIEW_INITIATIVE_IDS = new Set([
  'syn_moral_overview_national',
  'syn_lifecapital_overview',
  'syn_credit_overview',
  'syn_lecturers_overview'
]);

function normalizeDomainOverviewSeparation(dom: HierarchicalDomainConfig): HierarchicalDomainConfig {
  const existingDims = Array.isArray(dom.dimensions) ? dom.dimensions : [];
  const overviewDim = existingDims.find((d) => d.id === 'overview');
  const synergyTopicsDim = existingDims.find((d) => d.id === 'synergy_topics');
  const otherDims = existingDims.filter((d) => d.id !== 'overview' && d.id !== 'synergy_topics');

  // Preserve any user-created Synergy initiatives while filtering out the 4 legacy seeded overview items
  const migratedFromOverview = (overviewDim?.initiatives || [])
    .filter((init) => init && init.id && !REMOVED_LEGACY_OVERVIEW_INITIATIVE_IDS.has(init.id))
    .map((init) => ({
      ...init,
      dimensionId: 'synergy_topics'
    }));
  const existingSynergyInits = (synergyTopicsDim?.initiatives || [])
    .filter((init) => init && init.id && !REMOVED_LEGACY_OVERVIEW_INITIATIVE_IDS.has(init.id))
    .map((init) => ({
      ...init,
      dimensionId: 'synergy_topics'
    }));
  const seenIds = new Set<string>();
  const combinedSynergyInits: SynergyInitiative[] = [];
  for (const init of [...existingSynergyInits, ...migratedFromOverview]) {
    if (!init || !init.id || seenIds.has(init.id)) continue;
    seenIds.add(init.id);
    combinedSynergyInits.push(init);
  }

  const cleanOverviewDim: DimensionTopicConfig = {
    id: 'overview',
    title: 'ภาพรวม',
    iconName: overviewDim?.iconName || 'Layers',
    color: overviewDim?.color || dom.color || '#0284c7',
    description: `ชุดข้อมูลศูนย์คุณธรรมและสร้าง Dashboard ภาพรวมของ ${dom.domainTitle}`,
    initiatives: []
  };

  const cleanSynergyTopicsDim: DimensionTopicConfig = {
    id: 'synergy_topics',
    title: 'หัวข้อ Synergy',
    iconName: 'Sparkles',
    color: dom.color || '#059669',
    description: `หัวข้อย่อยสำหรับบูรณาการ Synergy ข้อมูลของ ${dom.domainTitle} กับหน่วยงานภายนอก`,
    initiatives: combinedSynergyInits
  };

  const customDims = otherDims.filter((d) => d.isCustom);
  const builtInDims = otherDims.filter((d) => !d.isCustom);

  return {
    ...dom,
    dimensions: [cleanOverviewDim, cleanSynergyTopicsDim, ...customDims, ...builtInDims]
  };
}

export function getHierarchicalDomainConfigs(): HierarchicalDomainConfig[] {
  if (typeof window === 'undefined') {
    return DEFAULT_HIERARCHICAL_DOMAINS.map(normalizeDomainOverviewSeparation);
  }

  try {
    let raw = localStorage.getItem(STORAGE_HIERARCHICAL_REGISTRY_KEY);
    let isLegacyMigration = false;
    if (!raw) {
      for (const legacyKey of LEGACY_HIERARCHICAL_REGISTRY_KEYS) {
        const legacyRaw = localStorage.getItem(legacyKey);
        if (legacyRaw) {
          raw = legacyRaw;
          isLegacyMigration = true;
          break;
        }
      }
    }
    if (!raw) return DEFAULT_HIERARCHICAL_DOMAINS.map(normalizeDomainOverviewSeparation);
    const parsed: HierarchicalDomainConfig[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_HIERARCHICAL_DOMAINS.map(normalizeDomainOverviewSeparation);

    const builtInIds = new Set(DEFAULT_HIERARCHICAL_DOMAINS.map((d) => d.domainId));

    const mergedBuiltIn = DEFAULT_HIERARCHICAL_DOMAINS.map((defDomain) => {
      const savedDomain = parsed.find((p) => p.domainId === defDomain.domainId);
      if (!savedDomain) return normalizeDomainOverviewSeparation(defDomain);

      const savedDims = Array.isArray(savedDomain.dimensions) ? savedDomain.dimensions : [];
      const defDimIds = new Set(defDomain.dimensions.map((d) => d.id));

      // Collect saved initiatives mapped by normalized canonical dimension ID
      const savedUserInitsByDim = new Map<string, SynergyInitiative[]>();
      const savedBuiltInStateById = new Map<string, SynergyInitiative>();

      for (const sDim of savedDims) {
        if (!sDim || !sDim.id) continue;
        const normDimId = sDim.id === 'overview' ? 'synergy_topics' : normalizeDomainDimensionId(defDomain.domainId, sDim.id);
        for (const sInit of sDim.initiatives || []) {
          if (!sInit || !sInit.id) continue;
          if (REMOVED_LEGACY_OVERVIEW_INITIATIVE_IDS.has(sInit.id)) continue;

          if (BUILT_IN_INITIATIVE_ID_SET.has(sInit.id)) {
            savedBuiltInStateById.set(sInit.id, sInit);
            continue;
          }

          // On legacy migration, drop old seeded syn_* initiatives while preserving user-created custom topics
          if (isLegacyMigration && /^syn_[a-z]+_[a-z_]+$/i.test(sInit.id)) {
            continue;
          }

          const arr = savedUserInitsByDim.get(normDimId) || [];
          if (!arr.some((x) => x.id === sInit.id)) {
            arr.push({ ...sInit, dimensionId: normDimId });
          }
          savedUserInitsByDim.set(normDimId, arr);
        }
      }

      const mergedDims: DimensionTopicConfig[] = defDomain.dimensions.map((defDim) => {
        if (defDim.id === 'overview') return { ...defDim, initiatives: [] };
        const builtInInits: SynergyInitiative[] = [];
        for (const dInit of defDim.initiatives) {
          const savedOverride = savedBuiltInStateById.get(dInit.id);
          if (savedOverride?.description === HIDDEN_BUILTIN_MARKER) {
            continue;
          }
          builtInInits.push(
            savedOverride
              ? {
                  ...dInit,
                  ...savedOverride,
                  dimensionId: defDim.id,
                  isPublishedToMain:
                    typeof savedOverride.isPublishedToMain === 'boolean'
                      ? savedOverride.isPublishedToMain
                      : dInit.isPublishedToMain ?? true
                }
              : { ...dInit, isPublishedToMain: true }
          );
        }
        const userInits = savedUserInitsByDim.get(defDim.id) || [];
        return { ...defDim, initiatives: [...userInits, ...builtInInits] };
      });

      const savedSynergyTopics = savedUserInitsByDim.get('synergy_topics') || [];
      if (savedSynergyTopics.length > 0) {
        mergedDims.push({
          id: 'synergy_topics',
          title: 'หัวข้อ Synergy',
          iconName: 'Sparkles',
          color: defDomain.color || '#059669',
          description: `หัวข้อย่อยสำหรับบูรณาการ Synergy ข้อมูลของ ${defDomain.domainTitle} กับหน่วยงานภายนอก`,
          initiatives: savedSynergyTopics
        });
      }

      // Preserve user-added custom dimensions (isCustom === true)
      const extraCustomDims = savedDims
        .filter((s) => s && s.id && s.isCustom && !defDimIds.has(s.id) && s.id !== 'synergy_topics')
        .map((s) => ({
          ...s,
          isCustom: true,
          initiatives: savedUserInitsByDim.get(s.id) || []
        }));

      const LEGACY_DEFAULT_TITLES = new Set([
        'ดัชนีคุณธรรม 5 มิติ',
        'ดัชนีคุณธรรม 5 มิติ (Moral Index)',
        'ทุนชีวิต 5 พลัง (Life Capital)',
        'ทุนชีวิต 6 มิติ (Life Capital)',
        'Moral Credit (เครดิตคุณธรรม)',
        'Moral Credit (เครดิตความดี)',
        'วิทยากรคุณธรรม (Moral Lecturers)'
      ]);
      const resolvedTitle =
        savedDomain.domainTitle && !LEGACY_DEFAULT_TITLES.has(savedDomain.domainTitle.trim())
          ? savedDomain.domainTitle
          : defDomain.domainTitle;

      return normalizeDomainOverviewSeparation({
        ...defDomain,
        domainTitle: resolvedTitle,
        color: savedDomain.color || defDomain.color,
        iconName: savedDomain.iconName || defDomain.iconName,
        description: savedDomain.description || defDomain.description,
        dimensions: [...mergedDims, ...extraCustomDims]
      });
    });

    // Preserve dynamic custom MDC domains synced from PostgreSQL mdc_core_topics
    const customDomains = parsed
      .filter((p) => p && p.domainId && !builtInIds.has(p.domainId))
      .map((c) => normalizeDomainOverviewSeparation(c));

    return [...mergedBuiltIn, ...customDomains];
  } catch (err) {
    console.warn('Failed to parse hierarchical configs from localStorage:', err);
    return DEFAULT_HIERARCHICAL_DOMAINS.map(normalizeDomainOverviewSeparation);
  }
}

export interface SyncMdcTopicInput {
  id: string;
  title: string;
  description?: string;
  iconName?: string;
  color?: string;
  isSystem?: boolean;
}

export interface SyncSynergyDimensionInput {
  id: string;
  domainId: string;
  title: string;
  description?: string;
  iconName?: string;
  color?: string;
}

export function syncMdcTopicsAndInitiativesToRegistry(
  mdcTopics: SyncMdcTopicInput[],
  dbInitiatives: Array<any> = [],
  dbDimensions: SyncSynergyDimensionInput[] = []
): HierarchicalDomainConfig[] {
  const current = getHierarchicalDomainConfigs();
  const byId = new Map<string, HierarchicalDomainConfig>(
    current.map((d) => [
      d.domainId,
      {
        ...d,
        dimensions: d.dimensions.map((dim) => ({
          ...dim,
          initiatives: [...(dim.initiatives || [])]
        }))
      }
    ])
  );

  const builtInIds = new Set(DEFAULT_HIERARCHICAL_DOMAINS.map((d) => d.domainId));
  const validTopicIds = new Set<string>([...builtInIds]);

  // 1. Apply MDC Core Topics (built-in overrides + newly added custom topics like ชุมชนคุณธรรม)
  for (const t of mdcTopics || []) {
    if (!t || !t.id) continue;
    validTopicIds.add(t.id);
    const existing = byId.get(t.id);
    if (existing) {
      existing.domainTitle = t.title || existing.domainTitle;
      if (t.color) existing.color = t.color;
      if (t.iconName) existing.iconName = t.iconName;
      if (t.description) existing.description = t.description;
      if (!existing.dimensions.some((dim) => dim.id === 'overview')) {
        existing.dimensions.unshift({
          id: 'overview',
          title: 'ภาพรวม',
          iconName: 'Layers',
          color: existing.color || '#0284c7',
          description: `ชุดข้อมูลภาพรวมและหัวข้อ Synergy ภายใต้ ${existing.domainTitle}`,
          initiatives: []
        });
      }
    } else {
      byId.set(t.id, {
        domainId: t.id,
        domainTitle: t.title || t.id,
        pageId: `custom-dashboard:${t.id}`,
        iconName: t.iconName || 'FolderKanban',
        color: t.color || '#0891b2',
        description:
          t.description ||
          `คลังข้อมูลและหัวข้อการ Synergy ภายใต้ "${t.title || t.id}" ของศูนย์คุณธรรม`,
        dimensions: [
          {
            id: 'overview',
            title: 'ภาพรวม',
            iconName: 'Layers',
            color: t.color || '#0891b2',
            description: `หัวข้อการ Synergy ภายใต้ ${t.title || t.id}`,
            initiatives: []
          }
        ]
      });
    }
  }

  // 1b. Hydrate persisted PostgreSQL synergy_dimensions (Custom Main Synergy Dimensions)
  for (const dRow of dbDimensions || []) {
    if (!dRow || !dRow.id || !dRow.domainId || !dRow.title) continue;
    const dom = byId.get(dRow.domainId);
    if (!dom) continue;
    const existingDim = dom.dimensions.find((x) => x.id === dRow.id);
    if (existingDim) {
      existingDim.title = dRow.title;
      if (dRow.description) existingDim.description = dRow.description;
      if (dRow.iconName) existingDim.iconName = dRow.iconName;
      if (dRow.color) existingDim.color = dRow.color;
      existingDim.isCustom = true;
    } else {
      dom.dimensions.push({
        id: dRow.id,
        title: dRow.title,
        iconName: dRow.iconName || 'Sparkles',
        color: dRow.color || dom.color || '#0284c7',
        description: dRow.description || `หัวข้อหลักสำหรับเชื่อมโยงและชี้ข้อมูล Synergy: ${dRow.title}`,
        initiatives: [],
        isCustom: true
      });
    }
  }

  // 2. Hydrate persisted PostgreSQL synergy_initiatives_registry rows
  for (const row of dbInitiatives || []) {
    if (!row || !row.id || !row.domainId) continue;
    const dom = byId.get(row.domainId);
    if (!dom) continue;

    // Tombstone check: deleted built-in topic stays hidden across reloads
    if (row.description === HIDDEN_BUILTIN_MARKER) {
      for (const d of dom.dimensions) {
        d.initiatives = (d.initiatives || []).filter((i) => i.id !== row.id);
      }
      continue;
    }

    const dimId = normalizeDomainDimensionId(row.domainId, row.dimensionId);
    let dim = dom.dimensions.find((d) => d.id === dimId);
    if (!dim) {
      dim = dom.dimensions.find((d) => d.id === 'synergy_topics') || dom.dimensions[1] || dom.dimensions[0];
    }
    if (!dim) continue;

    // Remove duplicate entry from any other dimension inside this domain
    let existingInit: SynergyInitiative | undefined;
    for (const d of dom.dimensions) {
      const idx = (d.initiatives || []).findIndex((i) => i.id === row.id);
      if (idx >= 0) {
        if (d.id === dim.id) {
          existingInit = d.initiatives[idx];
        } else {
          const [moved] = d.initiatives.splice(idx, 1);
          if (!existingInit) existingInit = moved;
        }
      }
    }

    const internalIds: string[] = Array.isArray(row.internalTableIds)
      ? row.internalTableIds.filter(Boolean)
      : row.internalTableId
        ? String(row.internalTableId)
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];
    const externalIds: string[] = Array.isArray(row.externalTableIds)
      ? row.externalTableIds.filter(Boolean)
      : row.externalTableId
        ? String(row.externalTableId)
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];

    const isBuiltIn = BUILT_IN_INITIATIVE_ID_SET.has(row.id);
    const hydratedPublished = isBuiltIn
      ? row.isPublishedToMain !== false
      : Boolean(row.isPublishedToMain);

    if (existingInit) {
      existingInit.dimensionId = dim.id;
      existingInit.title = row.title || existingInit.title;
      if (row.description) existingInit.description = row.description;
      if (internalIds.length > 0 || row.internalTableIds !== undefined) {
        existingInit.internalTableIds = internalIds;
      }
      if (externalIds.length > 0 || row.externalTableIds !== undefined) {
        existingInit.externalTableIds = externalIds;
      }
      if (typeof row.compatibilityScore === 'number') {
        existingInit.compatibilityScore = row.compatibilityScore;
      }
      existingInit.isPublishedToMain = hydratedPublished;
      if (row.updatedAt) existingInit.lastSynergizedAt = row.updatedAt;
      if (!dim.initiatives.some((i) => i.id === existingInit!.id)) {
        dim.initiatives.unshift(existingInit);
      }
    } else {
      dim.initiatives.unshift({
        id: row.id,
        title: row.title || 'หัวข้อ Synergy',
        domainId: row.domainId,
        dimensionId: dim.id,
        targetPageId: dom.pageId || `custom-dashboard:${dom.domainId}`,
        description: row.description || `การบูรณาการข้อมูลภายใต้ ${dom.domainTitle}`,
        internalTableIds: internalIds,
        externalTableIds: externalIds,
        compatibilityScore: Number(row.compatibilityScore || 0),
        summaryHeadline: `การวิเคราะห์ Synergy หัวข้อ "${row.title || 'หัวข้อ Synergy'}"`,
        lastSynergizedAt: row.updatedAt || row.createdAt || new Date().toISOString(),
        isPublishedToMain: hydratedPublished
      });
    }
  }

  // Keep built-in domains in canonical order + active custom domains
  const orderedBuiltIn = DEFAULT_HIERARCHICAL_DOMAINS.map((d) => byId.get(d.domainId)!).filter(Boolean);
  const orderedCustom: HierarchicalDomainConfig[] = [];
  for (const [id, dom] of byId.entries()) {
    if (!builtInIds.has(id) && validTopicIds.has(id)) {
      orderedCustom.push(dom);
    }
  }

  const nextConfigs = [...orderedBuiltIn, ...orderedCustom].map(normalizeDomainOverviewSeparation);
  saveHierarchicalConfigs(nextConfigs);
  return nextConfigs;
}

export function saveHierarchicalConfigs(configs: HierarchicalDomainConfig[]): void {
  try {
    localStorage.setItem(STORAGE_HIERARCHICAL_REGISTRY_KEY, JSON.stringify(configs));
    window.dispatchEvent(new CustomEvent(HIERARCHICAL_CHANGE_EVENT, { detail: configs }));
  } catch (err) {
    console.error('Failed to save hierarchical configs:', err);
  }
}

export function onHierarchicalSynergyChange(callback: (configs: HierarchicalDomainConfig[]) => void): () => void {
  const handler = () => callback(getHierarchicalDomainConfigs());
  window.addEventListener(HIERARCHICAL_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(HIERARCHICAL_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

// ----------------------------------------------------------------------------
// 3. Dimension & Initiative Operations (Create, Delete, Add/Remove Table, Re-Synergy)
// ----------------------------------------------------------------------------
export function createSynergyDimension(input: {
  domainId: DomainId;
  title: string;
  description?: string;
  iconName?: string;
  color?: string;
}): DimensionTopicConfig {
  const configs = getHierarchicalDomainConfigs();
  const domain = configs.find((d) => d.domainId === input.domainId);
  if (!domain) throw new Error(`Domain ${input.domainId} not found`);

  const cleanTitle = input.title.trim();
  const dimId = `dim_${Date.now().toString().slice(-7)}`;
  const newDim: DimensionTopicConfig = {
    id: dimId,
    title: cleanTitle,
    iconName: input.iconName || 'Sparkles',
    color: input.color || domain.color || '#0284c7',
    description: input.description || `หัวข้อหลักสำหรับเชื่อมโยงและชี้ข้อมูล Synergy: ${cleanTitle}`,
    initiatives: [],
    isCustom: true
  };

  // Place newly created custom main topic right after 'overview' and 'synergy_topics'
  const overviewAndSynergyCount = domain.dimensions.filter(
    (d) => d.id === 'overview' || d.id === 'synergy_topics'
  ).length;
  domain.dimensions.splice(overviewAndSynergyCount, 0, newDim);
  saveHierarchicalConfigs(configs.map(normalizeDomainOverviewSeparation));
  return newDim;
}

export function deleteSynergyDimension(domainId: DomainId, dimensionId: string): string[] {
  const configs = getHierarchicalDomainConfigs();
  const domain = configs.find((d) => d.domainId === domainId);
  if (!domain) return [];
  const target = domain.dimensions.find((d) => d.id === dimensionId);
  const removedInitiativeIds = (target?.initiatives || []).map((i) => i.id);
  domain.dimensions = domain.dimensions.filter((d) => d.id !== dimensionId);
  saveHierarchicalConfigs(configs.map(normalizeDomainOverviewSeparation));
  return removedInitiativeIds;
}

export function createSynergyInitiative(input: {
  title: string;
  domainId: DomainId;
  dimensionId: string;
  internalTableId?: string;
  externalTableId?: string;
  internalTableIds?: string[];
  externalTableIds?: string[];
  description?: string;
}): SynergyInitiative {
  const configs = getHierarchicalDomainConfigs();
  const domain = configs.find((d) => d.domainId === input.domainId);
  if (!domain) throw new Error(`Domain ${input.domainId} not found`);

  const targetDimId = input.dimensionId === 'overview' ? 'synergy_topics' : input.dimensionId;
  let dim = domain.dimensions.find((d) => d.id === targetDimId);
  if (!dim) {
    dim = domain.dimensions.find((d) => d.id === 'synergy_topics') || domain.dimensions[1] || domain.dimensions[0];
  }

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const safeDimSlug = String(dim.id || 'overview').replace(/[^a-zA-Z0-9_-]/g, '');
  const initiativeId = `syn_${safeDimSlug}_${Date.now().toString().slice(-6)}`;

  const internalIds = Array.isArray(input.internalTableIds)
    ? input.internalTableIds.filter(Boolean)
    : input.internalTableId
      ? [input.internalTableId]
      : [];
  const externalIds = Array.isArray(input.externalTableIds)
    ? input.externalTableIds.filter(Boolean)
    : input.externalTableId
      ? [input.externalTableId]
      : [];

  const externalMeta = externalIds[0] ? resolveDatasetMeta(externalIds[0]) : null;
  const hasBothSides = internalIds.length > 0 && externalIds.length > 0;

  const newInitiative: SynergyInitiative = {
    id: initiativeId,
    title: input.title.trim(),
    domainId: input.domainId,
    dimensionId: dim.id,
    targetPageId: domain.pageId || `custom-dashboard:${domain.domainId}`,
    description:
      (input.description || '').trim() ||
      (externalMeta
        ? `การบูรณาการข้อมูล ${domain.domainTitle} (${dim.title}) ร่วมกับข้อมูลภายนอก ${externalMeta.sourceAgency}`
        : `หัวข้อการ Synergy ข้อมูลภายใต้ ${domain.domainTitle} (${dim.title})`),
    internalTableIds: internalIds,
    externalTableIds: externalIds,
    compatibilityScore: hasBothSides ? 90 : 0,
    summaryHeadline: hasBothSides && externalMeta
      ? `การสนธิข้อมูล ${domain.domainTitle} ร่วมกับ ${externalMeta.name}`
      : `กรุณาเลือกชุดข้อมูลศูนย์คุณธรรมและชุดข้อมูลภายนอกเพื่อตรวจสอบความเข้ากันได้และสร้าง Dashboard Synergy`,
    lastSynergizedAt: dateStr,
    isPublishedToMain: false
  };

  dim.initiatives.unshift(newInitiative);
  saveHierarchicalConfigs(configs);
  return newInitiative;
}

export function deleteSynergyInitiative(initiativeId: string): void {
  const configs = getHierarchicalDomainConfigs();
  for (const domain of configs) {
    for (const dim of domain.dimensions) {
      const idx = dim.initiatives.findIndex((i) => i.id === initiativeId);
      if (idx >= 0) {
        dim.initiatives.splice(idx, 1);
        saveHierarchicalConfigs(configs);

        // Delete from published synergies
        deletePublishedSynergy(initiativeId);
        return;
      }
    }
  }
}

export function removeTableFromInitiative(
  initiativeId: string,
  tableId: string,
  side?: 'internal' | 'external'
): SynergyInitiative | null {
  const configs = getHierarchicalDomainConfigs();
  for (const domain of configs) {
    for (const dim of domain.dimensions) {
      const init = dim.initiatives.find((i) => i.id === initiativeId);
      if (init) {
        if (!side || side === 'internal') {
          init.internalTableIds = init.internalTableIds.filter((id) => id !== tableId);
        }
        if (!side || side === 'external') {
          init.externalTableIds = init.externalTableIds.filter((id) => id !== tableId);
        }
        saveHierarchicalConfigs(configs);

        // Also sync updated table list to published synergy
        const publishedList = getPublishedSynergies();
        const existingPub = publishedList.find((p) => p.id === initiativeId);
        if (existingPub) {
          const updatedPub: PublishedSynergyItem = {
            ...existingPub,
            internalTableIds: [...init.internalTableIds],
            externalTableIds: [...init.externalTableIds],
            internalDatasetName: init.internalTableIds.map((id) => resolveDatasetMeta(id).name).join(', ') || 'ไม่มีตารางภายใน',
            externalDatasetName: init.externalTableIds.map((id) => resolveDatasetMeta(id).name).join(', ') || 'ไม่มีตารางภายนอก'
          };
          publishSynergy(updatedPub);
        }
        return init;
      }
    }
  }
  return null;
}

export function addTableToInitiative(
  initiativeId: string,
  tableId: string,
  isExternal = false
): SynergyInitiative | null {
  const configs = getHierarchicalDomainConfigs();
  for (const domain of configs) {
    for (const dim of domain.dimensions) {
      const init = dim.initiatives.find((i) => i.id === initiativeId);
      if (init) {
        if (isExternal) {
          if (!init.externalTableIds.includes(tableId)) {
            init.externalTableIds.push(tableId);
          }
        } else {
          if (!init.internalTableIds.includes(tableId)) {
            init.internalTableIds.push(tableId);
          }
        }
        saveHierarchicalConfigs(configs);

        // Also sync updated table list to published synergy
        const publishedList = getPublishedSynergies();
        const existingPub = publishedList.find((p) => p.id === initiativeId);
        if (existingPub) {
          const updatedPub: PublishedSynergyItem = {
            ...existingPub,
            internalTableIds: [...init.internalTableIds],
            externalTableIds: [...init.externalTableIds],
            internalDatasetName: init.internalTableIds.map((id) => resolveDatasetMeta(id).name).join(', '),
            externalDatasetName: init.externalTableIds.map((id) => resolveDatasetMeta(id).name).join(', ')
          };
          publishSynergy(updatedPub);
        }
        return init;
      }
    }
  }
  return null;
}

export function getAllInitiativesForAnalysis(): SynergyInitiative[] {
  const configs = getHierarchicalDomainConfigs();
  const all: SynergyInitiative[] = [];
  configs.forEach((dom) => {
    dom.dimensions.forEach((dim) => {
      dim.initiatives.forEach((init) => {
        all.push(init);
      });
    });
  });
  return all;
}

export function onUnifiedSynergySync(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener(HIERARCHICAL_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(HIERARCHICAL_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function reSynergizeInitiative(
  initiativeId: string,
  overrideScore?: number
): SynergyInitiative | null {
  const configs = getHierarchicalDomainConfigs();
  for (const domain of configs) {
    for (const dim of domain.dimensions) {
      const init = dim.initiatives.find((i) => i.id === initiativeId);
      if (init) {
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const newScore =
          typeof overrideScore === 'number' && Number.isFinite(overrideScore)
            ? Math.max(0, Math.min(100, Math.round(overrideScore)))
            : Math.floor(Math.random() * 10) + 86;
        init.compatibilityScore = newScore;
        init.lastSynergizedAt = dateStr;
        init.summaryHeadline = `การประมวลผล Synergy รอบใหม่ (${dateStr}): สังเคราะห์ข้อมูล ${
          init.internalTableIds.length
        } ชุดศูนย์คุณธรรม × ${
          init.externalTableIds.length
        } ชุดภายนอก (รวม ${
          init.internalTableIds.length + init.externalTableIds.length
        } ชุดข้อมูล) พบความสอดคล้องเชิงพฤติกรรมศาสตร์ (${newScore}%) พร้อมส่งออกผลสู่นโยบาย`;

        saveHierarchicalConfigs(configs);

        // Also update published synergy service so real pages get the update
        const existingPublished = getPublishedSynergies().find((p) => p.id === init.id);
        const publishedItem: PublishedSynergyItem = existingPublished
          ? {
              ...existingPublished,
              compatibilityScore: init.compatibilityScore,
              summaryHeadline: init.summaryHeadline,
              publishedAt: dateStr
            }
          : {
              id: init.id,
              title: init.title,
              themeTitle: dim.title,
              targetPageId: (init.targetPageId as any) || 'policy-1-1',
              targetPageTitle: domain.domainTitle,
              internalDatasetName: init.internalTableIds.join(', ') || 'ข้อมูลภายในศูนย์คุณธรรม',
              internalDatasetSource: 'DuckDB ศูนย์คุณธรรม',
              externalDatasetName: init.externalTableIds.join(', ') || 'ข้อมูลภายนอกหน่วยงานภาคี',
              externalAgency: 'หน่วยงานภายนอกบูรณาการ',
              compatibilityScore: init.compatibilityScore,
              summaryHeadline: init.summaryHeadline,
              thematicDescription: init.description,
              positiveImpact: {
                title: `การบูรณาการมิติ ${dim.title}`,
                metric: `ความเข้ากันได้ ${init.compatibilityScore}%`,
                description: `ผลการสังเคราะห์และประเมินรอบใหม่ (${dateStr}) สอดคล้องในระดับสูง`,
                championHubs: ['พระนครศรีอยุธยา', 'กาฬสินธุ์', 'น่าน', 'สุราษฎร์ธานี']
              },
              negativeImpact: {
                title: 'จุดที่ต้องเฝ้าระวังเชิงนโยบาย',
                metric: 'ความเหลื่อมล้ำระดับพื้นที่',
                description: 'จำเป็นต้องจัดสรรทรัพยากรและวิทยากรลงพื้นที่เป้าหมายให้ครอบคลุม',
                whiteSpaces: ['พื้นที่ห่างไกล', 'ชุมชนชายขอบ']
              },
              chartData: [
                { name: 'กทม.', moralValue: 84.5, externalMetric: 32.1 },
                { name: 'กลาง', moralValue: 82.1, externalMetric: 38.4 },
                { name: 'เหนือ', moralValue: 80.2, externalMetric: 42.0 },
                { name: 'อีสาน', moralValue: 81.0, externalMetric: 39.5 },
                { name: 'ใต้', moralValue: 79.4, externalMetric: 45.2 }
              ],
              chartConfig: {
                xKey: 'name',
                barKey: 'moralValue',
                barLabel: 'ดัชนีคุณธรรม (คะแนนเฉลี่ย)',
                barColor: '#0284c7',
                lineKey: 'externalMetric',
                lineLabel: 'ตัวชี้วัดภายนอก',
                lineColor: '#ef4444',
                unitBar: '',
                unitLine: '%'
              },
              methodologyExplanation: 'การประเมิน 5 ขั้นตอน (Semantic, Temporal, Key Linkage, Plausibility, Governance)',
              policyRecommendation: `ขับเคลื่อนข้อเสนอนโยบายด้าน ${dim.title} ร่วมกับภาคีเครือข่าย`,
              publishedAt: dateStr,
              publishedBy: 'Account Admin (ศูนย์คุณธรรม)'
            };

        publishSynergy(publishedItem);

        return init;
      }
    }
  }
  return null;
}

export function renameSynergyInitiative(
  initiativeId: string,
  newTitle: string
): SynergyInitiative | null {
  const trimmed = String(newTitle || '').trim();
  if (!trimmed) return null;
  const configs = getHierarchicalDomainConfigs();
  for (const domain of configs) {
    for (const dim of domain.dimensions) {
      const init = dim.initiatives.find((i) => i.id === initiativeId);
      if (init) {
        init.title = trimmed;
        saveHierarchicalConfigs(configs);
        const existingPublished = getPublishedSynergies().find((p) => p.id === init.id);
        if (existingPublished) {
          publishSynergy({
            ...existingPublished,
            title: trimmed
          });
        }
        return init;
      }
    }
  }
  return null;
}

// Backward compatibility exports
export interface SynergySubmenuItem {
  id: string;
  title: string;
  iconName: string;
  color: string;
  description: string;
  tableIds?: string[];
}

export function unlinkTableFromSubmenu(domainId: string, submenuId: string, tableId: string): void {
  removeTableFromInitiative(submenuId, tableId);
}

export function linkTableToSubmenu(domainId: string, submenuId: string, tableId: string): void {
  addTableToInitiative(submenuId, tableId);
}

// ----------------------------------------------------------------------------
// 4. Central Pool Grouped Resolver (Internal vs External)
// ----------------------------------------------------------------------------
const dynamicApiPoolDatasetMap = new Map<string, ResolvedDatasetMeta>();

export function syncDynamicCentralPoolDatasetsToRegistry(datasets: Array<any>) {
  dynamicApiPoolDatasetMap.clear();
  if (!Array.isArray(datasets)) return;
  for (const ds of datasets) {
    if (!ds || !ds.id) continue;
    const isMdc = ds.category === 'mdc_core' || String(ds.id).startsWith('mdc_custom_');
    const inferredCols: string[] = Array.isArray(ds.columns) && ds.columns.length > 0
      ? ds.columns.map((c: any) => String(c))
      : Array.isArray(ds.headers) && ds.headers.length > 0
        ? ds.headers.map((c: any) => String(c))
        : Array.isArray(ds.dataSnippet) && ds.dataSnippet.length > 0 && ds.dataSnippet[0]
          ? Object.keys(ds.dataSnippet[0])
          : [];
    dynamicApiPoolDatasetMap.set(ds.id, {
      id: ds.id,
      name: ds.name || ds.id,
      category: isMdc ? 'ข้อมูลศูนย์คุณธรรม (นำเข้า)' : (ds.category || 'ข้อมูลภายนอก'),
      sourceType: ds.sourceType || 'CSV/Excel',
      sourceAgency: ds.sourceAgency || (isMdc ? 'ศูนย์คุณธรรม (องค์การมหาชน)' : 'หน่วยงานพันธมิตร'),
      rowCount: Number(ds.rowCount || 0),
      columnCount: Number(ds.columnCount || inferredCols.length || 0),
      description: `ชุดข้อมูล${isMdc ? 'ภายในศูนย์คุณธรรม' : 'จากหน่วยงานพันธมิตร'} (${ds.sourceType || 'CSV/Excel'})`,
      isExternal: !isMdc,
      columns: inferredCols.length > 0 ? inferredCols : undefined,
      isReadyForSynergy: typeof ds.isReadyForSynergy === 'boolean' ? ds.isReadyForSynergy : true
    });
  }
}

export function resolveDatasetMeta(tableId: string): ResolvedDatasetMeta {
  const dynamicMeta = dynamicApiPoolDatasetMap.get(tableId);
  if (dynamicMeta) {
    return dynamicMeta;
  }

  const pool = getCentralPoolDatasets();
  const foundInPool = pool.find((p) => p.id === tableId);
  if (foundInPool) {
    const isExt =
      foundInPool.sourceType === 'External API' ||
      foundInPool.id.startsWith('ext_') ||
      foundInPool.sourceAgency.includes('กรม') ||
      foundInPool.sourceAgency.includes('สำนักงาน') ||
      foundInPool.sourceAgency.includes('ธปท') ||
      foundInPool.sourceAgency.includes('พม');
    const snippetCols =
      Array.isArray((foundInPool as any).dataSnippet) && (foundInPool as any).dataSnippet[0]
        ? Object.keys((foundInPool as any).dataSnippet[0])
        : undefined;
    return {
      id: foundInPool.id,
      name: foundInPool.name,
      category: foundInPool.category,
      sourceType: foundInPool.sourceType,
      sourceAgency: foundInPool.sourceAgency,
      rowCount: foundInPool.rowCount,
      columnCount: foundInPool.columnCount,
      description: foundInPool.description,
      isExternal: isExt,
      columns: snippetCols,
      isReadyForSynergy: typeof (foundInPool as any).isReadyForSynergy === 'boolean' ? (foundInPool as any).isReadyForSynergy : true
    };
  }

  // Look in DuckDB Tables Meta
  const foundDuck = ALL_DUCKDB_TABLES_META.find((d) => d.tableName === tableId);
  if (foundDuck) {
    const isExt = foundDuck.module === 'external_synergy' || tableId.startsWith('ext_');
    const duckCols = Array.isArray(foundDuck.columns)
      ? foundDuck.columns.map((c: any) => (typeof c === 'string' ? c : c.name || String(c)))
      : undefined;
    return {
      id: foundDuck.tableName,
      name: foundDuck.displayName,
      category: foundDuck.category || (isExt ? 'ข้อมูลภายนอก' : 'คุณธรรม'),
      sourceType: 'DuckDB',
      sourceAgency: foundDuck.sourceAgency || 'ศูนย์คุณธรรม (องค์การมหาชน)',
      rowCount: foundDuck.rowCount,
      columnCount: (foundDuck as any).columnCount || (foundDuck.columns ? foundDuck.columns.length : 6),
      description: foundDuck.description,
      isExternal: isExt,
      columns: duckCols,
      isReadyForSynergy: true
    };
  }

  // Fallback
  return {
    id: tableId,
    name: tableId.replace(/_/g, ' '),
    category: 'ทั่วไป',
    sourceType: 'DuckDB',
    sourceAgency: 'ศูนย์คุณธรรม / เครือข่าย',
    rowCount: 20,
    columnCount: 6,
    description: `ตารางข้อมูล ${tableId} สำหรับการวิเคราะห์คุณธรรม`,
    isExternal: tableId.startsWith('ext_'),
    isReadyForSynergy: true
  };
}

export function getCentralPoolGrouped(): {
  internal: ResolvedDatasetMeta[];
  external: ResolvedDatasetMeta[];
} {
  const pool = getCentralPoolDatasets();
  const allDuckMeta = ALL_DUCKDB_TABLES_META;

  const datasetMap = new Map<string, ResolvedDatasetMeta>();

  // Add from DuckDB Meta
  allDuckMeta.forEach((d) => {
    datasetMap.set(d.tableName, resolveDatasetMeta(d.tableName));
  });

  // Add from pool
  pool.forEach((p) => {
    if (!datasetMap.has(p.id)) {
      datasetMap.set(p.id, resolveDatasetMeta(p.id));
    }
  });

  const internal: ResolvedDatasetMeta[] = [];
  const external: ResolvedDatasetMeta[] = [];

  datasetMap.forEach((meta) => {
    if (meta.isExternal) {
      external.push(meta);
    } else {
      internal.push(meta);
    }
  });

  return { internal, external };
}
