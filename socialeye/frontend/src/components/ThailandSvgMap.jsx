import React, { useState, useMemo } from 'react';
import { 
  THAILAND_VIEWBOX, 
  THAILAND_PROVINCES, 
  PROVINCE_ID_TO_THAI 
} from '../data/thailandMapData';
import { DIMENSIONS } from '../App';

export default function ThailandSvgMap({
  provincesData = [],
  selectedDimension = 'overall',
  selectedRegion = 'ทั้งหมด',
  viewMode = 'provinces', // 'provinces' | 'regions'
  selectedProvince = null,
  onProvinceSelect = () => {},
  onRegionSelect = () => {}
}) {
  const [hoveredProvince, setHoveredProvince] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Map of province name -> API data
  const dataMap = useMemo(() => {
    const map = {};
    for (const p of provincesData) {
      if (p.province) {
        map[p.province.trim()] = p;
      }
    }
    return map;
  }, [provincesData]);

  // Determine score value for color fill
  const getProvinceScore = (nameTh) => {
    const data = dataMap[nameTh];
    if (!data || data.total_items === 0) return null;
    if (selectedDimension === 'overall') {
      return data.overall_score ?? 2.50;
    }
    return data.scores?.[selectedDimension] ?? 2.50;
  };

  const getFillColor = (nameTh, isHovered, isSelected) => {
    const score = getProvinceScore(nameTh);
    
    if (isSelected) return '#3f62d3'; // MDC Official Brand Blue for selected
    if (isHovered) return '#4575ff'; // MDC Vibrant Blue on hover

    if (score === null) {
      return '#e4eafc'; // MDC Ice Blue-Slate for 0 news
    }

    if (score >= 3.5) return '#059669'; // MDC Sage/Emerald
    if (score >= 2.6) return '#3f62d3'; // MDC Brand Blue
    if (score >= 2.4) return '#8f90a6'; // MDC Neutral Subtle
    if (score >= 2.0) return '#d97706'; // MDC Warm Amber
    return '#ee434c'; // MDC Danger Red
  };

  const handleMouseMove = (e, prov) => {
    const svgRect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (svgRect) {
      setTooltipPos({
        x: e.clientX - svgRect.left,
        y: e.clientY - svgRect.top
      });
    }
    setHoveredProvince(prov);
  };

  const handleMouseLeave = () => {
    setHoveredProvince(null);
  };

  const hoveredData = hoveredProvince ? dataMap[hoveredProvince.nameTh] : null;
  const hoveredScore = hoveredProvince ? getProvinceScore(hoveredProvince.nameTh) : null;

  return (
    <div className="relative w-full flex items-center justify-center select-none py-2 overflow-visible">
      
      {/* 3D Map SVG */}
      <svg
        viewBox={THAILAND_VIEWBOX}
        className="w-full max-h-[720px] transition-all duration-300 drop-shadow-xl"
        style={{ overflow: 'visible' }}
      >
        <defs>
          {/* 3D Floor Shadow */}
          <filter id="thailand3dFloorShadow" x="-20%" y="-10%" width="150%" height="150%">
            <feDropShadow dx="4" dy="16" stdDeviation="12" floodColor="#3a3a5e" floodOpacity="0.24" />
          </filter>

          {/* Hover Glow */}
          <filter id="hoverGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#3f62d3" floodOpacity="0.65" />
          </filter>

          {/* Ambient Lighting Gradient */}
          <linearGradient id="mapAmbientLight" x1="0%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3f62d3" stopOpacity="0.10" />
          </linearGradient>
        </defs>

        {/* Base Layer: Floor Shadow & Background Silhouette */}
        <g filter="url(#thailand3dFloorShadow)">
          {THAILAND_PROVINCES.map((prov) => (
            <path
              key={`shadow-${prov.id}`}
              d={prov.path}
              fill="#cfd9f5"
              stroke="none"
            />
          ))}
        </g>

        {/* Interactive Province Paths */}
        <g>
          {THAILAND_PROVINCES.map((prov) => {
            const isHovered = hoveredProvince?.id === prov.id;
            const isSelected = selectedProvince?.province === prov.nameTh;
            const fillColor = getFillColor(prov.nameTh, isHovered, isSelected);

            return (
              <path
                key={prov.id}
                id={`prov-${prov.id}`}
                d={prov.path}
                fill={fillColor}
                stroke="#ffffff"
                strokeWidth={isHovered || isSelected ? "2.5" : "0.75"}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="cursor-pointer transition-all duration-150 hover:brightness-110 active:scale-[0.99]"
                filter={isHovered ? "url(#hoverGlow)" : undefined}
                onMouseMove={(e) => handleMouseMove(e, prov)}
                onMouseLeave={handleMouseLeave}
                onClick={() => {
                  const pData = dataMap[prov.nameTh] || {
                    province: prov.nameTh,
                    overall_score: 2.50,
                    scores: { sufficiency: 2.5, discipline: 2.5, integrity: 2.5, public_mind: 2.5, gratitude: 2.5 },
                    total_items: 0,
                    status: 'ข้อมูลเบื้องต้น'
                  };
                  onProvinceSelect(pData);
                }}
              />
            );
          })}
        </g>

        {/* Ambient Top Light Overlay */}
        <g pointerEvents="none">
          {THAILAND_PROVINCES.map((prov) => (
            <path
              key={`overlay-${prov.id}`}
              d={prov.path}
              fill="url(#mapAmbientLight)"
              stroke="none"
            />
          ))}
        </g>
      </svg>

      {/* Floating 3D Tooltip */}
      {hoveredProvince && (
        <div
          className="absolute pointer-events-none z-30 bg-[#3a3a5e]/95 backdrop-blur text-white p-3.5 rounded-[12px] shadow-mdc-dialog border border-white/15 -translate-x-1/2 -translate-y-full mb-4 min-w-[220px] animate-fade-in"
          style={{
            left: `${tooltipPos.x}px`,
            top: `${tooltipPos.y}px`
          }}
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/15">
            <div>
              <span className="text-[15px] font-bold text-white block">
                จ.{hoveredProvince.nameTh}
              </span>
              <span className="text-[11px] text-[#cfd9f5]">
                {hoveredProvince.nameEn}
              </span>
            </div>
            
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
              hoveredScore === null ? 'bg-white/10 text-[#eef3ff] border-white/20' :
              hoveredScore >= 3.5 ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' :
              hoveredScore >= 2.6 ? 'bg-[#4575ff]/30 text-blue-100 border-blue-300/40' :
              hoveredScore >= 2.4 ? 'bg-white/10 text-[#eef3ff] border-white/20' :
              hoveredScore >= 2.0 ? 'bg-amber-500/25 text-amber-200 border-amber-300/40' :
              'bg-rose-500/25 text-rose-200 border-rose-300/40'
            }`}>
              {hoveredScore !== null ? hoveredScore.toFixed(2) : '2.50 (กลาง)'}
            </span>
          </div>

          <div className="mt-2 text-xs space-y-1">
            <div className="flex justify-between text-[#e4eafc]">
              <span>ข่าวในพื้นที่:</span>
              <b className="text-white">{hoveredData?.total_items || 0} ข่าว</b>
            </div>
            <div className="flex justify-between text-[#e4eafc]">
              <span>สถานะข้อมูล:</span>
              <span className={hoveredData?.total_items >= 5 ? 'text-emerald-300 font-semibold' : 'text-[#cfd9f5]'}>
                {hoveredData?.total_items >= 5 ? '✓ ข้อมูลเพียงพอ' : 'ข้อมูลเบื้องต้น'}
              </span>
            </div>
          </div>

          <div className="mt-2 pt-1.5 border-t border-white/15 text-[11px] text-[#fbbf24] text-center font-semibold">
            คลิกเพื่อดูสรุปคุณธรรมเจาะลึก 5 มิติ &gt;
          </div>
        </div>
      )}

    </div>
  );
}
