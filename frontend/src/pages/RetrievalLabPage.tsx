import React, { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, Check, ChevronDown, CircleHelp, Clock3, Database, FlaskConical, Gauge, Info, Layers3, RefreshCw, Search, SlidersHorizontal, Sparkles, Trophy, Wand2, Zap } from 'lucide-react'
import { api } from '../api'
import type { KB, StrategyComparison } from '../types'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { StatusPill } from '../components/UI'
import { useToast } from '../components/Toast'

type CompareResponse = { query: string; knowledge_base_ids: number[]; strategies: StrategyComparison[]; recommendation: { strategy: string; reason: string; context_recall: number; answer_accuracy: number } }
const defaultQuery = 'GTE-3000 的保修期以及哪些情况不在保修范围内？'
const matchedChunks = new Set([5, 6, 7])

export function RetrievalLabPage() {
  const { notify } = useToast()
  const [query, setQuery] = useState(defaultQuery)
  const [kbs, setKbs] = useState<KB[]>([])
  const [selectedKbs, setSelectedKbs] = useState<number[]>([])
  const [comparison, setComparison] = useState<CompareResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedStrategy, setSelectedStrategy] = useState('hybrid-rerank')
  const run = async (nextQuery = query, nextKbs = selectedKbs) => {
    if (!nextQuery.trim()) return
    setLoading(true)
    try {
      const params = new URLSearchParams({ query: nextQuery })
      if (nextKbs.length) params.set('kb_ids', nextKbs.join(','))
      const response = await api.get<CompareResponse>(`/retrieval/compare?${params.toString()}`)
      setComparison(response); setQuery(nextQuery)
    } catch (error) { notify(error instanceof Error ? error.message : '检索失败', 'error') }
    finally { setLoading(false) }
  }
  useEffect(() => {
    const bootstrap = async () => {
      let initialIds: number[] = []
      try {
        const rows = await api.get<KB[]>('/knowledge-bases')
        setKbs(rows)
        initialIds = rows.slice(0, 2).map((kb) => kb.id)
        setSelectedKbs(initialIds)
      } catch { /* fallback selected all */ }
      await run(defaultQuery, initialIds)
    }
    bootstrap()
  }, [])
  const toggleKb = (id: number) => setSelectedKbs((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  return (
    <div className="page retrieval-page">
      <PageHeader eyebrow={<><span className="live-dot" />RETRIEVAL EXPERIMENTATION</>} title="检索实验室" description="同一问题，多套策略并排比较。用真实召回结果和延迟数据选择最佳链路。" actions={<><button className="button secondary"><SlidersHorizontal size={15} />实验配置</button><button className="button primary" onClick={() => run()} disabled={loading}><FlaskConical size={16} />运行新实验</button></>} />
      <section className="retrieval-hero panel">
        <div className="retrieval-hero-head"><div><span className="panel-kicker">QUERY BENCH</span><h2>验证你的检索策略</h2><p>输入真实业务问题，观察不同链路召回的片段、排名与分数。</p></div><div className="retrieval-kb-picker"><span><Database size={14} />检索范围</span>{kbs.map((kb) => <button key={kb.id} className={selectedKbs.includes(kb.id) ? 'selected' : ''} onClick={() => toggleKb(kb.id)} style={{ '--kb-color': kb.color } as React.CSSProperties}><i />{kb.name}</button>)}</div></div>
        <div className="query-bench"><div className="query-input-wrap"><Search size={20} /><textarea value={query} onChange={(event) => setQuery(event.target.value)} rows={2} placeholder="输入要比较召回策略的业务问题…" /><button className="button primary" onClick={() => run()} disabled={loading}>{loading ? <span className="button-spinner" /> : <><Wand2 size={16} />运行对比</>}</button></div><div className="query-presets"><span>试试：</span>{['GTE-3000 的保修期', 'API 返回 429 如何重试', '员工年假可以顺延吗'].map((item) => <button key={item} onClick={() => { setQuery(item); run(item) }}>{item}</button>)}</div></div>
        <div className="retrieval-metrics"><div><span className="metric-tile-icon blue"><Layers3 size={16} /></span><div><strong>4</strong><small>召回策略</small></div></div><div><span className="metric-tile-icon teal"><Database size={16} /></span><div><strong>{comparison?.knowledge_base_ids.length || 0}</strong><small>知识库范围</small></div></div><div><span className="metric-tile-icon violet"><Gauge size={16} /></span><div><strong>85.6%</strong><small>最佳 Recall</small></div></div><div><span className="metric-tile-icon orange"><Clock3 size={16} /></span><div><strong>286ms</strong><small>最佳重排延迟</small></div></div><div className="experiment-id"><span>实验号</span><strong>EXP-20261029-047</strong><small>刚刚运行 · 50 个候选片段</small></div></div>
      </section>
      {comparison && <div className="recommendation-banner"><div className="recommendation-icon"><Trophy size={20} /></div><div><span className="panel-kicker">RECOMMENDED STRATEGY</span><strong>推荐使用 Hybrid + Rerank</strong><p>{comparison.recommendation.reason}</p></div><div className="recommendation-metrics"><div><span>Context Recall</span><strong>85.6%</strong></div><div><span>Answer Accuracy</span><strong>91.2%</strong></div><div><span>P95 Latency</span><strong>286ms</strong></div></div><button className="button secondary" onClick={() => notify('已应用为默认检索策略')}><Check size={15} />应用策略</button></div>}
      <div className="comparison-toolbar"><div><span className="panel-kicker">STRATEGY COMPARISON</span><h2>召回结果并排对比</h2></div><div className="comparison-actions"><span className="gold-legend"><i />标准答案片段</span><button className="icon-button bordered" onClick={() => run()}><RefreshCw size={16} className={loading ? 'spin' : ''} /></button><button className="button secondary small"><Info size={14} />指标说明</button></div></div>
      <div className={`strategy-grid ${loading ? 'is-loading' : ''}`}>
        {comparison?.strategies.map((strategy, index) => {
          const isRecommended = strategy.strategy === comparison.recommendation.strategy
          return <article className={`strategy-column ${isRecommended ? 'recommended' : ''}`} key={strategy.strategy} onClick={() => setSelectedStrategy(strategy.strategy)}>
            <div className="strategy-column-head"><div className="strategy-title-row"><span className={`strategy-number strategy-${index}`}>{String(index + 1).padStart(2, '0')}</span><div><h3>{strategy.label}</h3><p>{strategy.description}</p></div></div><div className="strategy-tags">{isRecommended && <span className="recommended-tag"><Sparkles size={11} />推荐</span>}<span className="latency-tag"><Clock3 size={11} />{strategy.latency_ms}ms</span></div></div>
            <div className="strategy-metric-row"><div><span>Top1 相关度</span><strong>{strategy.results[0] ? `${Math.round(strategy.results[0].score * 100)}%` : '—'}</strong></div><div><span>命中片段</span><strong>{strategy.results.filter((item) => matchedChunks.has(item.chunk_id)).length} / 3</strong></div><div><span>结果数</span><strong>{strategy.results.length}</strong></div></div>
            <div className="strategy-results">{strategy.results.map((result) => <div className={`retrieval-result ${matchedChunks.has(result.chunk_id) ? 'gold' : ''}`} key={`${strategy.strategy}-${result.chunk_id}`}><div className="retrieval-result-head"><span className={matchedChunks.has(result.chunk_id) ? 'match' : ''}>#{result.rank}</span><div><strong>{result.document}</strong><small>P.{result.page} · {result.heading}</small></div><span className="result-score">{Math.round(result.score * 100)}</span></div><p>{result.snippet}</p><div className="result-score-track"><i style={{ width: `${result.score * 100}%` }} /></div><div className="result-signals"><span>语义 {Math.round(result.vector_raw * 100)}</span><span>词项 {Math.round(result.keyword_raw * 100)}</span><span>{result.knowledge_base}</span></div></div>)}</div>
            <button className="strategy-footer-button">查看完整排名 <ArrowRight size={14} /></button>
          </article>
        })}
      </div>
      <section className="retrieval-insight panel"><div className="insight-icon"><BarChart3 size={22} /></div><div><span className="panel-kicker">DIAGNOSTIC INSIGHT</span><h3>为什么 Hybrid + Rerank 在这个问题上更优？</h3><p>纯向量策略把“型号 + 条款”当作相似语义，但售后文档的表述差异较大；BM25 能锁定「GTE-3000」「保修」等关键词，RRF 融合后再由重排模型判断条款是否真正回答“期限 + 除外责任”，因此把正确片段从第 4 位提升至第 1 位。</p></div><button className="panel-link">查看完整诊断 <ArrowRight size={14} /></button></section>
    </div>
  )
}

