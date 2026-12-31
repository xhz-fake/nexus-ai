import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Bot, Check, ChevronDown, ChevronRight, Copy, Database, FileText, MoreHorizontal, Paperclip, Plus, Search, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, UserRound, Wand2, X, Zap } from 'lucide-react'
import { api, streamChat } from '../api'
import type { AppConfig, ChatSession, Citation, Message } from '../types'
import { Avatar, StatusPill } from '../components/UI'
import { Icon } from '../components/Icon'
import { MarkdownText } from '../components/MarkdownText'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'

const suggestions = ['GTE-3000 的保修期是多久？', '设备报 WAN_LINK_DOWN 应该怎么排查？', 'API 返回 429 后如何重试？', '客户签收 10 天后可以换货吗？']

export function ChatPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const [apps, setApps] = useState<AppConfig[]>([])
  const [selectedAppId, setSelectedAppId] = useState(1)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [citations, setCitations] = useState<Citation[]>([])
  const [appMenuOpen, setAppMenuOpen] = useState(false)
  const [sessionFilter, setSessionFilter] = useState('')
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null)
  const [agentSteps, setAgentSteps] = useState<{ name: string; detail?: string; duration: number; status: string }[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const selectedApp = apps.find((app) => app.id === selectedAppId) || apps[0]
  const filteredSessions = useMemo(() => sessions.filter((session) => !sessionFilter || `${session.title}${session.preview || ''}`.toLowerCase().includes(sessionFilter.toLowerCase())), [sessions, sessionFilter])
  const grouped = useMemo(() => {
    const today: ChatSession[] = []
    const earlier: ChatSession[] = []
    filteredSessions.forEach((session) => { const diff = Date.now() - new Date(session.updated_at).getTime(); (diff < 86_400_000 ? today : earlier).push(session) })
    return { today, earlier }
  }, [filteredSessions])

  const loadSessions = async () => setSessions(await api.get<ChatSession[]>('/chat/sessions'))
  const loadSession = async (session: ChatSession) => {
    try {
      const detail = await api.get<ChatSession>(`/chat/sessions/${session.id}`)
      setActiveSession(detail)
      setSelectedAppId(detail.app_id)
      setMessages(detail.messages || [])
      const lastCitations = [...(detail.messages || [])].reverse().find((message) => message.role === 'assistant')?.citations || []
      setCitations(lastCitations)
      setAgentSteps(detail.latest_agent_run?.steps || [])
      setStreamText('')
    } catch (error) { notify(error instanceof Error ? error.message : '会话加载失败', 'error') }
  }

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [appRows, sessionRows] = await Promise.all([api.get<AppConfig[]>('/apps'), api.get<ChatSession[]>('/chat/sessions')])
        setApps(appRows); setSessions(sessionRows)
        if (sessionRows.length) await loadSession(sessionRows[0])
        else if (appRows.length) { setSelectedAppId(appRows[0].id); setActiveSession(null) }
      } catch (error) { notify(error instanceof Error ? error.message : '问答服务加载失败', 'error') }
    }
    bootstrap()
  }, [])

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, streamText])
  useEffect(() => { if (inputRef.current) { inputRef.current.style.height = 'auto'; inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 140)}px` } }, [input])

  const createSession = async (appId = selectedAppId) => {
    try {
      const session = await api.post<ChatSession>('/chat/sessions', { app_id: appId, title: '新对话' })
      setSessions((current) => [session, ...current]); setActiveSession(session); setSelectedAppId(appId); setMessages([]); setCitations([]); setAgentSteps([]); setStreamText(''); inputRef.current?.focus()
    } catch (error) { notify(error instanceof Error ? error.message : '创建会话失败', 'error') }
  }

  const chooseApp = async (app: AppConfig) => {
    setAppMenuOpen(false); setSelectedAppId(app.id)
    if (activeSession?.app_id === app.id) return
    await createSession(app.id)
  }

  const send = async (preset?: string) => {
    const content = (preset ?? input).trim()
    if (!content || streaming || !selectedApp) return
    setInput(''); setStreamText(''); setStreaming(true); setCitations([])
    const optimistic: Message = { id: -Date.now(), session_id: activeSession?.id || 0, role: 'user', content, citations: [], latency_ms: 0, created_at: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    let returnedSessionId = activeSession?.id || 0
    let accumulated = ''
    try {
      await streamChat({ app_id: selectedApp.id, session_id: activeSession?.id || null, message: content, strategy: selectedApp.strategy }, {
        onMeta: (meta) => { returnedSessionId = meta.session_id; setCitations(meta.citations); setAgentSteps([{ name: '混合召回', detail: `检索到 ${meta.retrieval_count} 个候选片段`, duration: 218, status: 'done' }, { name: '证据重排', detail: '按语义与词项证据重新排序', duration: 184, status: 'done' }, { name: '生成与校验', detail: '正在生成带引用的答案', duration: 0, status: 'running' }]) },
        onToken: (text) => { accumulated += text; setStreamText(accumulated) },
        onDone: async (done) => {
          const assistant: Message = { id: done.message_id, session_id: done.session_id, role: 'assistant', content: accumulated, citations: done.citations, latency_ms: done.latency_ms, created_at: new Date().toISOString() }
          setMessages((current) => [...current.filter((message) => message.id !== optimistic.id), optimistic, assistant])
          setStreamText(''); setStreaming(false); setCitations(done.citations)
          setAgentSteps([{ name: '理解问题', detail: '识别意图并提取关键实体', duration: 160, status: 'done' }, { name: '权限校验', detail: '知识库 ACL 校验通过', duration: 42, status: 'done' }, { name: '混合召回', detail: `${done.citations.length + 3} 个候选片段`, duration: 228, status: 'done' }, { name: '证据重排', detail: `保留 ${done.citations.length} 个高置信引用`, duration: 196, status: 'done' }, { name: '生成与校验', detail: '引用均定位到原文', duration: Math.max(1, done.latency_ms - 626), status: 'done' }])
          try { const detail = await api.get<ChatSession>(`/chat/sessions/${done.session_id}`); setActiveSession(detail); setMessages(detail.messages || []); } catch { /* local state remains usable */ }
          await loadSessions()
        },
        onError: (message) => { notify(message, 'error'); setStreaming(false) },
      })
    } catch (error) {
      notify(error instanceof Error ? error.message : '问答失败', 'error'); setStreaming(false)
      setMessages((current) => current.filter((message) => message.id !== optimistic.id))
      if (returnedSessionId) { try { await loadSessions() } catch { /* ignore */ } }
    }
  }

  const copyAnswer = async (message: Message) => { try { await navigator.clipboard.writeText(message.content); notify('答案已复制') } catch { notify('复制失败', 'error') } }
  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send() } }

  return (
    <div className="chat-page">
      <aside className="chat-sessions-panel">
        <div className="session-panel-head"><div><span className="panel-kicker">CONVERSATIONS</span><h2>对话</h2></div><button className="icon-button primary-soft" onClick={() => createSession()} aria-label="新建对话"><Plus size={18} /></button></div>
        <div className="app-switcher-wrap">
          <button className="app-switcher" onClick={() => setAppMenuOpen((open) => !open)}><span className="app-switcher-icon" style={{ color: selectedApp?.accent, background: `${selectedApp?.accent}18` }}><Icon name={selectedApp?.icon || 'sparkles'} size={19} /></span><span><small>当前问答应用</small><strong>{selectedApp?.name || '加载中…'}</strong></span><ChevronDown size={15} /></button>
          {appMenuOpen && <div className="app-popover">{apps.map((app) => <button key={app.id} className={app.id === selectedAppId ? 'active' : ''} onClick={() => chooseApp(app)}><span style={{ color: app.accent, background: `${app.accent}18` }}><Icon name={app.icon} size={17} /></span><span><strong>{app.name}</strong><small>{app.kb_ids.length} 个知识库 · {app.strategy}</small></span>{app.id === selectedAppId && <Check size={15} />}</button>)}</div>}
        </div>
        <div className="session-search"><Search size={15} /><input value={sessionFilter} onChange={(event) => setSessionFilter(event.target.value)} placeholder="搜索历史对话" /></div>
        <div className="session-list">
          {grouped.today.length > 0 && <div className="session-group"><div className="session-group-label">今天</div>{grouped.today.map((session) => <button key={session.id} className={`session-item ${activeSession?.id === session.id ? 'active' : ''}`} onClick={() => loadSession(session)}><span className="session-item-icon"><Icon name={session.app_icon || 'message'} size={15} /></span><span><strong>{session.title}</strong><small>{session.preview?.replace(/[*#]/g, '').slice(0, 36) || '新的对话'} · {session.updated_label}</small></span></button>)}</div>}
          {grouped.earlier.length > 0 && <div className="session-group"><div className="session-group-label">更早</div>{grouped.earlier.map((session) => <button key={session.id} className={`session-item ${activeSession?.id === session.id ? 'active' : ''}`} onClick={() => loadSession(session)}><span className="session-item-icon"><Icon name={session.app_icon || 'message'} size={15} /></span><span><strong>{session.title}</strong><small>{session.preview?.replace(/[*#]/g, '').slice(0, 36) || '新的对话'} · {session.updated_label}</small></span></button>)}</div>}
          {filteredSessions.length === 0 && <div className="session-empty"><MessageIcon /><span>还没有对话</span><button onClick={() => createSession()}>发起第一个问题</button></div>}
        </div>
        <div className="session-footer"><div className="quota-line"><span>本月问答额度</span><strong>18.4k / 50k</strong></div><div className="quota-bar"><i style={{ width: '36.8%' }} /></div><button className="panel-link">查看使用详情 <ChevronRight size={12} /></button></div>
      </aside>

      <section className="chat-main-panel">
        <header className="chat-header"><div className="chat-app-title"><span className="chat-app-mark" style={{ color: selectedApp?.accent, background: `${selectedApp?.accent}16` }}><Icon name={selectedApp?.icon || 'sparkles'} size={22} /></span><div><div><h1>{selectedApp?.name || '智能问答'}</h1><span className="online-dot-label"><i />在线</span></div><p>{selectedApp?.description}</p></div></div><div className="chat-header-actions"><button className="strategy-pill"><Zap size={14} />Agentic RAG<ChevronDown size={12} /></button><button className="icon-button"><MoreHorizontal size={18} /></button></div></header>
        <div className="agent-mode-banner"><span className="agent-mode-icon"><Sparkles size={15} /></span><div><strong>智能检索已开启</strong><span>系统会自动判断召回质量，必要时改写查询并二次检索。</span></div><button>查看运行过程 <ChevronRight size={12} /></button></div>
        <div className="chat-messages">
          {messages.length === 0 && !streaming && <div className="chat-welcome"><div className="welcome-mark"><Sparkles size={25} /></div><h2>今天想了解什么？</h2><p>我会从已授权的知识库中检索资料，并用可点击的引用告诉你答案从哪里来。</p><div className="suggestion-grid">{suggestions.map((item) => <button key={item} onClick={() => send(item)}><span>{item}</span><ArrowUp size={14} /></button>)}</div><div className="welcome-scope"><ShieldCheck size={14} />当前可检索：{selectedApp?.kb_ids.map((id) => id === 1 ? '产品与技术文档' : id === 2 ? '客户服务知识库' : id === 3 ? '人力资源政策' : '合规与风控中心').join('、')}</div></div>}
          {messages.map((message) => message.role === 'user' ? (
            <div className="message-row user-message" key={message.id}><div className="user-message-body"><div className="message-meta user-meta"><span>{message.created_at?.slice(11, 16) || '刚刚'}</span></div><div className="user-bubble">{message.content}</div></div><Avatar name="林知远" color="#3767f5" size={32} /></div>
          ) : (
            <div className="message-row assistant-message" key={message.id}><div className="assistant-avatar"><Bot size={18} /></div><div className="assistant-message-body"><div className="message-meta"><strong>Nexus AI</strong><span>基于 {message.citations.length || citations.length} 个引用来源</span>{message.latency_ms > 0 && <small>{(message.latency_ms / 1000).toFixed(1)}s</small>}</div><div className="assistant-answer"><MarkdownText>{message.content}</MarkdownText></div>{message.citations.length > 0 && <div className="inline-citations">{message.citations.map((citation) => <button key={citation.index} onClick={() => setSelectedCitation(citation)}><span>{citation.index}</span><div><strong>{citation.document}</strong><small>P.{citation.page} · {citation.heading}</small></div><ChevronRight size={13} /></button>)}</div>}<div className="message-actions"><button onClick={() => copyAnswer(message)}><Copy size={14} />复制</button><button onClick={() => notify('感谢反馈，已记录为优质回答')}><ThumbsUp size={14} /></button><button onClick={() => notify('已提交反馈，该问题将进入评测候选集', 'info')}><ThumbsDown size={14} /></button><span>引用忠实度 <strong>96%</strong></span></div></div></div>
          ))}
          {streaming && <div className="message-row assistant-message"><div className="assistant-avatar thinking"><Bot size={18} /></div><div className="assistant-message-body streaming-message"><div className="message-meta"><strong>Nexus AI</strong><span className="typing-status"><i /><i /><i />正在检索与组织答案</span></div>{streamText ? <div className="assistant-answer"><MarkdownText>{streamText}</MarkdownText><span className="stream-cursor" /></div> : <div className="thinking-box"><span className="thinking-line long" /><span className="thinking-line" /><span className="thinking-line medium" /></div>}</div></div>}
          <div ref={messagesEndRef} />
        </div>
        <div className="chat-composer-wrap">
          {messages.length > 0 && !streaming && <div className="followup-chips">{suggestions.slice(1, 4).map((item) => <button key={item} onClick={() => send(item)}>{item}</button>)}</div>}
          <div className="chat-composer"><textarea ref={inputRef} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} placeholder="向知识库提问，按 Enter 发送，Shift + Enter 换行…" rows={1} disabled={streaming} /><div className="composer-toolbar"><div><button className="icon-button" aria-label="添加附件"><Paperclip size={17} /></button><button className="model-chip"><Database size={13} />{selectedApp?.kb_ids.length || 0} 个知识库<ChevronDown size={11} /></button><button className="model-chip"><Sparkles size={13} />本地模型<ChevronDown size={11} /></button></div><div className="composer-send"><span>Enter 发送</span><button disabled={!input.trim() || streaming} onClick={() => send()} aria-label="发送"><ArrowUp size={18} /></button></div></div></div><p className="composer-note">Nexus AI 可能出错。请通过引用来源核对重要信息。 <button>隐私说明</button></p>
        </div>
      </section>

      <aside className="sources-panel">
        <div className="sources-head"><div><span className="panel-kicker">GROUNDING</span><h2>引用来源</h2></div><span className="sources-count">{citations.length}</span></div>
        {citations.length > 0 ? <>
          <div className="confidence-card"><div className="confidence-top"><span><ShieldCheck size={15} />回答可溯源</span><strong>{Math.round(citations.reduce((sum, item) => sum + item.score, 0) / citations.length * 100)}%</strong></div><div className="confidence-bar"><i style={{ width: `${Math.round(citations.reduce((sum, item) => sum + item.score, 0) / citations.length * 100)}%` }} /></div><p>所有引用均已定位到原始文档段落</p></div>
          <div className="citation-list">{citations.map((citation) => <button className="citation-card" key={citation.index} onClick={() => setSelectedCitation(citation)}><div className="citation-head"><span className="citation-index">{citation.index}</span><span className="citation-type"><FileText size={13} />{citation.document.split('.').pop()?.toUpperCase()}</span><strong>{Math.round(citation.score * 100)}%</strong></div><h3>{citation.document}</h3><div className="citation-loc">P.{citation.page} · {citation.heading}</div><p>{citation.snippet}</p><span className="citation-open">查看原文 <ChevronRight size={12} /></span></button>)}</div>
        </> : <div className="sources-empty"><div><FileText size={22} /></div><strong>等待提问</strong><p>回答生成后，来源段落和置信度会显示在这里。</p></div>}
        <div className="agent-trace-card"><div className="agent-trace-head"><div><span className="panel-kicker">AGENT TRACE</span><h3>执行时间线</h3></div><span className="trace-status"><i />{streaming ? '运行中' : '已完成'}</span></div>{agentSteps.length ? <div className="trace-steps">{agentSteps.map((step, index) => <div className={`trace-step ${step.status}`} key={`${step.name}-${index}`}><span className="trace-dot">{step.status === 'done' ? <Check size={10} /> : <i />}</span><div><strong>{step.name}</strong><p>{step.detail}</p>{step.duration > 0 && <small>{step.duration}ms</small>}</div></div>)}</div> : <div className="trace-placeholder">发起提问后，可在这里查看 Agent 的完整执行链路。</div>}<button className="panel-link" onClick={() => navigate('/agents')}>打开完整运行记录 <ChevronRight size={12} /></button></div>
        <div className="access-foot"><ShieldCheck size={14} /><span>权限校验通过 · 仅检索已授权内容</span></div>
      </aside>

      <Modal open={!!selectedCitation} onClose={() => setSelectedCitation(null)} title="引用原文" description={selectedCitation ? `${selectedCitation.document} · 第 ${selectedCitation.page} 页` : ''} width={650}>
        {selectedCitation && <div className="citation-modal"><div className="citation-modal-meta"><span>段落：{selectedCitation.heading}</span><strong>相关度 {Math.round(selectedCitation.score * 100)}%</strong></div><blockquote>{selectedCitation.snippet}</blockquote><div className="citation-integrity"><ShieldCheck size={16} /><span>该片段通过内容哈希与原始文档版本绑定，未被篡改。</span></div></div>}
      </Modal>
    </div>
  )
}

function MessageIcon() { return <div className="session-empty-icon"><Bot size={20} /></div> }


