import { useState, useEffect } from 'react';

export type MoralLanguageCode = 'th' | 'en' | 'zh';

export interface MoralLanguageOption {
  code: MoralLanguageCode;
  label: string;
  shortLabel: string;
  flag: string;
}

export const MORAL_LANGUAGE_OPTIONS: MoralLanguageOption[] = [
  { code: 'th', label: 'ไทย', shortLabel: 'ไทย', flag: '🇹🇭' },
  { code: 'en', label: 'Eng', shortLabel: 'Eng', flag: '🇬🇧' },
  { code: 'zh', label: 'ภาษาจีน (中文)', shortLabel: 'ภาษาจีน', flag: '🇨🇳' }
];

const STORAGE_KEY = 'moral_center_language_v1';
const EVENT_NAME = 'moral-language-change';

export function getStoredMoralLanguage(): MoralLanguageCode {
  if (typeof window === 'undefined') return 'th';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'th' || saved === 'en' || saved === 'zh') {
    return saved;
  }
  return 'th';
}

export function setStoredMoralLanguage(lang: MoralLanguageCode): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, lang);
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: lang }));
  applyDomLanguageTranslation(lang);
}

// Phrase dictionary ordered from longer/more specific phrases to shorter terms
const PHRASE_DICTIONARY: Array<{ th: string; en: string; zh: string }> = [
  { th: '1. AI Provider, Model & Key Pool', en: '1. AI Provider, Model & Key Pool', zh: '1. AI 提供商、模型与密钥池' },
  {
    th: 'จัดการการเชื่อมต่อ AI, ตัวแทน AI, คิวอนุมัติ, โควตา และการตั้งค่า Social Eye',
    en: 'Manage AI connections, AI agents, approval queues, token quotas, and Social Eye settings.',
    zh: '管理 AI 连接、AI 智能体、审批队列、配额及 Social Eye 设置。'
  },
  // SocialEye integrated platform labels & settings subtabs
  { th: 'สถิติและแนวโน้มดัชนีคุณธรรม 5 ด้าน', en: '5 Moral Index Statistics & Trends', zh: '五项道德指数统计与趋势' },
  { th: 'ความรู้สึก ความรุนแรง และสัญญาณทางสังคม 4 แหล่ง', en: 'Sentiment, Severity & 4-Source Social Signals', zh: '情绪、严重性与四来源社会信号' },
  { th: 'การกระจายตัวของดัชนีรายจังหวัด', en: 'Provincial Index Distribution', zh: '各府指数分布' },
  { th: 'กลุ่มประเด็นสำคัญจากสื่อออนไลน์', en: 'Key Online Media Topic Clusters', zh: '在线媒体关键议题聚类' },
  { th: 'ความสนใจค้นหา 0-100 และกระแสคำค้นไทย', en: 'Search Interest (0-100) & Thai Query Trends', zh: '搜索热度 (0-100) 与泰语搜索趋势' },
  { th: 'สืบค้นและวิเคราะห์ข้อมูลเชิงลึก', en: 'Query & Deep-Dive Analytics', zh: '检索与深度数据分析' },
  { th: 'ตรวจสอบความแม่นยำและชุดข้อมูลทองคำ', en: 'Accuracy Benchmark & Golden Dataset', zh: '准确度基准与黄金数据集' },
  { th: 'รายงานเชิงนโยบายและส่งออกข้อมูล', en: 'Policy Reports & Data Export', zh: '政策报告与数据导出' },
  { th: 'บันทึกการตรวจสอบระบบ (Audit Log)', en: 'System Audit Log', zh: '系统审计日志 (Audit Log)' },
  { th: 'การจัดการผู้ใช้งานและสิทธิ์', en: 'User & Permission Management', zh: '用户与权限管理' },
  { th: '5. ตั้งค่า Social Eye', en: '5. Social Eye Settings', zh: '5. Social Eye 设置' },
  { th: 'แนวโน้ม Google Trends', en: 'Google Trends', zh: 'Google Trends 趋势' },
  { th: 'แนวโน้มความพึงพอใจ', en: 'Satisfaction Trends', zh: '满意度趋势' },
  { th: 'การดึงข้อมูลและงบ AI', en: 'Ingestion & AI Budget', zh: '数据采集与 AI 预算' },
  { th: 'การแจ้งเตือนและช่องทาง', en: 'Alerts & Channels', zh: '告警与通知渠道' },
  { th: 'PDPA ผู้ใช้ และระบบ', en: 'PDPA, Users & System', zh: 'PDPA、用户与系统' },
  { th: 'แหล่งข้อมูลและคำค้น', en: 'Data Sources & Keywords', zh: '数据源与关键词' },
  { th: 'แผนที่ 77 จังหวัด', en: '77-Province Map', zh: '77 府地图' },
  { th: 'ตรวจสอบและรายงาน', en: 'Quality & Reports', zh: '质量检查与报告' },
  { th: 'ติดตามสถานการณ์', en: 'Monitoring', zh: '态势监测' },
  { th: 'เปิดหน้า Social Eye', en: 'Open Social Eye', zh: '打开 Social Eye' },
  { th: 'ตั้งค่า Social Eye', en: 'Social Eye Settings', zh: 'Social Eye 设置' },
  { th: 'โมเดล AI & API', en: 'AI Model & API', zh: 'AI 模型与 API' },
  { th: 'รายงานและข้อมูล', en: 'Reports & Data', zh: '报告与数据' },
  { th: 'ศูนย์วัดคุณภาพ', en: 'Quality Center', zh: '质量中心' },
  { th: 'กำลังดึงข่าว...', en: 'Fetching news...', zh: '正在抓取新闻...' },
  { th: 'บันทึกการตั้งค่า', en: 'Save Settings', zh: '保存设置' },
  { th: 'ระบบพร้อมทำงาน', en: 'System Ready', zh: '系统就绪' },
  { th: 'ภาพรวมดัชนี', en: 'Index Overview', zh: '指数概览' },
  { th: 'ถาม-ตอบข้อมูล', en: 'Data Q&A', zh: '数据问答' },
  { th: 'ดึงข้อมูลข่าว', en: 'Fetch News', zh: '抓取新闻' },
  { th: 'เปิดแท็บใหม่', en: 'Open New Tab', zh: '在新标签页打开' },
  { th: 'ประเด็นร้อน', en: 'Hot Topics', zh: '热点议题' },
  { th: 'เต็มหน้าจอ', en: 'Fullscreen', zh: '全屏' },
  { th: 'ย่อขนาด', en: 'Exit Fullscreen', zh: '退出全屏' },
  { th: 'รีเฟรช', en: 'Refresh', zh: '刷新' },
  { th: 'พอเพียง', en: 'Sufficiency', zh: '适足' },
  { th: 'วินัย', en: 'Discipline', zh: '纪律' },
  { th: 'สุจริต', en: 'Integrity', zh: '诚信' },
  { th: 'จิตอาสา', en: 'Public Mind', zh: '公益心' },
  { th: 'กตัญญู', en: 'Gratitude', zh: '感恩' },
  // TOR 4.5 AI Governance, Agentic AI, HITL, Token Quota, NLP Sentiment & Platform Logs
  // Unified Top Header Bar, Report Studio, Agency API Portal, Settings, Dataset Hub, Logs & Admin Lock Cards
  {
    th: 'ปุ่มและการเข้าถึงหน้าตั้งค่าระบบ (Settings) เปิดให้ใช้งานเฉพาะเมื่อเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ (Admin) เท่านั้น',
    en: 'System Settings access is restricted to authenticated Admin accounts only.',
    zh: '系统设置仅限已登录的管理员 (Admin) 账户访问。'
  },
  {
    th: 'เมนูและการเข้าถึงหน้าจัดทำรายงาน (Report Studio) เปิดให้ใช้งานเฉพาะเมื่อเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ (Admin) เท่านั้น',
    en: 'Report Studio access is restricted to authenticated Admin accounts only.',
    zh: '报告工作室 (Report Studio) 仅限已登录的管理员 (Admin) 账户访问。'
  },
  {
    th: 'หน้าติดตามและตรวจสอบประวัติการทำงานระบบ (Platform Log & Audit Center) เปิดให้ใช้งานเฉพาะบัญชีผู้ดูแลระบบ (Admin) เท่านั้น',
    en: 'Platform Log & Audit Center access is restricted to authenticated Admin accounts only.',
    zh: '平台日志与审计中心仅限管理员 (Admin) 账户访问。'
  },
  {
    th: 'กำหนดรูปแบบธีมการแสดงผลของแพลตฟอร์ม และตั้งค่าการเชื่อมต่อ AI วิเคราะห์ผลกระทบโครงการ',
    en: 'Configure platform display themes and AI connections for project impact analysis.',
    zh: '配置平台显示主题与用于项目影响分析的 AI 连接。'
  },
  {
    th: 'สงวนสิทธิ์เฉพาะบัญชีผู้ดูแลระบบ (Account Admin Only)',
    en: 'Restricted to Administrator Accounts Only',
    zh: '仅限系统管理员账户 (Admin Only)'
  },
  {
    th: 'ระบบจัดการ Dataset & แดชบอร์ด Synergy ข้อมูล',
    en: 'Dataset Management & Data Synergy Dashboard',
    zh: '数据集管理与数据协同仪表板'
  },
  {
    th: 'ระบบจัดการคลังข้อมูล',
    en: 'Data Repository Management System',
    zh: '数据仓库管理系统'
  },
  {
    th: 'ระบบจัดการ Synergy ข้อมูล',
    en: 'Data Synergy Management System',
    zh: '数据协同管理系统'
  },
  {
    th: 'ระบบติดตามการทำงานย้อนกลับ (Traceability)',
    en: 'System Activity Traceability',
    zh: '系统活动可追溯性'
  },
  {
    th: 'บัญชีผู้ใช้ไม่ซ้ำกันในช่วงเวลาที่เลือก',
    en: 'Unique user accounts in the selected time range',
    zh: '所选时间段内的唯一用户账户'
  },
  {
    th: 'ไม่พบรายการ Log ที่ตรงตามเงื่อนไขที่เลือก',
    en: 'No log entries match the selected filters',
    zh: '未找到符合所选条件的日志记录'
  },
  {
    th: 'API Key ประจำหน่วยงาน (Authentication)',
    en: 'Agency API Key (Authentication)',
    zh: '机构 API 密钥 (身份验证)'
  },
  {
    th: 'สตูดิโอจัดทำรายงาน (Report Studio)',
    en: 'Report Studio',
    zh: '报告工作室 (Report Studio)'
  },
  {
    th: 'คู่มือสอนวิธีใช้งาน API ทีละขั้นตอน',
    en: 'Step-by-Step API Usage Guide',
    zh: 'API 分步使用指南'
  },
  {
    th: 'รายการ REST API หัวข้อ Synergy',
    en: 'Synergy Topics REST API Endpoints',
    zh: '协同主题 REST API 接口'
  },
  {
    th: 'ตั้งค่าระบบ (System Settings)',
    en: 'System Settings',
    zh: '系统设置 (System Settings)'
  },
  {
    th: 'ศูนย์บริการ API หน่วยงานภาคี:',
    en: 'Partner Agency API Portal:',
    zh: '合作机构 API 服务门户:'
  },
  {
    th: 'รายการประวัติการทำงานทั้งหมด',
    en: 'All Activity Log Entries',
    zh: '所有活动日志记录'
  },
  {
    th: 'คลังข้อมูลภายในศูนย์คุณธรรม',
    en: 'MDC Internal Datasets',
    zh: '道德中心内部数据集'
  },
  {
    th: 'จัดการชุดข้อมูล & Synergy',
    en: 'Dataset & Synergy Hub',
    zh: '数据集与协同中心'
  },
  {
    th: 'AI Copilot ปรับแต่งรายงาน',
    en: 'AI Copilot Report Editor',
    zh: 'AI 助手报告编辑器'
  },
  {
    th: 'วัฒนธรรมจังหวัดเชียงราย',
    en: 'Chiang Rai Cultural Office',
    zh: '清莱府文化办公室'
  },
  {
    th: 'กำลังสร้าง PowerPoint...',
    en: 'Generating PowerPoint...',
    zh: '正在生成 PowerPoint...'
  },
  {
    th: 'คลังรายงานที่บันทึกไว้',
    en: 'Saved Reports Library',
    zh: '已保存报告库'
  },
  {
    th: 'ผู้ใช้งานที่เคลื่อนไหว',
    en: 'Active Users',
    zh: '活跃用户'
  },
  {
    th: 'กำลังโหลดข้อมูล Log...',
    en: 'Loading log entries...',
    zh: '正在加载日志数据...'
  },
  {
    th: 'รายละเอียด & Metadata',
    en: 'Details & Metadata',
    zh: '详情与元数据'
  },
  {
    th: 'คัดลอก API Key แล้ว',
    en: 'API Key Copied',
    zh: '已复制 API 密钥'
  },
  {
    th: 'คัดลอก Header แล้ว',
    en: 'Header Copied',
    zh: '已复制请求头'
  },
  {
    th: 'กิจกรรม / รายละเอียด',
    en: 'Action / Details',
    zh: '操作 / 详情'
  },
  {
    th: 'ล้าง Log หมดอายุทันที',
    en: 'Purge Expired Logs Now',
    zh: '立即清理过期日志'
  },
  {
    th: 'ขอบเขตพารามิเตอร์:',
    en: 'Parameter Scope:',
    zh: '参数范围:'
  },
  {
    th: 'กำลังสร้าง Word...',
    en: 'Generating Word...',
    zh: '正在生成 Word...'
  },
  {
    th: 'กำลังสร้างสไลด์...',
    en: 'Generating Slides...',
    zh: '正在生成幻灯片...'
  },
  {
    th: 'กำลังสร้าง PDF...',
    en: 'Generating PDF...',
    zh: '正在生成 PDF...'
  },
  {
    th: 'ให้ AI ปรับรายงาน',
    en: 'Apply with AI',
    zh: '使用 AI 调整报告'
  },
  {
    th: 'แสดงแถบเครื่องมือ',
    en: 'Show Toolbar',
    zh: '显示工具栏'
  },
  {
    th: 'ไล่รอยทั้ง Request',
    en: 'Trace Full Request',
    zh: '追踪完整请求'
  },
  {
    th: 'เข้าสู่ระบบ Admin',
    en: 'Admin Login',
    zh: '管理员登录'
  },
  {
    th: 'AI กำลังปรับ...',
    en: 'AI Updating...',
    zh: 'AI 正在调整...'
  },
  {
    th: 'แสดง AI Prompt',
    en: 'Show AI Prompt',
    zh: '显示 AI 提示词'
  },
  {
    th: 'คัดลอก API Key',
    en: 'Copy API Key',
    zh: '复制 API 密钥'
  },
  {
    th: 'กำลังสร้างใหม่...',
    en: 'Regenerating...',
    zh: '正在重新生成...'
  },
  {
    th: 'เหตุการณ์ทั้งหมด',
    en: 'Total Events',
    zh: '总事件数'
  },
  {
    th: 'บันทึกเป็นสำเนา',
    en: 'Save as Copy',
    zh: '另存为副本'
  },
  {
    th: 'Export รายงาน',
    en: 'Export Report',
    zh: '导出报告'
  },
  {
    th: 'กำลังบันทึก...',
    en: 'Saving...',
    zh: '正在保存...'
  },
  {
    th: 'คัดลอก Header',
    en: 'Copy Header',
    zh: '复制请求头'
  },
  {
    th: 'Live 10s: เปิด',
    en: 'Live 10s: On',
    zh: '实时 10 秒: 开'
  },
  {
    th: 'Live 10s: ปิด',
    en: 'Live 10s: Off',
    zh: '实时 10 秒: 关'
  },
  {
    th: 'สร้าง Key ใหม่',
    en: 'Rotate Key',
    zh: '重新生成密钥'
  },
  {
    th: '+ รายงานใหม่',
    en: '+ New Report',
    zh: '+ 新建报告'
  },
  {
    th: 'คลังชุดข้อมูล',
    en: 'Dataset Repository',
    zh: '数据集仓库'
  },
  {
    th: 'หัวข้อ SYNERGY',
    en: 'SYNERGY TOPICS',
    zh: '协同主题'
  },
  {
    th: 'บันทึกนโยบาย',
    en: 'Save Policy',
    zh: '保存策略'
  },
  {
    th: 'กลับหน้าหลัก',
    en: 'Back to Home',
    zh: '返回主页'
  },
  {
    th: 'กลับหน้าแรก',
    en: 'Back Home',
    zh: '返回首页'
  },
  {
    th: 'ขยายทั้งหมด',
    en: 'Expand All',
    zh: '全部展开'
  },
  {
    th: 'คลังรายงาน',
    en: 'Library',
    zh: '报告库'
  },
  {
    th: 'แสดงหน้าละ:',
    en: 'Per page:',
    zh: '每页显示:'
  },
  {
    th: 'ยุบทั้งหมด',
    en: 'Collapse All',
    zh: '全部折叠'
  },
  {
    th: 'คัดลอกแล้ว',
    en: 'Copied',
    zh: '已复制'
  },
  {
    th: 'ทั้งประเทศ',
    en: 'Nationwide',
    zh: '全国'
  },
  {
    th: '+ ข้อความ',
    en: '+ Text',
    zh: '+ 文本'
  },
  {
    th: 'ผู้ใช้งาน',
    en: 'User',
    zh: '用户'
  },
  {
    th: 'หมวดหมู่',
    en: 'Category',
    zh: '类别'
  },
  {
    th: 'วัน-เวลา',
    en: 'Timestamp',
    zh: '时间'
  },
  {
    th: 'คัดลอก',
    en: 'Copy',
    zh: '复制'
  },
  {
    th: 'นำเสนอ',
    en: 'Present',
    zh: '演示'
  },
  {
    th: 'รีเฟรช',
    en: 'Refresh',
    zh: '刷新'
  },
  {
    th: '+ กราฟ',
    en: '+ Chart',
    zh: '+ 图表'
  },
  {
    th: '+ ตาราง',
    en: '+ Table',
    zh: '+ 表格'
  },
  {
    th: 'แดชบอร์ดสัญญาณทางสังคมและแนวโน้มความพึงพอใจสำหรับผู้บริหาร',
    en: 'Executive Social Signal & Public Satisfaction Trend Dashboard',
    zh: '行政社会信号与公众满意度趋势仪表板'
  },
  {
    th: 'แนวโน้มคะแนนความพึงพอใจสำหรับผู้บริหารตามช่วงเวลา (Executive Satisfaction Trend)',
    en: 'Executive Satisfaction Score Trend Over Time',
    zh: '行政满意度评分时间趋势'
  },
  {
    th: 'แนวโน้มความรู้สึก (Positive / Neutral / Negative) แยกตามคุณธรรม 5 ประการ',
    en: 'Sentiment Distribution (Positive / Neutral / Negative) by 5 Moral Virtues',
    zh: '按五大道德维度划分的情感分布'
  },
  {
    th: 'วิเคราะห์ข้อความ / ข้อร้องเรียน / URL เว็บราชการด้วย NLP Agent',
    en: 'Analyze Text / Complaints / Official Gov URL with NLP Agent',
    zh: '使用 NLP 智能体分析文本/投诉/政府网址'
  },
  {
    th: 'คิวตรวจสอบและอนุมัติผลวิเคราะห์ AI (Human-in-the-Loop : HITL)',
    en: 'AI Analysis Human-in-the-Loop (HITL) Approval Queue',
    zh: 'AI 分析人工审核批准队列 (HITL)'
  },
  {
    th: 'กำหนดเพดาน Token รายเดือน, สมมติฐาน และ Per-User Rate Limit',
    en: 'Monthly Token Quota, Assumptions & Per-User Rate Limits',
    zh: '月度令牌配额、假设与用户速率限制'
  },
  {
    th: 'ตั้งค่าบทบาท สิทธิ์เครื่องมือ และขอบเขตข้อมูล',
    en: 'Agent Role, Tool Permissions & Data Scope Configuration',
    zh: '智能体角色、工具权限与数据范围配置'
  },
  {
    th: 'ทดสอบสั่งงาน Agentic AI แบบ Multi-Step (Planning → Tool Calling → Reasoning → HITL)',
    en: 'Multi-Step Agentic AI Playground (Planning → Tool Calling → Reasoning → HITL)',
    zh: '多步骤智能体演练场 (规划→调用工具→推理→人工审核)'
  },
  {
    th: 'สัญญาณสังคม (NLP)',
    en: 'Social Signals (NLP)',
    zh: '社会信号 (NLP)'
  },
  {
    th: '1. AI Provider & No-Training',
    en: '1. AI Provider & No-Training',
    zh: '1. AI 提供商与零训练策略'
  },
  {
    th: '2. จัดการตัวแทน AI (Agents)',
    en: '2. Agent Management',
    zh: '2. 智能体管理 (Agents)'
  },
  {
    th: '3. คิวอนุมัติ AI (HITL)',
    en: '3. HITL Approval Queue',
    zh: '3. 人工审批队列 (HITL)'
  },
  {
    th: '4. โควตา Token & งบประมาณ',
    en: '4. Token Quota & Budget',
    zh: '4. 令牌配额与预算'
  },
  {
    th: '5. ธีมระบบ, Key Pool & ฐานข้อมูล',
    en: '5. Theme, Key Pool & Database',
    zh: '5. 主题、密钥池与数据库'
  },
  {
    th: 'Prompts & Rubrics AI',
    en: 'Prompts & Rubrics AI',
    zh: '提示词与评分标准 AI'
  },
  {
    th: 'การดึงข้อมูลและรอบเวลา',
    en: 'Ingestion & Schedule',
    zh: '数据采集与调度'
  },
  {
    th: 'รอบเวลาการดึงข้อมูลและน้ำหนักแหล่งข้อมูล',
    en: 'Ingestion Schedule & Source Weights',
    zh: '采集频率与来源权重'
  },
  {
    th: 'โควตา Token และงบประมาณ — Social Eye',
    en: 'Token Quota & Budget — Social Eye',
    zh: '令牌配额与预算 — Social Eye'
  },
  {
    th: 'ดัชนีความพึงพอใจเฉลี่ย',
    en: 'Average Satisfaction Score',
    zh: '平均满意度评分'
  },
  {
    th: 'สัญญาณทั้งหมดในระบบ',
    en: 'Total Verified Signals',
    zh: '已验证信号总数'
  },
  {
    th: 'ความรู้สึกเชิงบวก (Positive)',
    en: 'Positive Sentiment',
    zh: '正面情感'
  },
  {
    th: 'ความรู้สึกเชิงลบ (Negative)',
    en: 'Negative Sentiment',
    zh: '负面情感'
  },
  {
    th: 'ประเด็นความรุนแรงสูง (4–5)',
    en: 'High Severity Alerts (4–5)',
    zh: '高严重度预警 (4-5)'
  },
  {
    th: 'ดูเหตุผล & แหล่งที่มา',
    en: 'View Reasoning & Sources',
    zh: '查看推理与来源'
  },
  {
    th: 'ซ่อนเหตุผล AI',
    en: 'Hide AI Reasoning',
    zh: '隐藏 AI 推理'
  },
  {
    th: 'วิเคราะห์ด้วย NLP Agent',
    en: 'Analyze with NLP Agent',
    zh: '使用 NLP 智能体分析'
  },
  {
    th: 'นำเข้าไฟล์ชุด (.CSV / .JSON / .TXT)',
    en: 'Bulk Import (.CSV / .JSON / .TXT)',
    zh: '批量导入 (.CSV / .JSON / .TXT)'
  },
  {
    th: 'อนุมัติเผยแพร่ทันที',
    en: 'Approve & Publish',
    zh: '批准并发布'
  },
  {
    th: 'บันทึกฉบับแก้ไขและอนุมัติ',
    en: 'Save Edits & Approve',
    zh: '保存修改并批准'
  },
  {
    th: 'ตีกลับ / ไม่อนุมัติ',
    en: 'Reject',
    zh: '退回/不批准'
  },
  {
    th: 'ทดสอบการเชื่อมต่อ Provider',
    en: 'Test Provider Connection',
    zh: '测试提供商连接'
  },
  {
    th: 'รันรอบ Autonomous ตามตารางทันที',
    en: 'Trigger Autonomous Cycle Now',
    zh: '立即运行自动计划周期'
  },
  {
    th: 'พิมพ์รายงานไตรมาส',
    en: 'Print Quarterly Report',
    zh: '打印季度报告'
  },
  {
    th: 'ร่างหนังสือชี้แจงล่วงหน้า 15 วัน',
    en: 'Draft 15-Day Advance Notice',
    zh: '起草15天提前通知函'
  },
  // Main Sectors & Headers
  {
    th: 'ระดับนโยบาย (Policy Maker Dashboard)',
    en: 'Policy Level (Policy Maker Dashboard)',
    zh: '政策层级 (政策制定者仪表板)'
  },
  {
    th: 'ระดับปฏิบัติการ (Implementor Dashboard)',
    en: 'Operational Level (Implementor Dashboard)',
    zh: '执行层级 (项目执行者仪表板)'
  },
  {
    th: 'ระดับประชาชน (Public Dashboard)',
    en: 'Public Level (Public Dashboard)',
    zh: '公众层级 (公众参与仪表板)'
  },
  {
    th: 'ระดับนโยบาย',
    en: 'Policy Level',
    zh: '政策层级'
  },
  {
    th: 'ระดับปฏิบัติการ',
    en: 'Operational Level',
    zh: '执行层级'
  },
  {
    th: 'ระดับประชาชน',
    en: 'Public Level',
    zh: '公众层级'
  },
  {
    th: 'ดัชนีและทุนชีวิต',
    en: 'Moral Index & Life Capital',
    zh: '道德指数与生命资本'
  },
  {
    th: 'กิจกรรมนำร่อง 4 ภูมิภาค',
    en: '4-Region Pilot Activities',
    zh: '四大区域试点活动'
  },
  {
    th: 'เลือกจังหวัดนำร่องเพื่อลงทะเบียน & ถอดบทเรียน',
    en: 'Select a pilot province for registration & AI lesson learned',
    zh: '选择试点府进行机构登记与AI经验总结'
  },

  // Main View Titles
  {
    th: 'Moral City Dashboard (จังหวัดคุณธรรม & การชี้เป้างบประมาณเชิงพื้นที่)',
    en: 'Moral City Dashboard (Moral Provinces & Spatial Budget Targeting)',
    zh: '道德城市仪表板 (道德促进府与空间预算精准配置)'
  },
  {
    th: 'สังเคราะห์ผลสำเร็จกระบวนการขับเคลื่อนจังหวัดส่งเสริมคุณธรรม ระยะ 3 ปี (พ.ศ. 2566–2568) จากรายงานฉบับสมบูรณ์ 9 จังหวัด',
    en: '3-Year Synthesis of Moral Province Achievements (2023–2025) from 9 Complete Provincial Reports',
    zh: '9个道德促进府三年期（2023–2025年）完整报告成果综合分析'
  },
  {
    th: 'ภาพรวม 9 จังหวัด',
    en: 'Overview (9 Provinces)',
    zh: '9府总体概览'
  },
  {
    th: 'เมนูจังหวัดคุณธรรม (9 จังหวัด):',
    en: 'Moral City Provinces (9 Provinces):',
    zh: '道德促进府菜单 (9个府):'
  },
  {
    th: 'ทั้งหมด (9 จังหวัด)',
    en: 'All (9 Provinces)',
    zh: '全部 (9个府)'
  },
  {
    th: '1. ธรรมาภิบาล & ต้านทุจริตท้องถิ่น',
    en: '1. Local Governance & Anti-Corruption',
    zh: '1. 地方善治与反腐败'
  },
  {
    th: '2. หนี้ครัวเรือน & ภูมิคุ้มกันเศรษฐกิจ',
    en: '2. Household Debt & Economic Resilience',
    zh: '2. 家庭债务与经济韧性'
  },
  {
    th: '3. วินัยพลเมือง ถนนปลอดภัย & สิทธิฯ',
    en: '3. Civic Discipline, Road Safety & Rights',
    zh: '3. 公民纪律、道路安全与人权'
  },
  {
    th: '4. สังคมสูงวัย & บริบาลชุมชนคุณธรรม',
    en: '4. Aging Society & Moral Community Care',
    zh: '4. 老龄化社会与道德社区照护'
  },
  {
    th: '5. ทุนชีวิตเยาวชน & ว่างงานเชิงโครงสร้าง',
    en: '5. Youth Life Capital & Structural Unemployment',
    zh: '5. 青年生命资本与结构性失业'
  },

  // Submenu Items & Views
  {
    th: 'ประเมินคะแนนโครงการด้านดัชนีคุณธรรม',
    en: 'Project Moral Index Evaluation',
    zh: '项目道德指数评估'
  },
  {
    th: 'ประเมินคะแนนโครงการด้านทุนชีวิต',
    en: 'Project Life Capital Evaluation',
    zh: '项目生命资本评估'
  },
  {
    th: 'การประชุมแลกเปลี่ยนเรียนรู้',
    en: 'Knowledge Exchange Meetings',
    zh: '知识交流与研讨会议'
  },
  {
    th: 'ติดตามโครงการคุณธรรมแบบ Real time',
    en: 'Real-Time Moral Project Tracker',
    zh: '道德项目实时追踪仪表板'
  },
  {
    th: 'วิทยากรคุณธรรม',
    en: 'Moral Lecturers',
    zh: '道德讲师网络'
  },
  {
    th: 'ดัชนีคุณธรรม',
    en: 'Moral Index',
    zh: '道德指数'
  },
  {
    th: 'ทุนชีวิต',
    en: 'Life Capital',
    zh: '生命资本'
  },

  // Pilot 4 Regions View
  {
    th: '1. ลงทะเบียนหน่วยงาน & นำข้อมูลมา Synergy ร่วมกับศูนย์คุณธรรม',
    en: '1. Agency Registration & Data Synergy with Moral Center',
    zh: '1. 机构登记与道德中心数据协同 (Data Synergy)'
  },
  {
    th: '2. ถอดบทเรียนกิจกรรมด้วย AI & Generate นโยบาย',
    en: '2. AI Activity Lesson Learned & Policy Generator',
    zh: '2. AI活动经验总结与政策生成'
  },
  {
    th: 'ถอดบทเรียนด้วย AI',
    en: 'Extract Lessons with AI',
    zh: '使用AI总结经验教训'
  },
  {
    th: 'Edit ข้อมูลการถอดบทเรียน',
    en: 'Edit Lesson Learned Data',
    zh: '编辑经验总结内容'
  },
  {
    th: 'Generate นโยบาย',
    en: 'Generate Policy',
    zh: '生成政策建议'
  },
  {
    th: 'บันทึกการลงทะเบียน & ข้อมูล Synergy ลงฐานข้อมูล',
    en: 'Save Agency Registration & Synergy Data to Database',
    zh: '保存机构登记与协同数据至数据库'
  },

  // Calendar & Real-Time Project States
  {
    th: 'เสร็จสิ้นการดำเนินงาน',
    en: 'Completed',
    zh: '已完成执行'
  },
  {
    th: 'กำลังดำเนินงาน',
    en: 'In Progress',
    zh: '正在执行中'
  },
  {
    th: 'เริ่มต้น',
    en: 'Initiated',
    zh: '启动阶段'
  },
  {
    th: 'ชื่อโครงการ',
    en: 'Project Name',
    zh: '项目名称'
  },
  {
    th: 'บันทึกการประชุม',
    en: 'Meeting Minutes',
    zh: '会议纪要'
  },

  // 5 Moral Virtues
  {
    th: 'พอเพียง',
    en: 'Sufficiency',
    zh: '知足适度'
  },
  {
    th: 'วินัย',
    en: 'Discipline',
    zh: '纪律守法'
  },
  {
    th: 'สุจริต',
    en: 'Integrity',
    zh: '诚实廉洁'
  },
  {
    th: 'จิตอาสา',
    en: 'Volunteerism',
    zh: '志愿精神'
  },
  {
    th: 'กตัญญู',
    en: 'Gratitude',
    zh: '感恩回馈'
  },

  // 6 Life Capital Powers
  {
    th: 'พลังตัวตน',
    en: 'Self Power',
    zh: '自我力量'
  },
  {
    th: 'พลังครอบครัว',
    en: 'Family Power',
    zh: '家庭力量'
  },
  {
    th: 'พลังสร้างปัญญา',
    en: 'Wisdom Power',
    zh: '智慧力量'
  },
  {
    th: 'พลังเพื่อนและกิจกรรม',
    en: 'Peer & Activity Power',
    zh: '同伴与活动力量'
  },
  {
    th: 'พลังชุมชน',
    en: 'Community Power',
    zh: '社区力量'
  },
  {
    th: 'พลังสร้างสรรค์',
    en: 'Creative Power',
    zh: '创造力量'
  },

  // Regions & Provinces
  {
    th: 'ภาคตะวันออกเฉียงเหนือ',
    en: 'Northeast Region',
    zh: '东北部地区'
  },
  {
    th: 'ภาคตะวันออก',
    en: 'Eastern Region',
    zh: '东部地区'
  },
  {
    th: 'ภาคเหนือ',
    en: 'Northern Region',
    zh: '北部地区'
  },
  {
    th: 'ภาคกลาง',
    en: 'Central Region',
    zh: '中部地区'
  },
  {
    th: 'ภาคใต้',
    en: 'Southern Region',
    zh: '南部地区'
  },
  {
    th: 'สุราษฎร์ธานี',
    en: 'Surat Thani',
    zh: '素叻他尼府'
  },
  {
    th: 'กำแพงเพชร',
    en: 'Kamphaeng Phet',
    zh: '甘烹碧府'
  },
  {
    th: 'กาฬสินธุ์',
    en: 'Kalasin',
    zh: '加拉信府'
  },
  {
    th: 'หนองคาย',
    en: 'Nong Khai',
    zh: '廊开府'
  },
  {
    th: 'ลำปาง',
    en: 'Lampang',
    zh: '南邦府'
  },
  {
    th: 'ระยอง',
    en: 'Rayong',
    zh: '罗勇府'
  },
  {
    th: 'พังงา',
    en: 'Phang Nga',
    zh: '攀牙府'
  },
  {
    th: 'แพร่',
    en: 'Phrae',
    zh: '帕府'
  },
  {
    th: 'น่าน',
    en: 'Nan',
    zh: '难府'
  },

  // Common Dashboard Labels
  {
    th: 'พื้นที่ขับเคลื่อนจังหวัดคุณธรรม',
    en: 'Moral Province Driving Areas',
    zh: '道德促进府推进区域'
  },
  {
    th: 'องค์กรประกาศเจตนารมณ์ / ติดตาม',
    en: 'Declared / Tracked Organizations',
    zh: '签署宣言 / 持续追踪机构'
  },
  {
    th: 'ระดับการแปลงมติสู่การปฏิบัติ',
    en: 'Action Implementation Maturity Level',
    zh: '决议转化为行动成熟度'
  },
  {
    th: 'ศูนย์คุณธรรม (องค์การมหาชน)',
    en: 'Center for Morality Promotion (Public Organization)',
    zh: '泰国道德促进中心（公共机构）'
  },
  {
    th: 'ศูนย์คุณธรรม',
    en: 'Moral Promotion Center',
    zh: '道德促进中心'
  },
  {
    th: 'จังหวัด',
    en: 'Province',
    zh: '府'
  },
  {
    th: 'ภูมิภาค',
    en: 'Region',
    zh: '区域'
  },
  {
    th: 'หน่วยงาน',
    en: 'Agency',
    zh: '机构'
  },
  {
    th: 'โครงการ',
    en: 'Project',
    zh: '项目'
  },
  {
    th: 'นโยบาย',
    en: 'Policy',
    zh: '政策'
  }
];

const originalTextNodeMap = new WeakMap<Text, string>();
const translatingRoots = new WeakSet<ParentNode>();

export function translateTextString(input: string, lang: MoralLanguageCode): string {
  if (lang === 'th' || !input) return input;
  let result = input;
  for (const entry of PHRASE_DICTIONARY) {
    if (result.includes(entry.th)) {
      const replacement = lang === 'en' ? entry.en : entry.zh;
      result = result.split(entry.th).join(replacement);
    }
  }
  return result;
}

export function applyDomLanguageTranslationToRoot(lang: MoralLanguageCode, root: ParentNode | null): void {
  if (typeof document === 'undefined' || !root || translatingRoots.has(root)) return;

  const targetDoc = (root as Node).ownerDocument || document;
  translatingRoots.add(root);
  try {
    const walker = targetDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let currentNode = walker.nextNode() as Text | null;

    while (currentNode) {
      const parentEl = currentNode.parentElement;
      if (
        parentEl &&
        parentEl.tagName !== 'SCRIPT' &&
        parentEl.tagName !== 'STYLE' &&
        !parentEl.closest('code, pre, [contenteditable="true"], [data-no-translate="true"]')
      ) {
        const currentVal = currentNode.nodeValue || '';
        if (currentVal.trim().length > 0) {
          if (!originalTextNodeMap.has(currentNode)) {
            originalTextNodeMap.set(currentNode, currentVal);
          }
          const baseThai = originalTextNodeMap.get(currentNode) ?? currentVal;
          const nextText = lang === 'th' ? baseThai : translateTextString(baseThai, lang);
          if (currentNode.nodeValue !== nextText) {
            currentNode.nodeValue = nextText;
          }
        }
      }
      currentNode = walker.nextNode() as Text | null;
    }
  } finally {
    translatingRoots.delete(root);
  }
}

export function applyDomLanguageTranslation(lang: MoralLanguageCode): void {
  if (typeof document === 'undefined') return;
  const root = document.querySelector('.moral-fullscreen-root');
  if (!root) return;
  applyDomLanguageTranslationToRoot(lang, root);
}

export function useMoralLanguage(): {
  language: MoralLanguageCode;
  setLanguage: (lang: MoralLanguageCode) => void;
  t: (thText: string, enText?: string, zhText?: string) => string;
} {
  const [language, setLanguageState] = useState<MoralLanguageCode>(() => getStoredMoralLanguage());

  useEffect(() => {
    const handleLangEvent = (e: Event) => {
      const custom = e as CustomEvent<MoralLanguageCode>;
      if (custom.detail) {
        setLanguageState(custom.detail);
      }
    };
    window.addEventListener(EVENT_NAME, handleLangEvent);
    return () => window.removeEventListener(EVENT_NAME, handleLangEvent);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      applyDomLanguageTranslation(language);
    }, 60);
    return () => clearTimeout(timer);
  }, [language]);

  const setLanguage = (lang: MoralLanguageCode) => {
    setLanguageState(lang);
    setStoredMoralLanguage(lang);
  };

  const t = (thText: string, enText?: string, zhText?: string): string => {
    if (language === 'th') return thText;
    if (language === 'en') return enText || translateTextString(thText, 'en');
    return zhText || translateTextString(thText, 'zh');
  };

  return { language, setLanguage, t };
}
