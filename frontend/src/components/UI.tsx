import React from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Icon } from './Icon'

export function Avatar({ name, color, size = 32, className = '' }: { name: string; color?: string; size?: number; className?: string }) {
  const initial = name.trim().slice(-1) || 'N'
  return <span className={`avatar ${className}`} style={{ width: size, height: size, background: color || '#3767f5', fontSize: Math.max(10, size * 0.36) }} title={name}>{initial}</span>
}

export function AvatarGroup({ members, limit = 4 }: { members: { display_name: string; avatar_color: string }[]; limit?: number }) {
  return (
    <div className="avatar-group">
      {members.slice(0, limit).map((member) => <Avatar key={member.display_name} name={member.display_name} color={member.avatar_color} size={26} />)}
      {members.length > limit && <span className="avatar avatar-more">+{members.length - limit}</span>}
    </div>
  )
}

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const map: Record<string, [string, string]> = {
    healthy: ['正常', 'success'], ready: ['已就绪', 'success'], online: ['运行中', 'success'], processing: ['解析中', 'processing'],
    syncing: ['同步中', 'processing'], provisioning: ['初始化', 'processing'], needs_review: ['需复核', 'warning'],
    review: ['待复核', 'warning'], warning: ['需关注', 'warning'], failed: ['失败', 'danger'],
  }
  const [defaultLabel, tone] = map[status] || [status, 'neutral']
  return <span className={`status-pill status-${tone}`}><span className="status-dot" />{label || defaultLabel}</span>
}

export function MetricCard({ label, value, suffix, delta, hint, icon, tone = 'blue' }: { label: string; value: string | number; suffix?: string; delta?: string; hint?: string; icon: string; tone?: 'blue' | 'teal' | 'orange' | 'violet' }) {
  return (
    <div className={`metric-card metric-${tone}`}>
      <div className="metric-top">
        <span className="metric-icon"><Icon name={icon} size={18} /></span>
        {delta && <span className={`metric-delta ${delta.startsWith('-') ? 'negative' : ''}`}><ArrowUpRight size={13} />{delta}</span>}
      </div>
      <div className="metric-value">{value}<span>{suffix}</span></div>
      <div className="metric-label">{label}</div>
      {hint && <div className="metric-hint">{hint}</div>}
    </div>
  )
}
