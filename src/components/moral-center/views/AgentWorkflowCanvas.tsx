import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  Play,
  Flag,
  Cpu,
  Bot,
  ShieldCheck,
  UserCheck,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Link2,
  CheckCircle2,
  RotateCcw,
  Clock,
  AlertTriangle,
  Wrench,
  X,
  Plus,
  ChevronDown
} from 'lucide-react';
import type {
  WorkflowGraphData,
  WorkflowGraphNode,
  WorkflowGraphEdge,
  WorkflowNodeType,
  WorkflowEdgeCondition,
  WorkflowNodeTrace
} from '../../../services/aiGovernanceService';

export const NODE_WIDTH = 216;
export const NODE_HEIGHT = 104;

export const NODE_TYPE_STYLES: Record<
  WorkflowNodeType,
  { label: string; color: string; bg: string; border: string; headerBg: string; icon: React.FC<{ size?: number; color?: string }> }
> = {
  start: {
    label: 'Start / Input',
    color: '#047857',
    bg: '#ffffff',
    border: '#6ee7b7',
    headerBg: '#ecfdf5',
    icon: Play
  },
  orchestrator: {
    label: 'Orchestrator',
    color: '#6d28d9',
    bg: '#ffffff',
    border: '#c4b5fd',
    headerBg: '#f5f3ff',
    icon: Cpu
  },
  agent: {
    label: 'Specialist Agent',
    color: '#1d4ed8',
    bg: '#ffffff',
    border: '#93c5fd',
    headerBg: '#eff6ff',
    icon: Bot
  },
  verifier: {
    label: 'Verifier / QA',
    color: '#b45309',
    bg: '#ffffff',
    border: '#fcd34d',
    headerBg: '#fffbeb',
    icon: ShieldCheck
  },
  hitl_gate: {
    label: 'HITL Gate',
    color: '#be185d',
    bg: '#ffffff',
    border: '#f9a8d4',
    headerBg: '#fdf2f8',
    icon: UserCheck
  },
  output: {
    label: 'Output',
    color: '#0f766e',
    bg: '#ffffff',
    border: '#5eead4',
    headerBg: '#f0fdfa',
    icon: Flag
  }
};

const ADDABLE_NODE_OPTIONS: Array<{
  type: WorkflowNodeType;
  label: string;
  desc: string;
}> = [
  { type: 'agent', label: 'Specialist Agent', desc: 'ตัวแทน AI ผู้เชี่ยวชาญเฉพาะด้าน' },
  { type: 'orchestrator', label: 'Orchestrator', desc: 'ผู้วางแผนและกระจายภารกิจให้ทีม' },
  { type: 'verifier', label: 'Verifier / QA', desc: 'ผู้ตรวจสอบความถูกต้อง + Retry Loop' },
  { type: 'hitl_gate', label: 'HITL Gate', desc: 'จุดส่งเข้าคิวอนุมัติโดยเจ้าหน้าที่' }
];

export interface AgentWorkflowCanvasProps {
  graph: WorkflowGraphData;
  fitKey?: string;
  selectedNodeIds: string[];
  selectedEdgeId: string | null;
  isNodePopoverOpen?: boolean;
  nodeTraces?: WorkflowNodeTrace[];
  onSelectNodes: (nodeIds: string[]) => void;
  onOpenNodeInspector: (nodeId: string) => void;
  onSelectEdge: (edgeId: string | null) => void;
  onMoveNodes: (updates: Array<{ id: string; x: number; y: number }>) => void;
  onDeleteNodes: (nodeIds: string[]) => void;
  onAddNodeAt: (type: WorkflowNodeType, worldCenter: { x: number; y: number }) => void;
  onAddEdge: (sourceId: string, targetId: string) => void;
  onUpdateEdgeCondition: (edgeId: string, condition: WorkflowEdgeCondition) => void;
  onDeleteEdge: (edgeId: string) => void;
  renderNodePopover?: (node: WorkflowGraphNode) => React.ReactNode;
  topRightActions?: React.ReactNode;
}

const snap10 = (v: number) => Math.round(v / 10) * 10;
const clampZoom = (z: number) => Math.max(0.3, Math.min(1.8, z));

export const AgentWorkflowCanvas: React.FC<AgentWorkflowCanvasProps> = ({
  graph,
  fitKey,
  selectedNodeIds,
  selectedEdgeId,
  isNodePopoverOpen = false,
  nodeTraces = [],
  onSelectNodes,
  onOpenNodeInspector,
  onSelectEdge,
  onMoveNodes,
  onDeleteNodes,
  onAddNodeAt,
  onAddEdge,
  onUpdateEdgeCondition,
  onDeleteEdge,
  renderNodePopover,
  topRightActions
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 960, height: 580 });
  const [zoom, setZoom] = useState(0.86);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      setViewportSize({
        width: el.clientWidth || 960,
        height: el.clientHeight || 580
      });
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const dragMovedRef = useRef(false);
  const panMovedRef = useRef(false);
  const [dragging, setDragging] = useState<{
    primaryNodeId: string;
    startClientX: number;
    startClientY: number;
    items: Array<{ id: string; origX: number; origY: number }>;
  } | null>(null);
  const [panning, setPanning] = useState<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [pointerWorld, setPointerWorld] = useState<{ x: number; y: number } | null>(null);

  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const latestTraceByNode = useMemo(() => {
    const m = new Map<string, WorkflowNodeTrace>();
    for (const t of nodeTraces) {
      m.set(t.nodeId, t);
    }
    return m;
  }, [nodeTraces]);

  const handleFitView = useCallback(() => {
    const el = containerRef.current;
    if (!el || graph.nodes.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.y + NODE_HEIGHT);
    }
    const padding = 56;
    const contentW = Math.max(240, maxX - minX + padding * 2);
    const contentH = Math.max(200, maxY - minY + padding * 2);
    const vw = el.clientWidth || 900;
    const vh = el.clientHeight || 560;
    const nextZoom = clampZoom(Number(Math.min(vw / contentW, vh / contentH, 1.05).toFixed(2)));
    const nextPanX = Math.round((vw - (maxX - minX) * nextZoom) / 2 - minX * nextZoom);
    const nextPanY = Math.round((vh - (maxY - minY) * nextZoom) / 2 - minY * nextZoom);
    setZoom(nextZoom);
    setPan({ x: nextPanX, y: nextPanY });
  }, [graph.nodes]);

  // Auto-fit once per workload switch when nodes are loaded
  const lastFittedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const currentKey = fitKey || '';
    if (graph.nodes.length === 0) return;
    if (lastFittedKeyRef.current !== currentKey) {
      lastFittedKeyRef.current = currentKey;
      const timer = window.setTimeout(() => {
        handleFitView();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [fitKey, graph.nodes.length, handleFitView]);

  const toWorldCoords = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: (clientX - rect.left - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - panRef.current.y) / zoomRef.current
    };
  };

  // Cursor-anchored mouse wheel zoom (non-passive so page does not scroll)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const nextZoom = clampZoom(Number((curZoom * factor).toFixed(3)));
      if (nextZoom === curZoom) return;
      const worldX = (mouseX - curPan.x) / curZoom;
      const worldY = (mouseY - curPan.y) / curZoom;
      setZoom(nextZoom);
      setPan({
        x: Math.round(mouseX - worldX * nextZoom),
        y: Math.round(mouseY - worldY * nextZoom)
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const zoomAroundCenter = (factor: number) => {
    const el = containerRef.current;
    const curZoom = zoomRef.current;
    const curPan = panRef.current;
    const nextZoom = clampZoom(Number((curZoom * factor).toFixed(2)));
    if (nextZoom === curZoom || !el) {
      setZoom(nextZoom);
      return;
    }
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    const worldX = (cx - curPan.x) / curZoom;
    const worldY = (cy - curPan.y) / curZoom;
    setZoom(nextZoom);
    setPan({
      x: Math.round(cx - worldX * nextZoom),
      y: Math.round(cy - worldY * nextZoom)
    });
  };

  useEffect(() => {
    if (!dragging && !panning && !marquee && !connectingFrom) return;
    const handleMove = (e: MouseEvent) => {
      if (marquee) {
        const el = containerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const curX = e.clientX - rect.left;
        const curY = e.clientY - rect.top;
        setMarquee((prev) => (prev ? { ...prev, curX, curY } : null));

        const minSX = Math.min(marquee.startX, curX);
        const maxSX = Math.max(marquee.startX, curX);
        const minSY = Math.min(marquee.startY, curY);
        const maxSY = Math.max(marquee.startY, curY);

        if (maxSX - minSX >= 4 || maxSY - minSY >= 4) {
          const z = zoomRef.current;
          const p = panRef.current;
          const wMinX = (minSX - p.x) / z;
          const wMaxX = (maxSX - p.x) / z;
          const wMinY = (minSY - p.y) / z;
          const wMaxY = (maxSY - p.y) / z;

          const hits: string[] = [];
          for (const n of graph.nodes) {
            const overlaps =
              n.x <= wMaxX &&
              n.x + NODE_WIDTH >= wMinX &&
              n.y <= wMaxY &&
              n.y + NODE_HEIGHT >= wMinY;
            if (overlaps) hits.push(n.id);
          }
          onSelectNodes(hits);
        }
      } else if (panning) {
        const dx = e.clientX - panning.startClientX;
        const dy = e.clientY - panning.startClientY;
        if (!panMovedRef.current && Math.hypot(dx, dy) >= 5) {
          panMovedRef.current = true;
        }
        setPan({
          x: Math.round(panning.origPanX + dx),
          y: Math.round(panning.origPanY + dy)
        });
      } else if (dragging) {
        const rawDx = e.clientX - dragging.startClientX;
        const rawDy = e.clientY - dragging.startClientY;
        if (!dragMovedRef.current && Math.hypot(rawDx, rawDy) < 5) {
          return;
        }
        dragMovedRef.current = true;
        const curZoom = zoomRef.current;
        const updates = dragging.items.map((item) => ({
          id: item.id,
          x: snap10(item.origX + rawDx / curZoom),
          y: snap10(item.origY + rawDy / curZoom)
        }));
        onMoveNodes(updates);
      } else if (connectingFrom) {
        setPointerWorld(toWorldCoords(e.clientX, e.clientY));
      }
    };
    const handleUp = () => {
      if (marquee) {
        setMarquee(null);
      }
      if (dragging) {
        const wasClick = !dragMovedRef.current;
        const nid = dragging.primaryNodeId;
        setDragging(null);
        dragMovedRef.current = false;
        if (wasClick) {
          onSelectNodes([nid]);
          onOpenNodeInspector(nid);
        }
      }
      if (panning) {
        setPanning(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConnectingFrom(null);
        setPointerWorld(null);
        setMarquee(null);
        setIsAddMenuOpen(false);
      }
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('keydown', handleKey);
    };
  }, [dragging, panning, marquee, connectingFrom, graph.nodes, onMoveNodes, onOpenNodeInspector, onSelectNodes]);

  const buildEdgePath = (src: WorkflowGraphNode, tgt: WorkflowGraphNode, condition: WorkflowEdgeCondition) => {
    const sx = src.x + NODE_WIDTH;
    const sy = src.y + NODE_HEIGHT / 2;
    const tx = tgt.x;
    const ty = tgt.y + NODE_HEIGHT / 2;

    if (condition === 'retry' || tx < sx - 20) {
      const startX = src.x + NODE_WIDTH / 2;
      const startY = src.y + NODE_HEIGHT;
      const endX = tgt.x + NODE_WIDTH / 2;
      const endY = tgt.y + NODE_HEIGHT;
      const drop = Math.max(85, Math.abs(startX - endX) * 0.24);
      const cy = Math.max(startY, endY) + drop;
      const path = `M ${startX} ${startY} C ${startX} ${cy}, ${endX} ${cy}, ${endX} ${endY}`;
      const labelX = (startX + endX) / 2;
      const labelY = Math.max(startY, endY) + drop * 0.72;
      return { path, labelX, labelY };
    }

    const dx = Math.max(60, (tx - sx) * 0.5);
    const path = `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
    const labelX = (sx + tx) / 2;
    const labelY = (sy + ty) / 2 - 9;
    return { path, labelX, labelY };
  };

  const selectedEdge: WorkflowGraphEdge | undefined = selectedEdgeId
    ? graph.edges.find((e) => e.id === selectedEdgeId)
    : undefined;

  const modelBadgeText = (n: WorkflowGraphNode) => {
    if (n.modelMode === 'custom' && n.customModel.trim()) {
      return n.customModel.length > 20 ? `${n.customModel.slice(0, 18)}…` : n.customModel;
    }
    if (n.modelMode === 'fast') return 'Fast';
    if (n.modelMode === 'standard') return 'Standard';
    if (n.modelMode === 'reasoning') return 'Reasoning';
    return 'ตามกลุ่มงาน';
  };

  const connectingSourceNode = connectingFrom ? nodeMap.get(connectingFrom) : null;

  const marqueeRect = marquee
    ? {
        left: Math.min(marquee.startX, marquee.curX),
        top: Math.min(marquee.startY, marquee.curY),
        width: Math.abs(marquee.curX - marquee.startX),
        height: Math.abs(marquee.curY - marquee.startY)
      }
    : null;

  const handleAddNodeOption = (type: WorkflowNodeType) => {
    const worldCenter = {
      x: Math.round((viewportSize.width / 2 - panRef.current.x) / zoomRef.current),
      y: Math.round((viewportSize.height / 2 - panRef.current.y) / zoomRef.current)
    };
    setIsAddMenuOpen(false);
    onAddNodeAt(type, worldCenter);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '600px' }}>
      {/* Infinite Pan & Zoom Graph Viewport */}
      <div
        ref={containerRef}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={(e) => {
          setIsAddMenuOpen(false);
          // Right-click drag anywhere = Marquee Multi-Select Box
          if (e.button === 2) {
            e.preventDefault();
            const el = containerRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            onSelectEdge(null);
            setConnectingFrom(null);
            setPointerWorld(null);
            setMarquee({ startX: sx, startY: sy, curX: sx, curY: sy });
            return;
          }
          // Middle-click anywhere = Pan
          if (e.button === 1) {
            e.preventDefault();
            panMovedRef.current = false;
            setPanning({
              startClientX: e.clientX,
              startClientY: e.clientY,
              origPanX: panRef.current.x,
              origPanY: panRef.current.y
            });
            return;
          }
          // Left-click drag on empty background = Pan
          if (e.button === 0 && !connectingFrom) {
            const target = e.target as HTMLElement | null;
            if (target && target.closest('[data-wf-node="true"], [data-wf-edge="true"], button, [data-port="true"]')) {
              return;
            }
            panMovedRef.current = false;
            setPanning({
              startClientX: e.clientX,
              startClientY: e.clientY,
              origPanX: panRef.current.x,
              origPanY: panRef.current.y
            });
          }
        }}
        onClick={(e) => {
          if (e.button !== 0) return;
          if (panMovedRef.current) {
            panMovedRef.current = false;
            return;
          }
          if (connectingFrom) {
            setConnectingFrom(null);
            setPointerWorld(null);
            return;
          }
          onSelectNodes([]);
          onSelectEdge(null);
        }}
        style={{
          position: 'relative',
          width: '100%',
          height: '600px',
          overflow: 'hidden',
          borderRadius: '12px',
          border: '1.5px solid #cbd5e1',
          backgroundColor: '#f8fafc',
          backgroundImage: 'radial-gradient(#cbd5e1 1.1px, transparent 1.1px)',
          backgroundSize: `${Math.max(10, 22 * zoom)}px ${Math.max(10, 22 * zoom)}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          cursor: marquee ? 'crosshair' : panning ? 'grabbing' : connectingFrom ? 'crosshair' : 'grab',
          userSelect: dragging || panning || marquee || connectingFrom ? 'none' : 'auto'
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0'
          }}
        >
          {/* SVG Edges Layer */}
          <svg
            width={1}
            height={1}
            style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}
          >
            <defs>
              <marker id="wf-arrow-always" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                <path d="M0,1 L8,4.5 L0,8 Z" fill="#6366f1" />
              </marker>
              <marker id="wf-arrow-pass" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                <path d="M0,1 L8,4.5 L0,8 Z" fill="#059669" />
              </marker>
              <marker id="wf-arrow-retry" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                <path d="M0,1 L8,4.5 L0,8 Z" fill="#d97706" />
              </marker>
              <marker id="wf-arrow-sel" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                <path d="M0,1 L8,4.5 L0,8 Z" fill="#4f46e5" />
              </marker>
            </defs>

            {graph.edges.map((edge) => {
              const src = nodeMap.get(edge.source);
              const tgt = nodeMap.get(edge.target);
              if (!src || !tgt) return null;
              const { path, labelX, labelY } = buildEdgePath(src, tgt, edge.condition);
              const isSelected = selectedEdgeId === edge.id;
              const stroke = isSelected
                ? '#4f46e5'
                : edge.condition === 'pass'
                  ? '#059669'
                  : edge.condition === 'retry'
                    ? '#d97706'
                    : '#6366f1';
              const markerId = isSelected
                ? 'wf-arrow-sel'
                : edge.condition === 'pass'
                  ? 'wf-arrow-pass'
                  : edge.condition === 'retry'
                    ? 'wf-arrow-retry'
                    : 'wf-arrow-always';
              const displayLabel =
                edge.label ||
                (edge.condition === 'pass' ? '✓ ผ่าน' : edge.condition === 'retry' ? '↻ แก้ไขใหม่' : '');

              return (
                <g key={edge.id} data-wf-edge="true" style={{ pointerEvents: 'stroke', cursor: 'pointer' }}>
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectNodes([]);
                      onSelectEdge(edge.id);
                    }}
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isSelected ? 3.2 : 2.1}
                    strokeDasharray={edge.condition === 'retry' ? '7 5' : undefined}
                    markerEnd={`url(#${markerId})`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectNodes([]);
                      onSelectEdge(edge.id);
                    }}
                  />
                  {displayLabel && (
                    <g
                      transform={`translate(${labelX}, ${labelY})`}
                      style={{ pointerEvents: 'all', cursor: 'pointer' }}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectNodes([]);
                        onSelectEdge(edge.id);
                      }}
                    >
                      <rect
                        x={-38}
                        y={-11}
                        width={76}
                        height={20}
                        rx={10}
                        fill="#ffffff"
                        stroke={stroke}
                        strokeWidth={isSelected ? 1.8 : 1.1}
                      />
                      <text
                        textAnchor="middle"
                        y={3}
                        fontSize={10.5}
                        fontWeight={700}
                        fill={stroke}
                        fontFamily="'Kanit', sans-serif"
                      >
                        {displayLabel.length > 11 ? `${displayLabel.slice(0, 10)}…` : displayLabel}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {connectingSourceNode && pointerWorld && (
              <path
                d={`M ${connectingSourceNode.x + NODE_WIDTH} ${connectingSourceNode.y + NODE_HEIGHT / 2} C ${connectingSourceNode.x + NODE_WIDTH + 60} ${connectingSourceNode.y + NODE_HEIGHT / 2}, ${pointerWorld.x - 60} ${pointerWorld.y}, ${pointerWorld.x} ${pointerWorld.y}`}
                fill="none"
                stroke="#7c3aed"
                strokeWidth={2.4}
                strokeDasharray="6 4"
                markerEnd="url(#wf-arrow-sel)"
              />
            )}
          </svg>

          {/* HTML Nodes Layer */}
          {graph.nodes.map((node) => {
            const st = NODE_TYPE_STYLES[node.type] || NODE_TYPE_STYLES.agent;
            const Icon = st.icon;
            const isSelected = selectedSet.has(node.id);
            const isMultiSelected = isSelected && selectedNodeIds.length > 1;
            const isConnectSource = connectingFrom === node.id;
            const canDelete = node.type !== 'start' && node.type !== 'output';
            const trace = latestTraceByNode.get(node.id);

            return (
              <div
                key={node.id}
                data-wf-node="true"
                onMouseDown={(e) => {
                  // Allow right-click marquee & middle-click pan to bubble up
                  if (e.button !== 0) return;
                  if ((e.target as HTMLElement).closest('button, [data-port="true"]')) return;
                  if (connectingFrom) return;
                  e.stopPropagation();
                  setIsAddMenuOpen(false);
                  onSelectEdge(null);

                  // Shift+Click toggles membership in multi-selection
                  if (e.shiftKey) {
                    const nextIds = selectedSet.has(node.id)
                      ? selectedNodeIds.filter((id) => id !== node.id)
                      : [...selectedNodeIds, node.id];
                    onSelectNodes(nextIds);
                    return;
                  }

                  const dragIds = selectedSet.has(node.id) && selectedNodeIds.length > 1
                    ? selectedNodeIds
                    : [node.id];
                  if (!selectedSet.has(node.id)) {
                    onSelectNodes([node.id]);
                  }

                  const items = dragIds
                    .map((id) => nodeMap.get(id))
                    .filter((n): n is WorkflowGraphNode => Boolean(n))
                    .map((n) => ({ id: n.id, origX: n.x, origY: n.y }));

                  dragMovedRef.current = false;
                  setDragging({
                    primaryNodeId: node.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    items
                  });
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (connectingFrom && connectingFrom !== node.id) {
                    onAddEdge(connectingFrom, node.id);
                    setConnectingFrom(null);
                    setPointerWorld(null);
                  }
                }}
                style={{
                  position: 'absolute',
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  width: `${NODE_WIDTH}px`,
                  minHeight: `${NODE_HEIGHT}px`,
                  backgroundColor: isMultiSelected ? '#faf5ff' : st.bg,
                  borderRadius: '12px',
                  border: isConnectSource
                    ? '2.5px dashed #7c3aed'
                    : isMultiSelected
                      ? '2.5px solid #7c3aed'
                      : isSelected
                        ? `2.5px solid ${st.color}`
                        : `1.5px solid ${st.border}`,
                  boxShadow: isMultiSelected
                    ? '0 0 0 3px rgba(124, 58, 237, 0.2), 0 8px 20px -4px rgba(124, 58, 237, 0.3)'
                    : isSelected
                      ? `0 8px 20px -4px ${st.color}40`
                      : '0 3px 10px -2px rgba(15, 23, 42, 0.08)',
                  cursor: marquee
                    ? 'crosshair'
                    : panning
                      ? 'grabbing'
                      : connectingFrom && connectingFrom !== node.id
                        ? 'crosshair'
                        : dragging
                          ? 'grabbing'
                          : 'grab',
                  transition: dragging ? 'none' : 'box-shadow 0.14s ease, border-color 0.14s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                {/* Input Port (Left) */}
                {node.type !== 'start' && (
                  <div
                    data-port="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (connectingFrom && connectingFrom !== node.id) {
                        onAddEdge(connectingFrom, node.id);
                        setConnectingFrom(null);
                        setPointerWorld(null);
                      }
                    }}
                    title="จุดรับเส้นเชื่อม (Input Port)"
                    style={{
                      position: 'absolute',
                      left: '-8px',
                      top: `${NODE_HEIGHT / 2 - 7}px`,
                      width: '14px',
                      height: '14px',
                      borderRadius: '999px',
                      backgroundColor: connectingFrom && connectingFrom !== node.id ? '#7c3aed' : '#ffffff',
                      border: `2px solid ${connectingFrom && connectingFrom !== node.id ? '#4c1d95' : st.color}`,
                      cursor: connectingFrom ? 'crosshair' : 'default',
                      zIndex: 5
                    }}
                  />
                )}

                {/* Output Port (Right) */}
                {node.type !== 'output' && (
                  <button
                    type="button"
                    data-port="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (connectingFrom === node.id) {
                        setConnectingFrom(null);
                        setPointerWorld(null);
                      } else {
                        setConnectingFrom(node.id);
                        setPointerWorld({ x: node.x + NODE_WIDTH + 40, y: node.y + NODE_HEIGHT / 2 });
                      }
                    }}
                    title="คลิกเพื่อเชื่อมเส้นไปยัง Node ถัดไป (Output Port)"
                    style={{
                      position: 'absolute',
                      right: '-9px',
                      top: `${NODE_HEIGHT / 2 - 8}px`,
                      width: '16px',
                      height: '16px',
                      borderRadius: '999px',
                      backgroundColor: isConnectSource ? '#7c3aed' : '#ffffff',
                      border: `2.5px solid ${isConnectSource ? '#4c1d95' : st.color}`,
                      cursor: 'pointer',
                      padding: 0,
                      zIndex: 6,
                      boxShadow: '0 1px 4px rgba(15, 23, 42, 0.2)'
                    }}
                  />
                )}

                {/* Node Header */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    padding: '6px 9px',
                    borderTopLeftRadius: '10px',
                    borderTopRightRadius: '10px',
                    backgroundColor: st.headerBg,
                    borderBottom: `1px solid ${st.border}`
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                    <Icon size={13} color={st.color} />
                    <span style={{ fontSize: '10.5px', fontWeight: 800, color: st.color, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
                      {st.label}
                    </span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNodes([node.id]);
                      }}
                      title={`ลบ Node ${node.name} (หรือกด Delete)`}
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '5px',
                        border: 'none',
                        background: 'transparent',
                        color: '#94a3b8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>

                {/* Node Body */}
                <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '5px', flex: 1 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
                    {node.name}
                  </div>
                  {node.roleTitle && (
                    <div style={{ fontSize: '10.5px', color: '#64748b', lineHeight: 1.2 }}>
                      {node.roleTitle}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '2px' }}>
                    {node.type !== 'start' && node.type !== 'output' && node.type !== 'hitl_gate' && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: '#f1f5f9',
                          color: '#334155',
                          border: '1px solid #cbd5e1',
                          fontFamily: 'monospace'
                        }}
                      >
                        {modelBadgeText(node)}
                      </span>
                    )}
                    {node.type === 'agent' && node.allowedTools.length > 0 && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: '#eef2ff',
                          color: '#4338ca',
                          border: '1px solid #c7d2fe',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}
                      >
                        <Wrench size={9} /> {node.allowedTools.length}
                      </span>
                    )}
                    {node.type === 'verifier' && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: '#fffbeb',
                          color: '#b45309',
                          border: '1px solid #fde68a'
                        }}
                      >
                        Retry ≤ {node.maxRetries}
                      </span>
                    )}
                  </div>
                </div>

                {/* Live Execution Status Badge Overlay */}
                {trace && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-10px',
                      right: '6px',
                      padding: '1px 7px',
                      borderRadius: '999px',
                      fontSize: '9.5px',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      boxShadow: '0 2px 5px rgba(15, 23, 42, 0.12)',
                      backgroundColor:
                        trace.status === 'passed' || trace.status === 'completed'
                          ? '#059669'
                          : trace.status === 'retry'
                            ? '#d97706'
                            : trace.status === 'pending_approval'
                              ? '#be185d'
                              : '#dc2626',
                      color: '#ffffff'
                    }}
                  >
                    {trace.status === 'passed' || trace.status === 'completed' ? (
                      <CheckCircle2 size={10} />
                    ) : trace.status === 'retry' ? (
                      <RotateCcw size={10} />
                    ) : trace.status === 'pending_approval' ? (
                      <Clock size={10} />
                    ) : (
                      <AlertTriangle size={10} />
                    )}
                    <span>
                      {trace.status === 'passed'
                        ? `ผ่าน ${trace.verifiedScore ?? ''}`
                        : trace.status === 'retry'
                          ? `Retry #${trace.attempt}`
                          : trace.status === 'pending_approval'
                            ? 'HITL'
                            : `${trace.durationMs}ms`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right-click Marquee Selection Rectangle */}
        {marqueeRect && (marqueeRect.width >= 3 || marqueeRect.height >= 3) && (
          <div
            style={{
              position: 'absolute',
              left: `${marqueeRect.left}px`,
              top: `${marqueeRect.top}px`,
              width: `${marqueeRect.width}px`,
              height: `${marqueeRect.height}px`,
              border: '1.5px dashed #7c3aed',
              backgroundColor: 'rgba(124, 58, 237, 0.12)',
              borderRadius: '4px',
              pointerEvents: 'none',
              zIndex: 30
            }}
          />
        )}
      </div>

      {/* Sibling Unscaled 1:1 Floating HUD & Popover Overlay Layer */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
          pointerEvents: 'none',
          zIndex: 40
        }}
      >
        {/* TOP-LEFT: "+ เพิ่ม Node" Button + Dropdown Menu + Temporary Status Pill */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: '12px',
            left: '12px',
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            fontFamily: "'Kanit', sans-serif"
          }}
        >
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsAddMenuOpen((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 13px',
                borderRadius: '10px',
                border: '1.5px solid #4f46e5',
                backgroundColor: isAddMenuOpen ? '#4338ca' : '#4f46e5',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 6px 16px -4px rgba(79, 70, 229, 0.45)',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Plus size={15} />
              <span>เพิ่ม Node</span>
              <ChevronDown size={14} style={{ transform: isAddMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.14s ease' }} />
            </button>

            {isAddMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  width: '238px',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '12px',
                  boxShadow: '0 16px 36px -8px rgba(15, 23, 42, 0.24)',
                  padding: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '3px',
                  zIndex: 60
                }}
              >
                {ADDABLE_NODE_OPTIONS.map((opt) => {
                  const st = NODE_TYPE_STYLES[opt.type];
                  const Icon = st.icon;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => handleAddNodeOption(opt.type)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '9px',
                        padding: '8px 9px',
                        borderRadius: '8px',
                        border: '1px solid transparent',
                        backgroundColor: 'transparent',
                        cursor: 'pointer',
                        fontFamily: "'Kanit', sans-serif",
                        transition: 'background-color 0.12s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = st.headerBg;
                        e.currentTarget.style.borderColor = st.border;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.borderColor = 'transparent';
                      }}
                    >
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '8px',
                          backgroundColor: st.headerBg,
                          border: `1px solid ${st.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <Icon size={14} color={st.color} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                          {opt.label}
                        </div>
                        <div style={{ fontSize: '10.5px', color: '#64748b', lineHeight: 1.2 }}>
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(connectingFrom || selectedNodeIds.length > 1) && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '6px 11px',
                borderRadius: '999px',
                backgroundColor: connectingFrom ? '#eef2ff' : '#f5f3ff',
                border: connectingFrom ? '1.5px solid #6366f1' : '1.5px solid #8b5cf6',
                boxShadow: '0 4px 12px -2px rgba(15, 23, 42, 0.1)',
                fontSize: '11.5px',
                fontWeight: 700,
                color: connectingFrom ? '#3730a3' : '#5b21b6'
              }}
            >
              <Link2 size={12} color={connectingFrom ? '#4f46e5' : '#7c3aed'} />
              <span>
                {connectingFrom
                  ? `เลือก Node ปลายทางสำหรับ "${connectingSourceNode?.name || connectingFrom}"`
                  : `เลือกแล้ว ${selectedNodeIds.length} Nodes`}
              </span>
              {connectingFrom ? (
                <button
                  type="button"
                  onClick={() => {
                    setConnectingFrom(null);
                    setPointerWorld(null);
                  }}
                  style={{
                    padding: '1px 7px',
                    borderRadius: '999px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#fef2f2',
                    color: '#dc2626',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ยกเลิก
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectNodes([])}
                  style={{
                    padding: '1px 7px',
                    borderRadius: '999px',
                    border: '1px solid #c4b5fd',
                    backgroundColor: '#ffffff',
                    color: '#6d28d9',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ล้างเลือก
                </button>
              )}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Floating Action Buttons (รีเซ็ตค่าเริ่มต้น / บันทึก Workflow) */}
        {topRightActions && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              fontFamily: "'Kanit', sans-serif"
            }}
          >
            {topRightActions}
          </div>
        )}

        {/* BOTTOM-LEFT: Floating Zoom In / Zoom Out / % / Fit Pill */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '12px',
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '5px',
            borderRadius: '11px',
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            border: '1px solid #cbd5e1',
            boxShadow: '0 6px 18px -4px rgba(15, 23, 42, 0.16)',
            backdropFilter: 'blur(4px)',
            fontFamily: "'Kanit', sans-serif"
          }}
        >
          <button
            type="button"
            onClick={() => zoomAroundCenter(1 / 1.15)}
            title="ซูมออก"
            style={{ width: 28, height: 28, borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#334155', padding: 0 }}
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ minWidth: '44px', textAlign: 'center', fontSize: '12px', fontWeight: 800, color: '#0f172a' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomAroundCenter(1.15)}
            title="ซูมเข้า"
            style={{ width: 28, height: 28, borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#334155', padding: 0 }}
          >
            <ZoomIn size={14} />
          </button>
          <div style={{ width: '1px', height: '18px', backgroundColor: '#cbd5e1', margin: '0 2px' }} />
          <button
            type="button"
            onClick={handleFitView}
            title="ปรับพอดีจอ (Fit)"
            style={{ height: 28, padding: '0 10px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: '#334155', fontSize: '11.5px', fontWeight: 700, fontFamily: "'Kanit', sans-serif" }}
          >
            <Maximize2 size={12} />
            <span>Fit</span>
          </button>
        </div>

        {/* Edge Floating Popover anchored beside selected edge midpoint */}
        {(() => {
          if (!selectedEdge) return null;
          const src = nodeMap.get(selectedEdge.source);
          const tgt = nodeMap.get(selectedEdge.target);
          if (!src || !tgt) return null;
          const { labelX, labelY } = buildEdgePath(src, tgt, selectedEdge.condition);
          const sx = pan.x + labelX * zoom;
          const sy = pan.y + labelY * zoom;
          if (sx < -24 || sx > viewportSize.width + 24 || sy < -24 || sy > viewportSize.height + 24) {
            return null;
          }
          return (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                left: `${Math.round(sx + 16)}px`,
                top: `${Math.round(sy - 30)}px`,
                width: '264px',
                backgroundColor: '#ffffff',
                border: '1.5px solid #a5b4fc',
                borderRadius: '12px',
                boxShadow: '0 14px 32px -6px rgba(15, 23, 42, 0.24)',
                padding: '10px 11px',
                pointerEvents: 'auto',
                fontFamily: "'Kanit', sans-serif",
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '-7px',
                  top: '23px',
                  width: '12px',
                  height: '12px',
                  backgroundColor: '#ffffff',
                  borderLeft: '1.5px solid #a5b4fc',
                  borderBottom: '1.5px solid #a5b4fc',
                  transform: 'rotate(45deg)'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#3730a3', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {src.name} → {tgt.name}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEdge(null)}
                  title="ปิด (Esc)"
                  style={{ width: 20, height: 20, borderRadius: '5px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 }}
                >
                  <X size={12} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                {([
                  { cond: 'always' as WorkflowEdgeCondition, label: 'เสมอ (Always)', color: '#4338ca', bg: '#eef2ff', border: '#a5b4fc' },
                  { cond: 'pass' as WorkflowEdgeCondition, label: '✓ ผ่าน (Pass)', color: '#047857', bg: '#ecfdf5', border: '#6ee7b7' },
                  { cond: 'retry' as WorkflowEdgeCondition, label: '↻ แก้ไขใหม่ (Retry)', color: '#b45309', bg: '#fffbeb', border: '#fcd34d' }
                ]).map((opt) => {
                  const active = selectedEdge.condition === opt.cond;
                  return (
                    <button
                      key={opt.cond}
                      type="button"
                      onClick={() => onUpdateEdgeCondition(selectedEdge.id, opt.cond)}
                      style={{
                        padding: '5px 7px',
                        borderRadius: '7px',
                        border: active ? `1.8px solid ${opt.color}` : '1px solid #e2e8f0',
                        backgroundColor: active ? opt.bg : '#f8fafc',
                        color: active ? opt.color : '#475569',
                        fontSize: '11px',
                        fontWeight: active ? 800 : 600,
                        cursor: 'pointer',
                        fontFamily: "'Kanit', sans-serif",
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onDeleteEdge(selectedEdge.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '5px 7px',
                    borderRadius: '7px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#fef2f2',
                    color: '#dc2626',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: "'Kanit', sans-serif",
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Trash2 size={12} />
                  <span>ลบเส้น</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* Node Floating Popover anchored to the right of the single selected node */}
        {(() => {
          if (!isNodePopoverOpen || selectedNodeIds.length !== 1 || !renderNodePopover) return null;
          const node = nodeMap.get(selectedNodeIds[0]);
          if (!node) return null;
          const nodeLeft = pan.x + node.x * zoom;
          const nodeRight = pan.x + (node.x + NODE_WIDTH) * zoom;
          const nodeTop = pan.y + node.y * zoom;
          const nodeBottom = pan.y + (node.y + NODE_HEIGHT) * zoom;
          if (nodeRight < 0 || nodeLeft > viewportSize.width || nodeBottom < 0 || nodeTop > viewportSize.height) {
            return null;
          }
          const st = NODE_TYPE_STYLES[node.type] || NODE_TYPE_STYLES.agent;
          return (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                left: `${Math.round(nodeRight + 14)}px`,
                top: `${Math.round(nodeTop - 8)}px`,
                width: '376px',
                maxHeight: '460px',
                backgroundColor: '#ffffff',
                border: `1.5px solid ${st.border}`,
                borderRadius: '14px',
                boxShadow: '0 20px 44px -10px rgba(15, 23, 42, 0.28)',
                pointerEvents: 'auto',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'visible',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '-7px',
                  top: '24px',
                  width: '12px',
                  height: '12px',
                  backgroundColor: st.headerBg,
                  borderLeft: `1.5px solid ${st.border}`,
                  borderBottom: `1.5px solid ${st.border}`,
                  transform: 'rotate(45deg)',
                  zIndex: 1
                }}
              />
              {renderNodePopover(node)}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
