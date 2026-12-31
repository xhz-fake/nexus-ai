import React, { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, Command, Menu, Search, Settings, Sparkles } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { Icon } from './Icon'
import { Avatar } from './UI'
import type { User } from '../types'

type NavItem = { to: string; label: string; icon: string; badge?: string; hint?: string }
const navigation: { label: string; items: NavItem[] }[] = [
  { label: '工作台', items: [{ to: '/overview', label: '总览', icon: 'dashboard', hint: '掌握知识引擎整体运行状态' }, { to: '/chat', label: '智能问答', icon: 'message', hint: '带引用溯源的流式问答' }, { to: '/editor', label: '协同编辑', icon: 'file-pen', hint: '多人实时编辑与 AI 写作助手' }] },
  { label: '知识工程', items: [{ to: '/knowledge', label: '知识库', icon: 'library', hint: '文档、切分、索引与权限' }, { to: '/retrieval', label: '检索实验室', icon: 'bar-chart', hint: '并排比较召回策略' }, { to: '/evaluations', label: '评测中心', icon: 'gauge', badge: '3', hint: '量化 Context Recall 与准确率' }] },
  { label: '智能中枢', items: [{ to: '/agents', label: 'Agent 运行', icon: 'workflow', hint: '查看每一步推理与工具调用' }, { to: '/models', label: '模型配置', icon: 'sparkles', hint: '对话、向量与重排模型' }] },
  { label: '管理', items: [{ to: '/members', label: '成员与权限', icon: 'users', hint: '隔离知识库访问范围' }] },
]
const flatNav = navigation.flatMap((group) => group.items)
const pageMeta: Record<string, string> = { '/overview': '总览', '/chat': '智能问答',
  '/editor': '协同编辑', '/knowledge': '知识库', '/retrieval': '检索实验室', '/evaluations': '评测中心', '/agents': 'Agent 运行', '/models': '模型配置', '/members': '成员与权限' }

export function AppShell({ user, onLogout }: { user: User; onLogout: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState('')
  const pageName = location.pathname.startsWith('/knowledge/') ? '知识库详情' : location.pathname.startsWith('/editor/') ? '协同编辑' : pageMeta[location.pathname] || '工作台'
  const filteredCommands = useMemo(() => {
    const term = commandQuery.trim().toLowerCase()
    if (!term) return flatNav
    return flatNav.filter((item) => item.label.toLowerCase().includes(term) || item.hint?.toLowerCase().includes(term))
  }, [commandQuery])

  useEffect(() => { setMobileOpen(false) }, [location.pathname])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setCommandOpen((open) => !open) }
      if (event.key === 'Escape') { setCommandOpen(false); setNotificationsOpen(false) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && <div className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <BrandMark size={36} />
          <div className="brand-copy"><strong>NEXUS <span>AI</span></strong><small>ENTERPRISE KNOWLEDGE OS</small></div>
          <button className="sidebar-collapse" onClick={() => setCollapsed((value) => !value)} aria-label="收起侧栏">{collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}</button>
        </div>
        <button className="workspace-switcher">
          <span className="workspace-logo">知</span><span className="workspace-copy"><small>当前空间</small><strong>知枢科技 · 企业</strong></span><ChevronDown size={14} />
        </button>
        <nav className="sidebar-nav">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title={collapsed ? item.label : undefined}>
                  <span className="nav-icon"><Icon name={item.icon} size={18} /></span><span className="nav-label">{item.label}</span>{item.badge && <span className="nav-badge">{item.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="system-status-card">
            <div className="system-status-head"><span className="pulse-dot" />系统运行正常</div>
            <div className="system-status-row"><span>API 可用性</span><strong>99.98%</strong></div>
            <div className="system-bars" aria-hidden="true">{Array.from({ length: 18 }).map((_, index) => <i key={index} style={{ height: `${8 + (index * 7) % 19}px` }} />)}</div>
            <button onClick={() => navigate('/models')}>查看系统状态 <ChevronRight size={12} /></button>
          </div>
          <div className="sidebar-user">
            <Avatar name={user.display_name} color={user.avatar_color} size={34} />
            <div className="sidebar-user-copy"><strong>{user.display_name}</strong><small>{user.role === 'ADMIN' ? '超级管理员' : '知识库成员'}</small></div>
            <button className="icon-button ghost" aria-label="设置" onClick={onLogout} title="退出登录"><Settings size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="打开菜单"><Menu size={20} /></button>
            <div className="topbar-breadcrumb"><span>知枢科技</span><ChevronRight size={13} /><strong>{pageName}</strong></div>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger" onClick={() => setCommandOpen(true)}><Search size={16} /><span>搜索知识、页面或操作</span><kbd><Command size={11} />K</kbd></button>
            <div className="notification-wrap">
              <button className="icon-button" onClick={() => setNotificationsOpen((open) => !open)} aria-label="通知"><Bell size={18} /><span className="notification-dot" /></button>
              {notificationsOpen && (
                <div className="notification-popover">
                  <div className="popover-title"><strong>通知</strong><span>3 条未读</span></div>
                  <div className="notification-item"><span className="notification-icon blue"><Sparkles size={14} /></span><div><strong>评测任务已完成</strong><p>GTE 产品问答基准集 · Context Recall 85.6%</p><small>8 分钟前</small></div></div>
                  <div className="notification-item"><span className="notification-icon teal"><Icon name="database" size={14} /></span><div><strong>索引同步完成</strong><p>客户服务知识库新增 1,284 个片段</p><small>36 分钟前</small></div></div>
                  <div className="notification-item"><span className="notification-icon orange"><Icon name="users" size={14} /></span><div><strong>新的权限申请</strong><p>王五申请访问「合规与风控中心」</p><small>1 小时前</small></div></div>
                </div>
              )}
            </div>
            <button className="topbar-avatar"><Avatar name={user.display_name} color={user.avatar_color} size={34} /></button>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
      </div>
      {commandOpen && (
        <div className="command-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCommandOpen(false)}>
          <div className="command-panel">
            <div className="command-input-wrap"><Search size={19} /><input autoFocus value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="搜索页面、知识库或快捷操作…" /><kbd>ESC</kbd></div>
            <div className="command-results">
              <div className="command-section-label">快速跳转</div>
              {filteredCommands.map((item) => (
                <button key={item.to} className="command-item" onClick={() => { navigate(item.to); setCommandOpen(false); setCommandQuery('') }}>
                  <span className="command-icon"><Icon name={item.icon} size={17} /></span><span><strong>{item.label}</strong><small>{item.hint}</small></span><ChevronRight size={15} />
                </button>
              ))}
              {filteredCommands.length === 0 && <div className="command-empty">没有找到匹配项</div>}
            </div>
            <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> 浏览</span><span><kbd>↵</kbd> 打开</span><span><kbd>ESC</kbd> 关闭</span></div>
          </div>
        </div>
      )}
    </div>
  )
}


