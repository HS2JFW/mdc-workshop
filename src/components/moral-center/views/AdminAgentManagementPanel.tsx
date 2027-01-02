import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Bot,
  Plus,
  Play,
  Save,
  Trash2,
  ShieldCheck,
  Wrench,
  CheckCircle2,
  Clock,
  GitBranch,
  Database,
  AlertTriangle,
  RotateCcw,
  Workflow,
  LayoutGrid,
  Cpu,
  UserCheck,
  X,
  Power
} from 'lucide-react';
import {
  AI_TASK_META_LIST,
  fetchAiWorkflows,
  saveAiWorkflow,
  resetAiWorkflow,
  runAiWorkflow,
  runScheduledAutonomousAgents,
  type AiTaskKey,
  type AiAgentWorkflowConfig,
  type WorkflowGraphData,
  type WorkflowGraphNode,
  type WorkflowNodeType,
  type WorkflowNodeModelMode,
  type WorkflowEdgeCondition,
  type WorkflowRunResult,
  type AgentToolCatalogItem
} from '../../../services/aiGovernanceService';
import { AgentWorkflowCanvas, NODE_TYPE_STYLES } from './AgentWorkflowCanvas';

const DATASET_OPTIONS = [
  { id: '*', label: 'ทุกชุดข้อมูล (All MDC Datasets)' },
  { id: 'datasets_summary', label: 'คลังข้อมูลกลาง (central_dataset_pool)' },
  { id: 'synergy_dimensions', label: 'มิติการเชื่อมโยง Synergy' },
  { id: 'hackathon_projects', label: 'โครงการ Hackathon 4 ภาค' },
  { id: 'nlp_signals_summary', label: 'สัญญาณสังคม NLP & ข้อร้องเรียน' }
];

function computeAutoLayout(graph: WorkflowGraphData): WorkflowGraphData {
  const cols: Record<WorkflowNodeType, number> = {
    start: 0,
    orchestrator: 1,
    agent: 2,
    verifier: 3,
    hitl_gate: 4,
    output: 5
  };
  const activeCols = Array.from(new Set(graph.nodes.map((n) => cols[n.type] ?? 2))).sort((a, b) => a - b);
  const colToX = new Map<number, number>();
  activeCols.forEach((c, idx) => colToX.set(c, 40 + idx * 285));

  const buckets = new Map<number, WorkflowGraphNode[]>();
  for (const n of graph.nodes) {
    const c = cols[n.type] ?? 2;
    const arr = buckets.get(c) || [];
    arr.push(n);
    buckets.set(c, arr);
  }

  const nextNodes = graph.nodes.map((n) => {
    const c = cols[n.type] ?? 2;
    const arr = buckets.get(c) || [n];
    const idx = arr.findIndex((x) => x.id === n.id);
    const total = arr.length;
    const x = colToX.get(c) ?? 40;
    const centerY = 230;
    const gap = 155;
    const y = Math.max(40, Math.round(centerY - ((total - 1) * gap) / 2 + idx * gap));
    return { ...n, x, y };
  });

  return { nodes: nextNodes, edges: graph.edges };
}

export interface AdminAgentManagementPanelProps {
  initialTaskKey?: AiTaskKey;
  onHitlQueued?: () => void;
}

export const AdminAgentManagementPanel: React.FC<AdminAgentManagementPanelProps> = ({
  initialTaskKey,
  onHitlQueued
}) => {
  const [workflows, setWorkflows] = useState<AiAgentWorkflowConfig[]>([]);
  const [toolCatalog, setToolCatalog] = useState<AgentToolCatalogItem[]>([]);
  const [recentRuns, setRecentRuns] = useState<Array<Record<string, unknown>>>([]);
  const [selectedTaskKey, setSelectedTaskKey] = useState<AiTaskKey>(initialTaskKey || 'unstructured_ingest');
  const [draftGraph, setDraftGraph] = useState<WorkflowGraphData>({ nodes: [], edges: [] });
  const [draftIsActive, setDraftIsActive] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [isNodeModalOpen, setIsNodeModalOpen] = useState<boolean>(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Autonomous scheduled run state (preserved)
  const [runningAutonomous, setRunningAutonomous] = useState(false);
  const [autonomousFeedback, setAutonomousFeedback] = useState<string | null>(null);

  // Workflow test playground state
  const [goalPrompt, setGoalPrompt] = useState(AI_TASK_META_LIST[0].samplePrompt);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<WorkflowRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const activeTaskMeta = useMemo(
    () => AI_TASK_META_LIST.find((t) => t.key === selectedTaskKey) || AI_TASK_META_LIST[0],
    [selectedTaskKey]
  );

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.taskKey === selectedTaskKey) || null,
    [workflows, selectedTaskKey]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAiWorkflows();
      setWorkflows(res.workflows);
      setToolCatalog(res.toolCatalog);
      setRecentRuns(res.recentRuns || []);
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'โหลดข้อมูล Workflow ไม่สำเร็จ' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Respond to shortcut navigation from Tab 1 ("Agentic AI" icon button)
  useEffect(() => {
    if (initialTaskKey) {
      setSelectedTaskKey(initialTaskKey);
    }
  }, [initialTaskKey]);

  // Sync draft graph whenever selectedTaskKey or fetched workflows change (only when not dirty or switching tasks)
  useEffect(() => {
    const wf = workflows.find((w) => w.taskKey === selectedTaskKey);
    if (wf) {
      setDraftGraph({
        nodes: wf.graph.nodes.map((n) => ({ ...n, allowedTools: [...n.allowedTools], allowedDatasets: [...n.allowedDatasets] })),
        edges: wf.graph.edges.map((e) => ({ ...e }))
      });
      setDraftIsActive(wf.isActive);
      setIsDirty(false);
    }
    const meta = AI_TASK_META_LIST.find((t) => t.key === selectedTaskKey);
    if (meta) setGoalPrompt(meta.samplePrompt);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setIsNodeModalOpen(false);
    setLastRun(null);
    setRunError(null);
    setFeedback(null);
  }, [selectedTaskKey, workflows.length]);

  const handleSelectTaskGroup = (key: AiTaskKey) => {
    if (key === selectedTaskKey) return;
    if (isDirty) {
      const proceed = window.confirm('มีการแก้ไข Workflow ที่ยังไม่ได้บันทึก ต้องการสลับกลุ่มงานหรือไม่?');
      if (!proceed) return;
    }
    setSelectedTaskKey(key);
    const wf = workflows.find((w) => w.taskKey === key);
    if (wf) {
      setDraftGraph({
        nodes: wf.graph.nodes.map((n) => ({ ...n, allowedTools: [...n.allowedTools], allowedDatasets: [...n.allowedDatasets] })),
        edges: wf.graph.edges.map((e) => ({ ...e }))
      });
      setDraftIsActive(wf.isActive);
      setIsDirty(false);
    }
  };

  const selectedNode = useMemo(
    () => (selectedNodeId ? draftGraph.nodes.find((n) => n.id === selectedNodeId) || null : null),
    [draftGraph.nodes, selectedNodeId]
  );

  const updateNode = (nodeId: string, patch: Partial<WorkflowGraphNode>) => {
    setDraftGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n))
    }));
    setIsDirty(true);
  };

  const handleMoveNode = useCallback((nodeId: string, x: number, y: number) => {
    setDraftGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n))
    }));
    setIsDirty(true);
  }, []);

  const handleAddNode = (type: WorkflowNodeType) => {
    const id = `${type}_${Date.now().toString(36).slice(-5)}`;
    const defaults: Record<WorkflowNodeType, { name: string; roleTitle: string; modelMode: WorkflowNodeModelMode }> = {
      start: { name: 'Start / Input', roleTitle: 'จุดเริ่มต้น', modelMode: 'inherit' },
      orchestrator: { name: 'Orchestrator ใหม่', roleTitle: 'ผู้วางแผนและแบ่งงาน', modelMode: 'reasoning' },
      agent: { name: 'Specialist Agent ใหม่', roleTitle: 'ตัวแทนผู้เชี่ยวชาญ', modelMode: 'standard' },
      verifier: { name: 'Verifier / QA ใหม่', roleTitle: 'ผู้ตรวจสอบความถูกต้อง', modelMode: 'fast' },
      hitl_gate: { name: 'HITL Approval Gate', roleTitle: 'คิวอนุมัติเจ้าหน้าที่', modelMode: 'inherit' },
      output: { name: 'Output', roleTitle: 'ส่งคืนผลลัพธ์', modelMode: 'inherit' }
    };
    const d = defaults[type];
    const offset = (draftGraph.nodes.length % 5) * 35;
    const newNode: WorkflowGraphNode = {
      id,
      type,
      name: d.name,
      roleTitle: d.roleTitle,
      description: '',
      systemPrompt:
        type === 'verifier'
          ? 'ตรวจสอบความถูกต้อง ความครบถ้วน และความสอดคล้องกับกรอบคุณธรรม 5 ประการ ตอบเป็น JSON { passed, score, feedback, summary }'
          : 'คุณคือตัวแทน AI ของศูนย์คุณธรรม (องค์การมหาชน) ตอบเป็นภาษาไทยที่สุภาพ ถูกต้อง และอ้างอิงแหล่งข้อมูลเสมอ',
      modelMode: d.modelMode,
      customModel: '',
      allowedTools: type === 'agent' ? ['query_mdc_database'] : [],
      allowedDatasets: ['*'],
      requireHitl: type === 'hitl_gate',
      maxRetries: type === 'verifier' ? 1 : 0,
      verificationCriteria: type === 'verifier' ? 'ความถูกต้อง ครบถ้วน และมีแหล่งอ้างอิงชัดเจน' : '',
      x: 420 + offset,
      y: 120 + offset
    };
    setDraftGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setIsNodeModalOpen(true);
    setIsDirty(true);
  };

  const handleDeleteNode = useCallback((nodeId: string) => {
    const target = draftGraph.nodes.find((n) => n.id === nodeId);
    if (!target || target.type === 'start' || target.type === 'output') return;
    if (!window.confirm(`ยืนยันการลบ Node "${target.name}" และเส้นเชื่อมที่เกี่ยวข้อง?`)) return;
    setDraftGraph((prev) => ({
      nodes: prev.nodes.filter((n) => n.id !== nodeId),
      edges: prev.edges.filter((e) => e.source !== nodeId && e.target !== nodeId)
    }));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
      setIsNodeModalOpen(false);
    }
    setIsDirty(true);
  }, [draftGraph.nodes, selectedNodeId]);

  const handleAddEdge = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const exists = draftGraph.edges.some((e) => e.source === sourceId && e.target === targetId);
    if (exists) return;
    const srcNode = draftGraph.nodes.find((n) => n.id === sourceId);
    const defaultCond: WorkflowEdgeCondition =
      srcNode?.type === 'verifier' ? 'pass' : 'always';
    const id = `e_${sourceId}_${targetId}_${Date.now().toString(36).slice(-3)}`;
    setDraftGraph((prev) => ({
      ...prev,
      edges: [
        ...prev.edges,
        {
          id,
          source: sourceId,
          target: targetId,
          label: defaultCond === 'pass' ? 'ผ่าน' : '',
          condition: defaultCond
        }
      ]
    }));
    setSelectedEdgeId(id);
    setIsDirty(true);
  };

  const handleUpdateEdgeCondition = (edgeId: string, condition: WorkflowEdgeCondition) => {
    setDraftGraph((prev) => ({
      ...prev,
      edges: prev.edges.map((e) =>
        e.id === edgeId
          ? {
              ...e,
              condition,
              label: condition === 'pass' ? 'ผ่าน' : condition === 'retry' ? 'แก้ไขใหม่' : ''
            }
          : e
      )
    }));
    setIsDirty(true);
  };

  const handleDeleteEdge = useCallback((edgeId: string) => {
    setDraftGraph((prev) => ({
      ...prev,
      edges: prev.edges.filter((e) => e.id !== edgeId)
    }));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
    setIsDirty(true);
  }, [selectedEdgeId]);

  // Keyboard shortcuts: Delete selected node/edge & Escape to close popup dialog
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isNodeModalOpen) {
        setIsNodeModalOpen(false);
        return;
      }
      if (e.key === 'Delete') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        if (selectedNodeId) {
          const target = draftGraph.nodes.find((n) => n.id === selectedNodeId);
          if (target && target.type !== 'start' && target.type !== 'output') {
            e.preventDefault();
            handleDeleteNode(selectedNodeId);
          }
        } else if (selectedEdgeId) {
          e.preventDefault();
          handleDeleteEdge(selectedEdgeId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNodeModalOpen, selectedNodeId, selectedEdgeId, draftGraph.nodes, handleDeleteNode, handleDeleteEdge]);

  const handleAutoLayout = () => {
    setDraftGraph((prev) => computeAutoLayout(prev));
    setIsDirty(true);
  };

  const handleSaveWorkflow = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveAiWorkflow(selectedTaskKey, {
        title: activeTaskMeta.title,
        description: activeTaskMeta.detail,
        isActive: draftIsActive,
        graph: draftGraph
      });
      setWorkflows((prev) => prev.map((w) => (w.taskKey === selectedTaskKey ? saved : w)));
      setIsDirty(false);
      setFeedback({
        ok: true,
        msg: `บันทึก Workflow "${saved.title}" เรียบร้อยแล้ว (${saved.graph.nodes.length} nodes, ${saved.graph.edges.length} edges • ${saved.isActive ? 'เปิดใช้งานจริง' : 'โหมดร่าง/ทดสอบ'})`
      });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'บันทึก Workflow ไม่สำเร็จ' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetWorkflow = async () => {
    if (!window.confirm(`ต้องการรีเซ็ต Workflow "${activeTaskMeta.title}" กลับเป็น Blueprint มาตรฐานเริ่มต้นหรือไม่?`)) return;
    setResetting(true);
    setFeedback(null);
    try {
      const restored = await resetAiWorkflow(selectedTaskKey);
      setWorkflows((prev) => prev.map((w) => (w.taskKey === selectedTaskKey ? restored : w)));
      setDraftGraph(restored.graph);
      setDraftIsActive(restored.isActive);
      setIsDirty(false);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setIsNodeModalOpen(false);
      setFeedback({ ok: true, msg: 'รีเซ็ตกราฟกลับเป็น Blueprint มาตรฐานเรียบร้อยแล้ว' });
    } catch (err: unknown) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'รีเซ็ตไม่สำเร็จ' });
    } finally {
      setResetting(false);
    }
  };

  const handleRunWorkflow = async () => {
    if (!goalPrompt.trim()) return;
    setRunning(true);
    setRunError(null);
    setLastRun(null);
    try {
      const res = await runAiWorkflow(selectedTaskKey, {
        goalPrompt: goalPrompt.trim(),
        graph: draftGraph
      });
      setLastRun(res);
      await loadData();
      if (res.status === 'pending_approval') {
        onHitlQueued?.();
      }
    } catch (err: unknown) {
      setRunError(err instanceof Error ? err.message : 'รัน Workflow ไม่สำเร็จ');
    } finally {
      setRunning(false);
    }
  };

  const handleRunAutonomousCycle = async () => {
    setRunningAutonomous(true);
    setAutonomousFeedback(null);
    try {
      const res = await runScheduledAutonomousAgents();
      setAutonomousFeedback(`รันรอบ Autonomous อัตโนมัติสำเร็จ ${res.executed} ตัวแทน (ส่งรายการที่ต้องอนุมัติเข้าคิว HITL แล้ว)`);
      await loadData();
      onHitlQueued?.();
    } catch (err: unknown) {
      setAutonomousFeedback(`เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRunningAutonomous(false);
    }
  };

  const toggleNodeTool = (toolName: string) => {
    if (!selectedNode) return;
    const cur = new Set(selectedNode.allowedTools);
    if (cur.has(toolName)) cur.delete(toolName);
    else cur.add(toolName);
    updateNode(selectedNode.id, { allowedTools: Array.from(cur) });
  };

  const toggleNodeDataset = (dsId: string) => {
    if (!selectedNode) return;
    if (dsId === '*') {
      updateNode(selectedNode.id, { allowedDatasets: ['*'] });
      return;
    }
    const cur = new Set(selectedNode.allowedDatasets.filter((d) => d !== '*'));
    if (cur.has(dsId)) cur.delete(dsId);
    else cur.add(dsId);
    updateNode(selectedNode.id, { allowedDatasets: cur.size > 0 ? Array.from(cur) : ['*'] });
  };

  const relatedEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return draftGraph.edges.filter((e) => e.source === selectedNodeId || e.target === selectedNodeId);
  }, [draftGraph.edges, selectedNodeId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Kanit', sans-serif" }}>
      <style>{`
        .mdc-wf-shell { display: grid; grid-template-columns: 275px minmax(0, 1fr); gap: 14px; align-items: start; }
        .mdc-wf-modal-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
        @media (max-width: 900px) { .mdc-wf-shell { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 720px) { .mdc-wf-modal-grid { grid-template-columns: minmax(0, 1fr); } }
      `}</style>

      <div className="mdc-wf-shell">
        {/* LEFT SIDEBAR: 6 AI Workload Groups (Advance — 6 กลุ่มงานที่ใช้ AI จริง) */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
            <Workflow size={17} color="#7c3aed" />
            <span>กลุ่มงานที่ใช้ AI (6 กลุ่มงาน)</span>
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '-6px' }}>
            เลือกกลุ่มงานเพื่อแก้ไขกราฟทีม Agentic AI (Orchestrator → Agents → Verifier)
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {AI_TASK_META_LIST.map((item) => {
              const wf = workflows.find((w) => w.taskKey === item.key);
              const isSelected = selectedTaskKey === item.key;
              const isLive = isSelected ? draftIsActive : Boolean(wf?.isActive);
              const nodeCount = isSelected ? draftGraph.nodes.length : (wf?.graph?.nodes?.length || 0);

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectTaskGroup(item.key)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 11px',
                    borderRadius: '10px',
                    border: isSelected ? '2px solid #7c3aed' : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? '#f5f3ff' : '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    transition: 'all 0.14s ease',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '6px',
                          backgroundColor: isSelected ? '#7c3aed' : '#e2e8f0',
                          color: isSelected ? '#ffffff' : '#334155',
                          fontSize: '11px',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {item.num}
                      </span>
                      <span style={{ fontSize: '12.5px', fontWeight: 700, color: isSelected ? '#4c1d95' : '#0f172a', lineHeight: 1.25 }}>
                        {item.title}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#64748b', paddingLeft: '26px' }}>
                    {item.location}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', paddingLeft: '26px', marginTop: '2px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: isLive ? '#ecfdf5' : '#f1f5f9',
                        color: isLive ? '#047857' : '#64748b',
                        border: `1px solid ${isLive ? '#a7f3d0' : '#cbd5e1'}`
                      }}
                    >
                      {isLive ? '● เปิดใช้จริง' : '○ โหมดร่าง'}
                    </span>
                    <span style={{ fontSize: '10px', color: '#475569', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', padding: '1px 6px', borderRadius: '999px' }}>
                      {nodeCount} nodes
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Preserved Autonomous Scheduled Run Trigger */}
          <div style={{ marginTop: '6px', paddingTop: '10px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button
              type="button"
              disabled={runningAutonomous}
              onClick={() => void handleRunAutonomousCycle()}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 10px',
                borderRadius: '9px',
                border: '1px solid #c4b5fd',
                backgroundColor: '#f5f3ff',
                color: '#6d28d9',
                fontSize: '12px',
                fontWeight: 700,
                cursor: runningAutonomous ? 'wait' : 'pointer',
                fontFamily: "'Kanit', sans-serif"
              }}
            >
              <Clock size={13} />
              <span>{runningAutonomous ? 'กำลังรันรอบอัตโนมัติ...' : 'รันรอบ Autonomous ตามตารางทันที'}</span>
            </button>
            {autonomousFeedback && (
              <div style={{ padding: '7px 9px', borderRadius: '8px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', fontSize: '11px', fontWeight: 600 }}>
                {autonomousFeedback}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT MAIN AREA: Toolbar + Canvas + Inspector + Playground */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          {/* Workflow Header & Toolbar */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                    {activeTaskMeta.num}. {activeTaskMeta.title}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', padding: '1px 8px', borderRadius: '999px' }}>
                    {activeTaskMeta.location}
                  </span>
                  {isDirty && (
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#b45309', backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '1px 8px', borderRadius: '999px' }}>
                      ● ยังไม่บันทึก
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  {activeWorkflow?.description || activeTaskMeta.detail}
                </div>
              </div>

              {/* Active Workflow Toggle Switch */}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: draftIsActive ? '1.5px solid #10b981' : '1px solid #cbd5e1',
                  backgroundColor: draftIsActive ? '#ecfdf5' : '#f8fafc',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: draftIsActive ? '#065f46' : '#475569'
                }}
                title="เมื่อเปิดไว้ ระบบกลาง AI Gateway ที่มี taskKey ของกลุ่มงานนี้จะรันผ่านกราฟทีม Agentic AI อัตโนมัติ (หากปิดจะใช้การเรียก LLM รอบเดียวตามปกติ)"
              >
                <input
                  type="checkbox"
                  checked={draftIsActive}
                  onChange={(e) => {
                    setDraftIsActive(e.target.checked);
                    setIsDirty(true);
                  }}
                />
                <Power size={14} color={draftIsActive ? '#059669' : '#64748b'} />
                <span>เปิดใช้ Agentic Workflow กับหน้าใช้งานจริง</span>
              </label>
            </div>

            {/* Node Creation & Graph Actions Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b', marginRight: '2px' }}>เพิ่ม Node:</span>
                {([
                  { type: 'agent' as WorkflowNodeType, label: '+ Agent', icon: Bot, color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd' },
                  { type: 'orchestrator' as WorkflowNodeType, label: '+ Orchestrator', icon: Cpu, color: '#6d28d9', bg: '#f5f3ff', border: '#c4b5fd' },
                  { type: 'verifier' as WorkflowNodeType, label: '+ Verifier', icon: ShieldCheck, color: '#b45309', bg: '#fffbeb', border: '#fcd34d' },
                  { type: 'hitl_gate' as WorkflowNodeType, label: '+ HITL Gate', icon: UserCheck, color: '#be185d', bg: '#fdf2f8', border: '#f9a8d4' }
                ]).map((b) => {
                  const Icon = b.icon;
                  return (
                    <button
                      key={b.type}
                      type="button"
                      onClick={() => handleAddNode(b.type)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: `1px solid ${b.border}`,
                        backgroundColor: b.bg,
                        color: b.color,
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: "'Kanit', sans-serif"
                      }}
                    >
                      <Icon size={13} />
                      <span>{b.label}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleAutoLayout}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: "'Kanit', sans-serif" }}
                >
                  <LayoutGrid size={13} />
                  <span>Auto Layout</span>
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetWorkflow()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: '1px solid #fed7aa', backgroundColor: '#fff7ed', color: '#c2410c', fontSize: '12px', fontWeight: 700, cursor: resetting ? 'wait' : 'pointer', fontFamily: "'Kanit', sans-serif" }}
                >
                  <RotateCcw size={13} />
                  <span>{resetting ? 'กำลังรีเซ็ต...' : 'รีเซ็ตค่าเริ่มต้น'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveWorkflow()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 14px', borderRadius: '8px', border: 'none', backgroundColor: '#4f46e5', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer', fontFamily: "'Kanit', sans-serif" }}
                >
                  <Save size={14} />
                  <span>{saving ? 'กำลังบันทึก...' : 'บันทึก Workflow'}</span>
                </button>
              </div>
            </div>

            {feedback && (
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: feedback.ok ? '#047857' : '#dc2626',
                  backgroundColor: feedback.ok ? '#ecfdf5' : '#fef2f2',
                  border: `1px solid ${feedback.ok ? '#a7f3d0' : '#fecaca'}`,
                  padding: '7px 11px',
                  borderRadius: '8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {feedback.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                <span>{feedback.msg}</span>
              </div>
            )}

            {/* Full-Width Interactive Canvas */}
            {loading && workflows.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                กำลังโหลด Workflow Graph...
              </div>
            ) : (
              <AgentWorkflowCanvas
                graph={draftGraph}
                fitKey={selectedTaskKey}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                nodeTraces={lastRun?.nodeTraces || []}
                onSelectNode={setSelectedNodeId}
                onOpenNodeInspector={(nid) => {
                  setSelectedNodeId(nid);
                  setSelectedEdgeId(null);
                  setIsNodeModalOpen(true);
                }}
                onSelectEdge={setSelectedEdgeId}
                onMoveNode={handleMoveNode}
                onDeleteNode={handleDeleteNode}
                onAddEdge={handleAddEdge}
                onUpdateEdgeCondition={handleUpdateEdgeCondition}
                onDeleteEdge={handleDeleteEdge}
              />
            )}

            {/* 2-Column Centered Popup Dialog for Node Property Inspector */}
            {isNodeModalOpen && selectedNode && (
              <div
                onClick={() => setIsNodeModalOpen(false)}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 1200,
                  backgroundColor: 'rgba(15, 23, 42, 0.45)',
                  backdropFilter: 'blur(3px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '20px'
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`ตั้งค่า Node ${selectedNode.name}`}
                  style={{
                    width: '94vw',
                    maxWidth: '820px',
                    maxHeight: '88vh',
                    backgroundColor: '#ffffff',
                    borderRadius: '16px',
                    border: `1.5px solid ${(NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).border}`,
                    boxShadow: '0 24px 60px -12px rgba(15, 23, 42, 0.28)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    fontFamily: "'Kanit', sans-serif"
                  }}
                >
                  {/* Modal Header */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '14px 18px',
                      backgroundColor: (NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).headerBg,
                      borderBottom: `1px solid ${(NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).border}`
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: '#ffffff',
                            color: (NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).color,
                            border: `1px solid ${(NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).border}`
                          }}
                        >
                          {(NODE_TYPE_STYLES[selectedNode.type] || NODE_TYPE_STYLES.agent).label}
                        </span>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                          ตั้งค่าบทบาท สิทธิ์เครื่องมือ และขอบเขตข้อมูล
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                        Node ID: {selectedNode.id}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNodeModalOpen(false)}
                      title="ปิดหน้าต่าง (Esc)"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '9px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: '#334155',
                        flexShrink: 0
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* Modal Body (2-Column Grid) */}
                  <div style={{ padding: '16px 18px', overflowY: 'auto', flex: 1 }}>
                    <div className="mdc-wf-modal-grid">
                      {/* Left Column: Identity, Model, Prompt, Verifier */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ชื่อ Node</label>
                          <input
                            value={selectedNode.name}
                            onChange={(e) => updateNode(selectedNode.id, { name: e.target.value })}
                            style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', fontSize: '13px' }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>บทบาท (Role Title)</label>
                            <input
                              value={selectedNode.roleTitle}
                              onChange={(e) => updateNode(selectedNode.id, { roleTitle: e.target.value })}
                              style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', fontSize: '12.5px' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>ประเภท Node</label>
                            <select
                              disabled={selectedNode.type === 'start' || selectedNode.type === 'output'}
                              value={selectedNode.type}
                              onChange={(e) => updateNode(selectedNode.id, { type: e.target.value as WorkflowNodeType })}
                              style={{ width: '100%', marginTop: '4px', padding: '8px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', fontSize: '12.5px' }}
                            >
                              <option value="start">Start</option>
                              <option value="orchestrator">Orchestrator</option>
                              <option value="agent">Specialist Agent</option>
                              <option value="verifier">Verifier / QA</option>
                              <option value="hitl_gate">HITL Gate</option>
                              <option value="output">Output</option>
                            </select>
                          </div>
                        </div>

                        {selectedNode.type !== 'start' && selectedNode.type !== 'output' && selectedNode.type !== 'hitl_gate' && (
                          <>
                            <div>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>โมเดล AI ที่ใช้</label>
                              <select
                                value={selectedNode.modelMode}
                                onChange={(e) => updateNode(selectedNode.id, { modelMode: e.target.value as WorkflowNodeModelMode })}
                                style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', fontSize: '12.5px' }}
                              >
                                <option value="inherit">สืบทอดตามกลุ่มงาน (จากหน้า AI Provider)</option>
                                <option value="fast">Fast Tier (เร็ว / ประหยัด Token)</option>
                                <option value="standard">Standard Tier (สมดุล)</option>
                                <option value="reasoning">Reasoning Tier (เชิงลึก)</option>
                                <option value="custom">Custom (ระบุชื่อโมเดลเอง)</option>
                              </select>
                              {selectedNode.modelMode === 'custom' && (
                                <input
                                  value={selectedNode.customModel}
                                  onChange={(e) => updateNode(selectedNode.id, { customModel: e.target.value })}
                                  placeholder="เช่น google/gemini-4-neon"
                                  style={{ width: '100%', boxSizing: 'border-box', marginTop: '6px', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #8b5cf6', backgroundColor: '#fff', fontFamily: 'monospace', fontSize: '12.5px' }}
                                />
                              )}
                            </div>

                            <div>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>คำสั่งควบคุมพฤติกรรม (System Prompt)</label>
                              <textarea
                                rows={6}
                                value={selectedNode.systemPrompt}
                                onChange={(e) => updateNode(selectedNode.id, { systemPrompt: e.target.value })}
                                style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '9px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', fontSize: '12px', lineHeight: 1.5 }}
                              />
                            </div>
                          </>
                        )}

                        {selectedNode.type === 'verifier' && (
                          <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#92400e' }}>เกณฑ์ตรวจสอบความถูกต้อง</label>
                              <textarea
                                rows={2}
                                value={selectedNode.verificationCriteria}
                                onChange={(e) => updateNode(selectedNode.id, { verificationCriteria: e.target.value })}
                                style={{ width: '100%', boxSizing: 'border-box', marginTop: '4px', padding: '7px 9px', borderRadius: '7px', border: '1px solid #fcd34d', backgroundColor: '#fff', fontSize: '12px' }}
                              />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, color: '#92400e' }}>
                              <span>จำนวนรอบ Retry สูงสุด:</span>
                              <input
                                type="number"
                                min={0}
                                max={3}
                                value={selectedNode.maxRetries}
                                onChange={(e) => updateNode(selectedNode.id, { maxRetries: Math.max(0, Math.min(3, Number(e.target.value) || 0)) })}
                                style={{ width: '68px', padding: '5px 7px', borderRadius: '7px', border: '1px solid #fcd34d', textAlign: 'right', background: '#fff', fontWeight: 700 }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right Column: Tools, Data Scope, HITL, Edges */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {(selectedNode.type === 'agent' || selectedNode.type === 'orchestrator') && (
                          <>
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <Wrench size={13} color="#7c3aed" />
                                <span>สิทธิ์เครื่องมือ (Tools Allowlist):</span>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                {toolCatalog.map((t) => {
                                  const checked = selectedNode.allowedTools.includes(t.name);
                                  return (
                                    <label key={t.name} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', padding: '6px 9px', borderRadius: '8px', border: checked ? '1px solid #c4b5fd' : '1px solid #e2e8f0', backgroundColor: checked ? '#f5f3ff' : '#f8fafc', cursor: 'pointer', fontSize: '11.5px' }}>
                                      <input type="checkbox" checked={checked} onChange={() => toggleNodeTool(t.name)} style={{ marginTop: '2px' }} />
                                      <div>
                                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{t.label}</div>
                                        <div style={{ fontSize: '10.5px', color: '#64748b', fontFamily: 'monospace' }}>{t.name}</div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <Database size={13} color="#0284c7" />
                                <span>ขอบเขตข้อมูล (Data Scope):</span>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px 10px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                {DATASET_OPTIONS.map((ds) => (
                                  <label key={ds.id} style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', color: '#334155', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={selectedNode.allowedDatasets.includes(ds.id)} onChange={() => toggleNodeDataset(ds.id)} />
                                    <span>{ds.label}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          </>
                        )}

                        {selectedNode.type !== 'start' && selectedNode.type !== 'output' && (
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 11px', borderRadius: '9px', backgroundColor: '#fdf2f8', border: '1px solid #f9a8d4', fontSize: '12px', fontWeight: 700, color: '#9d174d', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={selectedNode.requireHitl || selectedNode.type === 'hitl_gate'}
                              disabled={selectedNode.type === 'hitl_gate'}
                              onChange={(e) => updateNode(selectedNode.id, { requireHitl: e.target.checked })}
                            />
                            <span>ส่งงานผ่านคิวอนุมัติ HITL (Pending Approval)</span>
                          </label>
                        )}

                        {relatedEdges.length > 0 && (
                          <div style={{ paddingTop: '8px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>เส้นเชื่อมที่เกี่ยวข้อง ({relatedEdges.length}):</div>
                            {relatedEdges.map((e) => {
                              const isOut = e.source === selectedNode.id;
                              const other = draftGraph.nodes.find((n) => n.id === (isOut ? e.target : e.source));
                              return (
                                <div key={e.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', padding: '6px 8px', borderRadius: '7px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11.5px' }}>
                                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    <strong>{isOut ? '→' : '←'}</strong> {other?.name || (isOut ? e.target : e.source)}
                                  </span>
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                    <select
                                      value={e.condition}
                                      onChange={(ev) => handleUpdateEdgeCondition(e.id, ev.target.value as WorkflowEdgeCondition)}
                                      style={{ fontSize: '10.5px', padding: '2px 5px', borderRadius: '5px', border: '1px solid #cbd5e1', backgroundColor: '#fff' }}
                                    >
                                      <option value="always">always</option>
                                      <option value="pass">pass</option>
                                      <option value="retry">retry</option>
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEdge(e.id)}
                                      style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                                      title="ลบเส้นเชื่อม"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Modal Footer */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px 18px',
                      backgroundColor: '#f8fafc',
                      borderTop: '1px solid #e2e8f0'
                    }}
                  >
                    <div>
                      {selectedNode.type !== 'start' && selectedNode.type !== 'output' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteNode(selectedNode.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '8px 13px',
                            borderRadius: '9px',
                            border: '1px solid #fecaca',
                            backgroundColor: '#fef2f2',
                            color: '#dc2626',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontFamily: "'Kanit', sans-serif"
                          }}
                        >
                          <Trash2 size={14} />
                          <span>ลบ Node นี้</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNodeModalOpen(false)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '8px 18px',
                        borderRadius: '9px',
                        border: 'none',
                        backgroundColor: '#4f46e5',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: "'Kanit', sans-serif"
                      }}
                    >
                      <CheckCircle2 size={15} />
                      <span>เสร็จสิ้น / ปิดหน้าต่าง</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Workflow Test Playground & Run Trace */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #ddd6fe', borderRadius: '14px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#5b21b6', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Play size={15} />
              <span>ทดสอบรัน Workflow นี้ (จำลองตามกราฟบน Canvas ล่าสุด)</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={goalPrompt}
                onChange={(e) => setGoalPrompt(e.target.value)}
                placeholder="ระบุคำสั่ง/โจทย์สำหรับทดสอบกราฟ Workflow นี้..."
                style={{ flex: '1 1 300px', padding: '9px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
              <button
                type="button"
                disabled={running}
                onClick={() => void handleRunWorkflow()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: '9px',
                  border: 'none',
                  backgroundColor: '#7c3aed',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: running ? 'wait' : 'pointer',
                  fontFamily: "'Kanit', sans-serif"
                }}
              >
                <Play size={14} />
                <span>{running ? 'กำลังรันทีละ Node...' : 'ทดสอบรัน Workflow'}</span>
              </button>
            </div>

            {runError && (
              <div style={{ padding: '10px 12px', borderRadius: '9px', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={15} />
                <span>{runError}</span>
              </div>
            )}

            {lastRun && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 700, flexWrap: 'wrap' }}>
                    {lastRun.status === 'pending_approval' ? (
                      <span style={{ padding: '3px 10px', borderRadius: '999px', backgroundColor: '#fdf2f8', color: '#be185d', border: '1px solid #f9a8d4', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> ส่งเข้าคิว HITL รออนุมัติ ({lastRun.hitlItemId})
                      </span>
                    ) : (
                      <span style={{ padding: '3px 10px', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <ShieldCheck size={12} /> รัน Workflow สำเร็จ ({lastRun.nodeTraces.length} ขั้นตอน)
                      </span>
                    )}
                    <span style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#4338ca' }}>
                      <GitBranch size={11} style={{ verticalAlign: 'middle' }} /> {lastRun.traceId}
                    </span>
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                    {lastRun.durationMs} ms • Mode: <strong>{lastRun.executionMode}</strong> • Tokens: <strong>{lastRun.usage.total_tokens}</strong>
                  </span>
                </div>

                {/* Node-by-Node Trace Timeline */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#0369a1' }}>ลำดับการทำงานทีละ Node (Node-by-Node Trace):</div>
                  {lastRun.nodeTraces.map((tr, idx) => {
                    const st = NODE_TYPE_STYLES[tr.nodeType] || NODE_TYPE_STYLES.agent;
                    return (
                      <div key={`${tr.nodeId}_${idx}`} style={{ padding: '8px 11px', borderRadius: '9px', backgroundColor: '#ffffff', border: `1px solid ${st.border}`, fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ color: st.color }}>#{idx + 1} [{st.label}]</strong>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{tr.nodeName}</span>
                            {tr.attempt > 1 && (
                              <span style={{ fontSize: '10px', fontWeight: 700, color: '#b45309', backgroundColor: '#fffbeb', border: '1px solid #fcd34d', padding: '0 6px', borderRadius: '999px' }}>
                                รอบที่ {tr.attempt}
                              </span>
                            )}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                            {tr.modelUsed} • {tr.durationMs}ms
                          </span>
                        </div>
                        {tr.toolCalls && tr.toolCalls.length > 0 && (
                          <div style={{ fontSize: '11px', color: '#4338ca' }}>
                            🔧 Tools: {tr.toolCalls.map((tc) => `${tc.tool} (${tc.ok ? 'ok' : 'err'})`).join(', ')}
                          </div>
                        )}
                        {tr.verifiedFeedback && (
                          <div style={{ fontSize: '11px', fontWeight: 700, color: tr.verifiedPassed ? '#047857' : '#b45309' }}>
                            {tr.verifiedPassed ? '✓ Verifier ผ่าน' : '↻ Verifier ขอให้แก้ไข'} ({tr.verifiedScore ?? '-'}/100): {tr.verifiedFeedback}
                          </div>
                        )}
                        <div style={{ color: '#475569', fontSize: '11.5px', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                          {tr.outputPreview}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Final Output */}
                <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '9px', padding: '12px', whiteSpace: 'pre-wrap', fontSize: '12.5px', lineHeight: 1.6, color: '#0f172a' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#0f766e', marginBottom: '5px' }}>ผลลัพธ์สุดท้าย (Final Output):</div>
                  {lastRun.finalOutput}
                </div>
              </div>
            )}

            {/* Recent Runs History (Preserved) */}
            {recentRuns.length > 0 && (
              <div style={{ marginTop: '6px', paddingTop: '11px', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#334155', marginBottom: '7px' }}>
                  ประวัติการรัน Agent / Workflow ล่าสุด ({recentRuns.length} รอบ)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {recentRuns.slice(0, 8).map((r, idx) => (
                    <div key={String(r.id || idx)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '6px 10px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11.5px', flexWrap: 'wrap' }}>
                      <span>
                        <strong style={{ color: String(r.agent_id || '').startsWith('workflow:') ? '#7c3aed' : '#4f46e5' }}>
                          {String(r.agent_name || r.agent_id)}
                        </strong>
                        <span style={{ color: '#64748b', marginLeft: '6px' }}>[{String(r.trigger_type || 'manual')}]</span>
                        <span style={{ color: '#334155', marginLeft: '6px' }}>{String(r.goal_prompt || '').slice(0, 68)}</span>
                      </span>
                      <span style={{ display: 'inline-flex', gap: '8px', color: '#475569', fontFamily: 'monospace' }}>
                        <strong>{String(r.status || '')}</strong>
                        <span>{Number(r.duration_ms || 0)}ms</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
