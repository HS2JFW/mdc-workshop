import React from 'react';
import {
  Home,
  Landmark,
  GraduationCap,
  Users,
  Stethoscope,
  Leaf,
  Coins,
  Sparkles,
  HeartHandshake,
  Scale,
  Cpu,
  ShieldCheck,
  Bus,
  Palette,
  HandHeart,
  Building2,
  Sprout,
  MapPin,
  Award,
  BarChart3,
  type LucideIcon
} from 'lucide-react';
import { renderMdcTopicIcon } from './MdcCoreTopicFormCard';

export interface SystemCardPreset {
  domainId: 'life-capital' | 'moral-index' | 'moral-lecturers' | 'moral-credit';
  pageId: string;
  cardTitle: string;
  cardSubtitle: string;
  buttonLabel: string;
  accentColor: string;
  rimColor: string;
  rimDark: string;
  cardBg: string;
  cardBorderOuter: string;
  cardBorderInner: string;
  imageUrl: string;
  tooltip: string;
}

/**
 * 4 การ์ดหลักเรียงตามลำดับใน SYNERGY (5 โดเมน):
 * 1. ดัชนีคุณธรรม (วัด • ศรัทธา)
 * 2. ทุนชีวิต (บ้าน • ครอบครัว)
 * 3. Moral Credit (เครดิตความดี)
 * 4. วิทยากรคุณธรรม (โรงเรียน • ปัญญา)
 */
export const DEFAULT_SYSTEM_CARD_PRESETS: SystemCardPreset[] = [
  {
    domainId: 'moral-index',
    pageId: 'policy-1-1',
    cardTitle: 'ดัชนีคุณธรรม',
    cardSubtitle: '(วัด • ศรัทธา)',
    buttonLabel: 'ดัชนีคุณธรรม',
    accentColor: '#e5a00d',
    rimColor: '#f5be35',
    rimDark: '#b47400',
    cardBg: 'linear-gradient(180deg, #fffdf4 0%, #fff7db 100%)',
    cardBorderOuter: '#f7dfa0',
    cardBorderInner: '#fbf0cc',
    imageUrl: '/theme/baworn_card_wat.png',
    tooltip: 'วัดเผยแผ่ธรรมะนำพาสู่ดัชนีคุณธรรม'
  },
  {
    domainId: 'life-capital',
    pageId: 'policy-1-2',
    cardTitle: 'ทุนชีวิต',
    cardSubtitle: '(บ้าน • ครอบครัว)',
    buttonLabel: 'ทุนชีวิต',
    accentColor: '#f27024',
    rimColor: '#fb8c3c',
    rimDark: '#c2410c',
    cardBg: 'linear-gradient(180deg, #fffaf6 0%, #fff1e6 100%)',
    cardBorderOuter: '#fbd3b6',
    cardBorderInner: '#fde7d6',
    imageUrl: '/theme/baworn_card_ban.png',
    tooltip: 'บ้านบ่มเพาะภูมิคุ้มกันทางใจสู่ทุนชีวิต'
  },
  {
    domainId: 'moral-credit',
    pageId: 'policy-moral-credit',
    cardTitle: 'Moral Credit',
    cardSubtitle: '(เครดิตความดี)',
    buttonLabel: 'Moral Credit',
    accentColor: '#38a14c',
    rimColor: '#52b862',
    rimDark: '#237532',
    cardBg: 'linear-gradient(180deg, #f6fdf7 0%, #e7f8ea 100%)',
    cardBorderOuter: '#bfe6c6',
    cardBorderInner: '#dbf2df',
    imageUrl: '/theme/baworn_card_com.png',
    tooltip: 'ชุมชนส่งเสริมความดีเปลี่ยนเป็นคะแนนกับ Moral Credit'
  },
  {
    domainId: 'moral-lecturers',
    pageId: 'policy-moral-lecturers',
    cardTitle: 'วิทยากรคุณธรรม',
    cardSubtitle: '(โรงเรียน • ปัญญา)',
    buttonLabel: 'วิทยากรคุณธรรม',
    accentColor: '#2563eb',
    rimColor: '#3b82f6',
    rimDark: '#1d4ed8',
    cardBg: 'linear-gradient(180deg, #f7fbff 0%, #eaf3ff 100%)',
    cardBorderOuter: '#bed8fa',
    cardBorderInner: '#dceafe',
    imageUrl: '/theme/baworn_card_sch.png',
    tooltip: 'โรงเรียนเป็นจุดเริ่มต้นของการสร้างวิทยากรคุณธรรม'
  }
];

export interface TopicImageTemplate {
  id: string; // e.g. 'tpl:home'
  label: string;
  imageSrc: string;
  Icon: LucideIcon;
  accent: string;
  accentDark: string;
  glow: string;
  badgeBg: string;
  sparkle: string;
}

/**
 * เทมเพลตโมเดล 3 มิติบนแท่นกลม 20 รูปแบบ สำหรับเลือกเวลาเพิ่ม/แก้ไขหัวข้อ
 */
export const TOPIC_IMAGE_TEMPLATES: TopicImageTemplate[] = [
  { id: 'tpl:home', label: 'บ้าน / ครอบครัว', imageSrc: '/theme/baworn_card_ban.png', Icon: Home, accent: '#f97316', accentDark: '#c2410c', glow: '#fed7aa', badgeBg: 'linear-gradient(145deg,#fb923c,#ea580c)', sparkle: '#fb923c' },
  { id: 'tpl:temple', label: 'วัด / ศาสนสถาน', imageSrc: '/theme/baworn_card_wat.png', Icon: Landmark, accent: '#eab308', accentDark: '#a16207', glow: '#fef08a', badgeBg: 'linear-gradient(145deg,#facc15,#ca8a04)', sparkle: '#eab308' },
  { id: 'tpl:school', label: 'โรงเรียน / การศึกษา', imageSrc: '/theme/baworn_card_sch.png', Icon: GraduationCap, accent: '#2563eb', accentDark: '#1d4ed8', glow: '#bfdbfe', badgeBg: 'linear-gradient(145deg,#3b82f6,#1d4ed8)', sparkle: '#60a5fa' },
  { id: 'tpl:community', label: 'ชุมชน / เครือข่าย', imageSrc: '/theme/baworn_card_com.png', Icon: Users, accent: '#16a34a', accentDark: '#15803d', glow: '#bbf7d0', badgeBg: 'linear-gradient(145deg,#4ade80,#16a34a)', sparkle: '#4ade80' },
  { id: 'tpl:hospital', label: 'สาธารณสุข / สุขภาวะ', imageSrc: '/theme/tpl_hospital.png', Icon: Stethoscope, accent: '#e11d48', accentDark: '#be123c', glow: '#fecdd3', badgeBg: 'linear-gradient(145deg,#fb7185,#e11d48)', sparkle: '#fb7185' },
  { id: 'tpl:environment', label: 'สิ่งแวดล้อม / สีเขียว', imageSrc: '/theme/tpl_environment.png', Icon: Leaf, accent: '#059669', accentDark: '#047857', glow: '#a7f3d0', badgeBg: 'linear-gradient(145deg,#34d399,#059669)', sparkle: '#34d399' },
  { id: 'tpl:economy', label: 'เศรษฐกิจพอเพียง / การเงิน', imageSrc: '/theme/tpl_economy.png', Icon: Coins, accent: '#d97706', accentDark: '#b45309', glow: '#fde68a', badgeBg: 'linear-gradient(145deg,#fbbf24,#d97706)', sparkle: '#fbbf24' },
  { id: 'tpl:youth', label: 'เยาวชน / คนรุ่นใหม่', imageSrc: '/theme/tpl_youth.png', Icon: Sparkles, accent: '#7c3aed', accentDark: '#6d28d9', glow: '#ddd6fe', badgeBg: 'linear-gradient(145deg,#a78bfa,#7c3aed)', sparkle: '#a78bfa' },
  { id: 'tpl:elderly', label: 'ผู้สูงอายุ / ดูแลกัน', imageSrc: '/theme/tpl_elderly.png', Icon: HeartHandshake, accent: '#db2777', accentDark: '#be185d', glow: '#fbcfe8', badgeBg: 'linear-gradient(145deg,#f472b6,#db2777)', sparkle: '#f472b6' },
  { id: 'tpl:justice', label: 'ความยุติธรรม / สุจริต', imageSrc: '/theme/tpl_justice.png', Icon: Scale, accent: '#4f46e5', accentDark: '#4338ca', glow: '#c7d2fe', badgeBg: 'linear-gradient(145deg,#818cf8,#4f46e5)', sparkle: '#818cf8' },
  { id: 'tpl:digital', label: 'ดิจิทัล / เทคโนโลยี', imageSrc: '/theme/tpl_digital.png', Icon: Cpu, accent: '#0891b2', accentDark: '#0e7490', glow: '#a5f3fc', badgeBg: 'linear-gradient(145deg,#22d3ee,#0891b2)', sparkle: '#22d3ee' },
  { id: 'tpl:safety', label: 'ความปลอดภัย / ภูมิคุ้มกัน', imageSrc: '/theme/tpl_safety.png', Icon: ShieldCheck, accent: '#0284c7', accentDark: '#0369a1', glow: '#bae6fd', badgeBg: 'linear-gradient(145deg,#38bdf8,#0284c7)', sparkle: '#38bdf8' },
  { id: 'tpl:transport', label: 'คมนาคม / วินัยจราจร', imageSrc: '/theme/tpl_transport.png', Icon: Bus, accent: '#0d9488', accentDark: '#0f766e', glow: '#99f6e4', badgeBg: 'linear-gradient(145deg,#2dd4bf,#0d9488)', sparkle: '#2dd4bf' },
  { id: 'tpl:culture', label: 'ศิลปะ / วัฒนธรรม', imageSrc: '/theme/tpl_culture.png', Icon: Palette, accent: '#c026d3', accentDark: '#a21caf', glow: '#f5d0fe', badgeBg: 'linear-gradient(145deg,#e879f9,#c026d3)', sparkle: '#e879f9' },
  { id: 'tpl:volunteer', label: 'จิตอาสา / แบ่งปัน', imageSrc: '/theme/tpl_volunteer.png', Icon: HandHeart, accent: '#f43f5e', accentDark: '#be123c', glow: '#fecdd3', badgeBg: 'linear-gradient(145deg,#fb7185,#f43f5e)', sparkle: '#fda4af' },
  { id: 'tpl:organization', label: 'องค์กร / หน่วยงาน', imageSrc: '/theme/tpl_organization.png', Icon: Building2, accent: '#2563eb', accentDark: '#1e40af', glow: '#bfdbfe', badgeBg: 'linear-gradient(145deg,#60a5fa,#2563eb)', sparkle: '#60a5fa' },
  { id: 'tpl:agriculture', label: 'เกษตร / ความมั่นคงอาหาร', imageSrc: '/theme/tpl_agriculture.png', Icon: Sprout, accent: '#65a30d', accentDark: '#4d7c0f', glow: '#d9f99d', badgeBg: 'linear-gradient(145deg,#a3e635,#65a30d)', sparkle: '#a3e635' },
  { id: 'tpl:map', label: 'พื้นที่ / จังหวัดคุณธรรม', imageSrc: '/theme/tpl_map.png', Icon: MapPin, accent: '#ea580c', accentDark: '#c2410c', glow: '#fed7aa', badgeBg: 'linear-gradient(145deg,#fb923c,#ea580c)', sparkle: '#fdba74' },
  { id: 'tpl:award', label: 'รางวัล / ต้นแบบคุณธรรม', imageSrc: '/theme/tpl_award.png', Icon: Award, accent: '#ca8a04', accentDark: '#a16207', glow: '#fef08a', badgeBg: 'linear-gradient(145deg,#fde047,#ca8a04)', sparkle: '#fde047' },
  { id: 'tpl:analytics', label: 'สถิติ / ดัชนีวิเคราะห์', imageSrc: '/theme/tpl_analytics.png', Icon: BarChart3, accent: '#475569', accentDark: '#334155', glow: '#cbd5e1', badgeBg: 'linear-gradient(145deg,#64748b,#334155)', sparkle: '#94a3b8' }
];

const TEMPLATE_BY_ID = new Map<string, TopicImageTemplate>(
  TOPIC_IMAGE_TEMPLATES.map((tpl) => [tpl.id, tpl])
);

export function getTopicImageTemplate(imageUrl?: string | null): TopicImageTemplate | undefined {
  if (!imageUrl || !imageUrl.startsWith('tpl:')) return undefined;
  return TEMPLATE_BY_ID.get(imageUrl);
}

/**
 * ปรับขนาดรูปอัปโหลดให้เป็น Data URL ขนาดกะทัดรัด (สูงสุด 360x360) เพื่อเก็บลง PostgreSQL DB-MDC ได้รวดเร็ว
 */
export async function resizeUploadedTopicImage(file: File): Promise<string> {
  if (!file) throw new Error('ไม่พบไฟล์รูปภาพ');
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB');
  }
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
  if (file.type && !allowedTypes.includes(file.type.toLowerCase())) {
    throw new Error('รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ SVG เท่านั้น');
  }

  // สำหรับ SVG ที่มีขนาดเล็ก อ่านเป็น Data URL โดยตรงเพื่อให้คมชัดและโปร่งใส
  if (file.type === 'image/svg+xml') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ SVG ได้'));
      reader.readAsDataURL(file);
    });
    if (dataUrl.length > 700000) {
      throw new Error('ไฟล์ SVG มีขนาดใหญ่เกินกำหนด กรุณาลดขนาดไฟล์ก่อนอัปโหลด');
    }
    return dataUrl;
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพนี้ได้'));
    el.src = rawDataUrl;
  });

  const MAX_DIM = 360;
  let targetW = img.naturalWidth || img.width || MAX_DIM;
  let targetH = img.naturalHeight || img.height || MAX_DIM;
  if (targetW > MAX_DIM || targetH > MAX_DIM) {
    const scale = Math.min(MAX_DIM / targetW, MAX_DIM / targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawDataUrl;
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // PNG preserves transparency for custom cutouts/logos; fall back to WebP if too large
  let out = canvas.toDataURL('image/png');
  if (out.length > 650000) {
    out = canvas.toDataURL('image/webp', 0.86);
  }
  if (out.length > 750000) {
    out = canvas.toDataURL('image/jpeg', 0.82);
  }
  return out;
}

export interface TopicPedestalArtworkProps {
  imageUrl?: string | null;
  iconName?: string | null;
  color?: string | null;
  alt?: string;
  size?: 'card' | 'picker' | 'preview';
}

/**
 * เรนเดอร์ภาพ 3D บนแท่นกลม สำหรับ:
 * - รูปภาพ 3D ที่ตัดมาจาก mockup (/theme/baworn_card_*.png) หรือรูปอัปโหลดเอง (data:image/... / https://...)
 * - เทมเพลตไอคอน 20 แบบ (tpl:...) บนแท่น 3D สีพาสเทล
 * - Fallback จาก iconName + color เดิม
 */
export const TopicPedestalArtwork: React.FC<TopicPedestalArtworkProps> = ({
  imageUrl,
  iconName = 'FolderKanban',
  color = '#0284c7',
  alt = 'ภาพประจำหัวข้อ',
  size = 'card'
}) => {
  const tpl = getTopicImageTemplate(imageUrl);
  const resolvedImgSrc =
    imageUrl &&
    (imageUrl.startsWith('/theme/') ||
      imageUrl.startsWith('data:image/') ||
      imageUrl.startsWith('https://'))
      ? imageUrl
      : tpl?.imageSrc || '';

  if (resolvedImgSrc) {
    const isPresetCutout =
      resolvedImgSrc.startsWith('/theme/baworn_card_') ||
      resolvedImgSrc.startsWith('/theme/tpl_');
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'visible'
        }}
      >
        <img
          src={resolvedImgSrc}
          alt={alt}
          draggable={false}
          style={{
            maxWidth: isPresetCutout ? (size === 'picker' ? '100%' : '104%') : '92%',
            maxHeight: isPresetCutout ? '100%' : '90%',
            width: 'auto',
            height: 'auto',
            objectFit: 'contain',
            display: 'block',
            borderRadius: isPresetCutout ? 0 : size === 'picker' ? '10px' : '16px',
            filter: isPresetCutout
              ? size === 'picker'
                ? 'drop-shadow(0 3px 5px rgba(15, 23, 42, 0.12))'
                : 'drop-shadow(0 8px 14px rgba(15, 23, 42, 0.14))'
              : 'drop-shadow(0 8px 16px rgba(15, 23, 42, 0.16))',
            pointerEvents: 'none'
          }}
        />
      </div>
    );
  }

  const accent = tpl?.accent || color || '#0284c7';
  const accentDark = tpl?.accentDark || color || '#0369a1';
  const badgeBg = tpl?.badgeBg || `linear-gradient(145deg, ${accent}, ${accentDark})`;
  const sparkle = tpl?.sparkle || accent;
  const isPicker = size === 'picker';
  const isPreview = size === 'preview';

  const diskW = isPicker ? 52 : isPreview ? 96 : 138;
  const diskH = isPicker ? 18 : isPreview ? 32 : 44;
  const rimH = isPicker ? 6 : isPreview ? 10 : 14;
  const badgeSize = isPicker ? 34 : isPreview ? 58 : 78;
  const iconPx = isPicker ? 19 : isPreview ? 31 : 40;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: isPicker ? '4px' : isPreview ? '8px' : '10px',
        boxSizing: 'border-box',
        pointerEvents: 'none',
        userSelect: 'none'
      }}
    >
      {/* Sparkle stars for non-picker sizes */}
      {!isPicker && (
        <>
          <svg
            width={isPreview ? 12 : 16}
            height={isPreview ? 12 : 16}
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              top: isPreview ? '12%' : '18%',
              right: isPreview ? '16%' : '15%',
              opacity: 0.72
            }}
          >
            <path d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2Z" fill={sparkle} />
          </svg>
          <svg
            width={isPreview ? 8 : 11}
            height={isPreview ? 8 : 11}
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              top: isPreview ? '28%' : '30%',
              left: isPreview ? '18%' : '18%',
              opacity: 0.55
            }}
          >
            <path d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2Z" fill={sparkle} />
          </svg>
        </>
      )}

      {/* 3D Floating Icon Orb */}
      <div
        style={{
          width: `${badgeSize}px`,
          height: `${badgeSize}px`,
          borderRadius: isPicker ? '11px' : '22px',
          background: badgeBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: isPicker
            ? `0 4px 10px ${accent}55, inset 0 2px 3px rgba(255,255,255,0.55)`
            : `0 12px 22px ${accent}4a, inset 0 3px 6px rgba(255,255,255,0.52), inset 0 -4px 8px rgba(0,0,0,0.12)`,
          border: '2px solid rgba(255,255,255,0.88)',
          position: 'relative',
          zIndex: 2,
          marginBottom: isPicker ? '-10px' : isPreview ? '-14px' : '-20px'
        }}
      >
        {tpl ? (
          <tpl.Icon size={iconPx} color="#ffffff" strokeWidth={2.2} />
        ) : (
          renderMdcTopicIcon(iconName || 'FolderKanban', iconPx, '#ffffff')
        )}
      </div>

      {/* 3D Circular White Pedestal with Colored Rim */}
      <div
        style={{
          position: 'relative',
          width: `${diskW}px`,
          height: `${diskH + rimH}px`,
          zIndex: 1
        }}
      >
        {/* Colored lower lip */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: '100%',
            height: `${diskH}px`,
            borderRadius: '50%',
            background: `linear-gradient(180deg, ${accent} 0%, ${accentDark} 100%)`,
            boxShadow: isPicker
              ? `0 3px 6px ${accentDark}44`
              : `0 7px 14px rgba(15, 23, 42, 0.16), 0 3px 0 ${accentDark}40`
          }}
        />
        {/* White top disk */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '3%',
            width: '94%',
            height: `${diskH}px`,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #f1f5f9 68%, #e2e8f0 100%)',
            boxShadow: 'inset 0 -2px 4px rgba(15, 23, 42, 0.08)'
          }}
        />
      </div>
    </div>
  );
};
