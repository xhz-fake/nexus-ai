import React from 'react'
import { ArrowUpRight, Files, Layers3, ShieldCheck } from 'lucide-react'
import type { KB } from '../types'
import { Icon } from './Icon'
import { AvatarGroup, StatusPill } from './UI'
import { formatNumber } from '../api'

export function KnowledgeCard({ kb, onClick }: { kb: KB; onClick?: () => void }) {
  return (
    <article className="kb-card" onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={(event) => onClick && event.key === 'Enter' && onClick()}>
      <div className="kb-card-visual" style={{ '--kb-color': kb.color, '--kb-tint': `${kb.color}22` } as React.CSSProperties}>
        <div className="kb-card-grid" /><div className="kb-card-icon"><Icon name={kb.icon} size={25} /></div><span className="kb-category">{kb.category}</span><StatusPill status={kb.status} /><div className="kb-cover-orbs"><i /><i /><i /></div>
      </div>
      <div className="kb-card-body">
        <div className="kb-card-title"><h3>{kb.name}</h3><span className="kb-open"><ArrowUpRight size={16} /></span></div>
        <p>{kb.description}</p>
        <div className="kb-card-meta"><span><Files size={14} />{kb.document_count} 文档</span><span><Layers3 size={14} />{formatNumber(kb.chunk_count)} 片段</span><span><ShieldCheck size={14} />{kb.visibility === 'restricted' ? '受限访问' : '组织可见'}</span></div>
        <div className="kb-quality"><div><span>知识质量</span><strong>{kb.quality_score || '—'}<small>{kb.quality_score ? ' / 100' : ''}</small></strong></div><div className="progress-track"><i style={{ width: `${kb.quality_score}%`, background: kb.color }} /></div></div>
        <div className="kb-card-footer"><AvatarGroup members={kb.members} /><span className="kb-updated">2 小时前更新</span></div>
      </div>
    </article>
  )
}
