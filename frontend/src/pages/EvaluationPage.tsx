import React, { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, Check, ChevronDown, ChevronRight, CircleCheck, Clock3, FileQuestion, FlaskConical, Gauge, Loader2, Play, Plus, RefreshCw, ShieldCheck, Sparkles, Target, TrendingUp } from 'lucide-react'
import { CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, relativeTime } from '../api'
import type { EvaluationRun } from '../types'
import { PageHeader } from '../components/PageHeader'
import { StatusPill } from '../components/UI'
import { useToast } from '../components/Toast'

type EvalData = {
  suites: { id: number; name: string; kb_id: number; case_count: number; coverage: number; status: string; updated_at: string; knowledge_base: string }[]
  runs: EvaluationRun[]
  baseline_comparison: EvaluationRun[]
  summary: { context_recall: number; answer_accuracy: number; faithfulness: number; avg_latency_ms: number; context_recall_delta: number; answer_accuracy_delta: number; faithfulness_delta: number; latency_delta: number; case_count: number; last_run: string }
  dimensions: { name: string; baseline: number; current: number; full: number }[]
  case_samples: { id: string; question: string; type: string; difficulty: string; recall: number; accuracy: number; status: string }[]
}

function EvalTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; color: string; name: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tooltip"><span>{label}</span>{payload.map((item) => <strong key={item.name} style={{ color: item.color }}>{item.name}: {Math.round(item.value * 100)}%</strong>)}</div>
}

export function EvaluationPage() {
  const { notify } = useToast()
  const [data, setData] = useState<EvalData | null>(null)
  const [running, setRunning] = useState(false)
  const [strategy, setStrategy] = useState('hybrid-rerank')
  const load = async () => { setData(await api.get<EvalData>('/evaluations')) }
  useEffect(() => { load() }, [])
  const runEval = async () => {
    setRunning(true)
    try { await api.post('/evaluations/run', { suite_id: 1, strategy }); notify('评测任务已完成，新的结果已写入报告'); await load() }
    catch (error) { notify(error instanceof Error ? error.message : '评测运行失败', 'error') }
    finally { setRunning(false) }
  }
  if (!data) return <div className="page"><div className="skeleton title-skeleton" /><div className="metrics-grid">{Array.from({ length: 4 }).map((_, index) => <div className="skeleton metric-skeleton" key={index} />)}</div><div className="skeleton panel-skeleton tall" /></div>
  const chartData = data.baseline_comparison.map((run) => ({ name: run.name.split('·')[0].trim(), recall: run.metrics.context_recall, accuracy: run.metrics.answer_accuracy }))
  return (
    <div className="page evaluation-page">
      <PageHeader eyebrow={<><span className="live-dot" />EVALUATION & QUALITY</>} title="评测与质量中心" description="用自动构建的问答测试集量化检索命中率与回答准确率，把“感觉更好”变成可复现的数字。" actions={<><div className="strategy-select"><FlaskConical size={15} /><select value={strategy} onChange={(event) => setStrategy(event.target.value)}><option value="hybrid-rerank">Hybrid + Rerank</option><option value="hybrid">Hybrid · RRF</option><option value="vector">向量召回</option><option value="agentic">Agentic RAG</option></select><ChevronDown size={12} /></div><button className="button primary" onClick={runEval} disabled={running}>{running ? <><Loader2 size={16} className="spin" />评测运行中…</> : <><Play size={15} />运行评测</>}</button></>} />
      <section className="metrics-grid eval-metrics">
        <div className="metric-card eval-metric"><div className="metric-top"><span className="metric-icon"><Target size={18} /></span><span className="metric-delta"><TrendingUp size={13} />{data.summary.context_recall_delta}%</span></div><div className="metric-value">{data.summary.context_recall}<span>%</span></div><div className="metric-label">Context Recall</div><div className="metric-hint">正确证据被召回的覆盖率</div><div className="metric-spark"><i /><i /><i /><i /><i /><i /><i /></div></div>
        <div className="metric-card eval-metric"><div className="metric-top"><span className="metric-icon"><CircleCheck size={18} /></span><span className="metric-delta"><TrendingUp size={13} />{data.summary.answer_accuracy_delta}%</span></div><div className="metric-value">{data.summary.answer_accuracy}<span>%</span></div><div className="metric-label">Answer Accuracy</div><div className="metric-hint">人工标注答案的语义匹配度</div><div className="metric-spark teal"><i /><i /><i /><i /><i /><i /><i /></div></div>
        <div className="metric-card eval-metric"><div className="metric-top"><span className="metric-icon"><ShieldCheck size={18} /></span><span className="metric-delta"><TrendingUp size={13} />{data.summary.faithfulness_delta}%</span></div><div className="metric-value">{data.summary.faithfulness}<span>%</span></div><div className="metric-label">Faithfulness</div><div className="metric-hint">答案中可被引用支撑的比例</div><div className="metric-spark violet"><i /><i /><i /><i /><i /><i /><i /></div></div>
        <div className="metric-card eval-metric"><div className="metric-top"><span className="metric-icon"><Clock3 size={18} /></span><span className="metric-delta negative"><TrendingUp size={13} />{data.summary.latency_delta}%</span></div><div className="metric-value">{(data.summary.avg_latency_ms / 1000).toFixed(1)}<span>s</span></div><div className="metric-label">P95 延迟</div><div className="metric-hint">检索、重排与生成总耗时</div><div className="metric-spark orange"><i /><i /><i /><i /><i /><i /><i /></div></div>
      </section>
      <section className="eval-main-grid">
        <div className="panel radar-panel"><div className="panel-heading"><div><span className="panel-kicker">QUALITY PROFILE</span><h2>检索质量画像</h2><p>当前策略对比基线版本的六维表现</p></div><div className="eval-tag"><span className="baseline-dot" />Baseline <span className="current-dot" />Current</div></div><div className="radar-wrap"><ResponsiveContainer width="100%" height="100%"><RadarChart data={data.dimensions} outerRadius="72%"><PolarGrid stroke="#E6EAF2" /><PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7588' }} /><Radar name="Baseline" dataKey="baseline" stroke="#A7B0C2" fill="#A7B0C2" fillOpacity={0.08} strokeDasharray="3 3" /><Radar name="Current" dataKey="current" stroke="#3767f5" fill="#3767f5" fillOpacity={0.18} strokeWidth={2} /></RadarChart></ResponsiveContainer></div><div className="radar-footer"><span><i className="legend-blue" />当前 Hybrid + Rerank</span><span><i className="legend-gray" />Baseline 向量召回</span><strong>综合提升 <b>+21.4%</b></strong></div></div>
        <div className="panel evolution-panel"><div className="panel-heading"><div><span className="panel-kicker">STRATEGY EVOLUTION</span><h2>策略演进轨迹</h2><p>评测分数随策略迭代的变化</p></div><button className="period-select">近 5 次 <ChevronDown size={12} /></button></div><div className="evolution-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 16, right: 12, left: -20, bottom: 6 }}><CartesianGrid stroke="#E9EDF5" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8A94A6' }} axisLine={false} tickLine={false} /><YAxis domain={[0.5, 1]} tick={{ fontSize: 10, fill: '#8A94A6' }} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value * 100)}%`} /><Tooltip content={<EvalTooltip />} /><Line type="monotone" dataKey="recall" name="Context Recall" stroke="#3767f5" strokeWidth={2.5} dot={{ r: 3, fill: '#3767f5', strokeWidth: 2, stroke: '#fff' }} /><Line type="monotone" dataKey="accuracy" name="Answer Accuracy" stroke="#0ea5a4" strokeWidth={2.5} dot={{ r: 3, fill: '#0ea5a4', strokeWidth: 2, stroke: '#fff' }} /></LineChart></ResponsiveContainer></div><div className="evolution-stats"><div><span>最佳策略</span><strong>Agentic RAG</strong></div><div><span>最高 Recall</span><strong>88.4%</strong></div><div><span>相对基线提升</span><strong className="positive">+26.0%</strong></div></div></div>
      </section>
      <section className="eval-bottom-grid">
        <div className="panel suites-panel"><div className="panel-heading"><div><span className="panel-kicker">EVALUATION SUITES</span><h2>评测集</h2><p>从真实用户问题与点踩反馈中自动构建</p></div><button className="icon-button primary-soft"><Plus size={17} /></button></div><div className="suite-list">{data.suites.map((suite, index) => <div className="suite-item" key={suite.id}><div className={`suite-icon suite-${index}`}><FileQuestion size={18} /></div><div><strong>{suite.name}</strong><span>{suite.knowledge_base} · {suite.case_count} 个用例</span><div className="suite-progress"><i style={{ width: `${suite.coverage}%` }} /></div></div><div className="suite-meta"><span>{suite.coverage}% 覆盖</span><small>{relativeTime(suite.updated_at)}</small></div><ChevronRight size={15} /></div>)}</div><button className="panel-link">管理全部评测集 <ArrowRight size={14} /></button></div>
        <div className="panel runs-panel"><div className="panel-heading"><div><span className="panel-kicker">RECENT RUNS</span><h2>最近评测</h2></div><button className="button subtle small">查看全部 <ArrowRight size={13} /></button></div><div className="runs-table"><div className="runs-head"><span>实验名称</span><span>Recall</span><span>Accuracy</span><span>延迟</span><span>状态</span></div>{data.runs.slice(0, 5).map((run) => <div className="run-row" key={run.id}><div><strong>{run.name}</strong><small>{run.suite_name} · {relativeTime(run.created_at)}</small></div><span className="metric-mini">{Math.round(run.metrics.context_recall * 100)}%</span><span className="metric-mini">{Math.round(run.metrics.answer_accuracy * 100)}%</span><span className="muted">{run.metrics.latency_ms}ms</span><StatusPill status={run.status === 'completed' ? 'healthy' : run.status} label={run.status === 'completed' ? '已完成' : undefined} /></div>)}</div></div>
      </section>
      <section className="panel case-table-panel"><div className="panel-heading"><div><span className="panel-kicker">CASE INSPECTION</span><h2>用例明细</h2><p>抽查高难度与待复核用例，快速定位检索失败原因。</p></div><button className="button secondary small"><Sparkles size={14} />自动生成用例</button></div><div className="case-table"><div className="case-head"><span>用例</span><span>类型</span><span>难度</span><span>Recall</span><span>Accuracy</span><span>结论</span></div>{data.case_samples.map((item) => <div className="case-row" key={item.id}><div><strong>{item.question}</strong><small>{item.id}</small></div><span>{item.type}</span><span><i className={`difficulty difficulty-${item.difficulty}`} />{item.difficulty}</span><span className="metric-mini">{Math.round(item.recall * 100)}%</span><span className="metric-mini">{Math.round(item.accuracy * 100)}%</span><StatusPill status={item.status === 'pass' ? 'healthy' : 'review'} label={item.status === 'pass' ? '通过' : '待复核'} /></div>)}</div></section>
    </div>
  )
}
