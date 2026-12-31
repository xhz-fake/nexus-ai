import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronRight, MessageSquareText, MoreHorizontal, Plus, RefreshCw } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, formatBytes, formatNumber, relativeTime } from '../api'
import type { Overview } from '../types'
import { PageHeader } from '../components/PageHeader'
import { MetricCard, StatusPill } from '../components/UI'
import { KnowledgeCard } from '../components/KnowledgeCard'
import { Icon } from '../components/Icon'

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; dataKey: string; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tooltip"><span>{label}</span><strong>{payload[0]?.value?.toLocaleString()} 次提问</strong><small>{payload[1]?.value?.toLocaleString()} 次引用</small></div>
}

export function OverviewPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<Overview | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const load = async () => { setRefreshing(true); try { setData(await api.get<Overview>('/overview')) } finally { setRefreshing(false) } }
  useEffect(() => { load() }, [])
  if (!data) return <OverviewSkeleton />
  const today = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
  return (
    <div className="page overview-page">
      <PageHeader eyebrow={<><span className="live-dot" />{today} · 知识引擎运行正常</>} title={<>早上好，{data.greeting_name}<span className="title-wave">。</span></>} description="这里是企业知识引擎的实时脉搏。今天已有 2,486 次可信问答发生。" actions={<><button className="button secondary" onClick={load} disabled={refreshing}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />刷新数据</button><button className="button primary" onClick={() => navigate('/chat')}><MessageSquareText size={16} />开始提问</button></>} />
      <section className="metrics-grid">
        <MetricCard label="知识片段" value={formatNumber(data.stats.chunks)} suffix="个" delta={`${data.stats.quality_delta}%`} hint={`${data.stats.documents} 份文档 · 已建立索引`} icon="layers" tone="blue" />
        <MetricCard label="今日问答" value={formatNumber(data.stats.queries_today)} suffix="次" delta={`${data.stats.queries_delta}%`} hint="较昨日同时段" icon="message" tone="teal" />
        <MetricCard label="回答准确率" value={data.stats.answer_accuracy} suffix="%" delta="+2.4%" hint="基于 270 条人工评测" icon="gauge" tone="violet" />
        <MetricCard label="引用可溯源率" value={data.stats.citation_rate} suffix="%" delta="+1.2%" hint="所有引用均可定位原文" icon="shield" tone="orange" />
      </section>
      <section className="dashboard-grid top-grid">
        <div className="panel chart-panel">
          <div className="panel-heading"><div><span className="panel-kicker">TRAFFIC</span><h2>知识问答趋势</h2><p>近 14 天的提问与引用来源生成量</p></div><div className="chart-legend"><span><i className="legend-blue" />提问量</span><span><i className="legend-teal" />引用生成</span><button className="period-select">近 14 天 <ChevronRight size={13} /></button></div></div>
          <div className="chart-stat-row"><div><strong>+18.4%</strong><span>较上周期</span></div><div><strong>32,149</strong><span>总提问量</span></div><div><strong>96.8%</strong><span>引用覆盖率</span></div></div>
          <div className="main-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.trend} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}><defs><linearGradient id="queriesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4B7BFF" stopOpacity={0.26} /><stop offset="100%" stopColor="#4B7BFF" stopOpacity={0} /></linearGradient><linearGradient id="citationsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#21B8A6" stopOpacity={0.18} /><stop offset="100%" stopColor="#21B8A6" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#E9EDF5" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 11, fill: '#8A94A6' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: '#8A94A6' }} axisLine={false} tickLine={false} tickFormatter={(value) => `${(value / 1000).toFixed(1)}k`} /><Tooltip content={<ChartTooltip />} cursor={{ stroke: '#B9C7E8', strokeDasharray: '3 3' }} /><Area type="monotone" dataKey="queries" stroke="#4B7BFF" strokeWidth={2.5} fill="url(#queriesFill)" dot={false} activeDot={{ r: 4, fill: '#4B7BFF', strokeWidth: 3, stroke: '#fff' }} /><Area type="monotone" dataKey="citations" stroke="#21B8A6" strokeWidth={2} fill="url(#citationsFill)" dot={false} activeDot={{ r: 4, fill: '#21B8A6', strokeWidth: 3, stroke: '#fff' }} /></AreaChart></ResponsiveContainer></div>
        </div>
        <div className="panel quality-panel">
          <div className="panel-heading compact"><div><span className="panel-kicker">RETRIEVAL HEALTH</span><h2>检索健康度</h2></div><button className="icon-button"><MoreHorizontal size={18} /></button></div>
          <div className="quality-hero"><div className="quality-ring" style={{ '--score': `${data.stats.quality * 3.6}deg` } as React.CSSProperties}><div><strong>{data.stats.quality}</strong><span>综合评分</span></div></div><div className="quality-summary"><span className="quality-grade">A+</span><strong>优于 91% 的企业知识库</strong><p>较上月提升 3.8 分</p></div></div>
          <div className="quality-list"><div><span><i className="quality-dot blue" />召回质量</span><strong>92.4</strong><div className="mini-progress"><i style={{ width: '92%' }} /></div></div><div><span><i className="quality-dot teal" />引用忠实度</span><strong>94.5</strong><div className="mini-progress"><i style={{ width: '94%' }} /></div></div><div><span><i className="quality-dot violet" />索引新鲜度</span><strong>88.7</strong><div className="mini-progress"><i style={{ width: '89%' }} /></div></div></div>
          <button className="panel-link" onClick={() => navigate('/evaluations')}>打开质量报告 <ArrowRight size={14} /></button>
        </div>
      </section>
      <section className="dashboard-grid bottom-grid">
        <div className="panel docs-panel">
          <div className="panel-heading"><div><span className="panel-kicker">RECENT ACTIVITY</span><h2>最近处理的文档</h2><p>解析、索引与质量检查实时状态</p></div><button className="button subtle" onClick={() => navigate('/knowledge')}>查看全部 <ArrowRight size={14} /></button></div>
          <div className="docs-table"><div className="docs-table-head"><span>文档</span><span>所属知识库</span><span>状态</span><span>片段</span><span>更新时间</span></div>{data.recent_documents.map((doc) => <div className="docs-table-row" key={doc.id}><div className="doc-cell"><span className={`file-type type-${doc.file_type}`}>{doc.file_type.toUpperCase()}</span><div><strong>{doc.name}</strong><small>{formatBytes(doc.size_bytes)} · {doc.page_count} 页</small></div></div><span className="doc-kb"><i style={{ background: doc.kb_color }} />{doc.knowledge_base}</span><StatusPill status={doc.status} /><span className="mono">{doc.chunk_count ? doc.chunk_count : '—'}</span><span className="muted">{relativeTime(doc.updated_at)}</span></div>)}</div>
        </div>
        <div className="panel activity-panel">
          <div className="panel-heading compact"><div><span className="panel-kicker">LIVE FEED</span><h2>团队动态</h2></div><span className="live-pill"><i />实时</span></div>
          <div className="activity-list">{data.activities.map((activity) => <div className="activity-item" key={activity.id}><div className={`activity-icon activity-${activity.kind}`}><Icon name={activity.kind === 'index' ? 'database' : activity.kind === 'eval' ? 'gauge' : activity.kind === 'member' ? 'users' : activity.kind === 'health' ? 'shield' : 'sparkles'} size={15} /></div><div><p><strong>{activity.actor}</strong> {activity.action}</p><span>{activity.target}</span><small>{relativeTime(activity.created_at)}</small></div></div>)}</div>
        </div>
      </section>
      <section className="knowledge-strip">
        <div className="section-heading"><div><span className="panel-kicker">KNOWLEDGE BASES</span><h2>知识空间</h2><p>为不同业务域构建独立、可信、可度量的知识源</p></div><button className="button secondary" onClick={() => navigate('/knowledge')}><Plus size={15} />新建知识库</button></div>
        <div className="kb-grid compact-grid">{data.knowledge_bases.slice(0, 3).map((kb) => <KnowledgeCard kb={kb} key={kb.id} onClick={() => navigate(`/knowledge/${kb.id}`)} />)}</div>
      </section>
      <section className="app-strip panel">
        <div className="app-strip-copy"><span className="panel-kicker">AI APPLICATIONS</span><h2>已上线的问答应用</h2><p>将知识与模型编排成面向业务的可信助手。</p><button className="panel-link" onClick={() => navigate('/chat')}>进入应用中心 <ArrowRight size={14} /></button></div>
        <div className="app-strip-list">{data.apps.map((app) => <button key={app.id} className="mini-app" onClick={() => navigate('/chat')}><span className="mini-app-icon" style={{ background: `${app.accent}18`, color: app.accent }}><Icon name={app.icon} size={20} /></span><span><strong>{app.name}</strong><small>{formatNumber(app.question_count)} 次提问 · {app.accuracy}% 准确率</small></span><ArrowUpRight size={15} /></button>)}</div>
      </section>
    </div>
  )
}

function OverviewSkeleton() {
  return <div className="page"><div className="skeleton title-skeleton" /><div className="metrics-grid">{Array.from({ length: 4 }).map((_, index) => <div className="skeleton metric-skeleton" key={index} />)}</div><div className="dashboard-grid top-grid"><div className="skeleton panel-skeleton" /><div className="skeleton panel-skeleton" /></div></div>
}
