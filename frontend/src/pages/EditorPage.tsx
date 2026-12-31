import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Link from '@tiptap/extension-link'
import {
  AlignCenter, AlignLeft, AlignRight, ArrowRight, Bold, BookOpen, Bot, Check, CheckCircle2, ChevronDown, ChevronRight,
  Cloud, CloudOff, Code2, Copy, FileText, FolderOpen, Heading1, Heading2, Highlighter, History, Italic, Link2,
  List, ListOrdered, Loader2, MoreHorizontal, PanelRightClose, PanelRightOpen, PenLine, Plus, Quote, Redo2,
  RotateCcw, Search, Send, Share2, Sparkles, Star, Strikethrough, Underline as UnderlineIcon, Undo2, Users, WandSparkles,
  Wrench, X
} from 'lucide-react'
import { api, relativeTime } from '../api'
import type { EditorAIResponse, EditorAIMessage, EditorDocument, EditorRevision, EditorToolCall } from '../types'
import { Avatar, AvatarGroup } from '../components/UI'
import { MarkdownText } from '../components/MarkdownText'
import { PromptLibrary } from '../components/PromptLibrary'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { Icon } from '../components/Icon'

const folders = ['全部文档', '我的文档', '产品规划', '客户案例', '技术方法', '会议纪要']
const starterTemplates = [
  { title: '产品需求文档', desc: '目标、范围、验收标准', icon: 'file-text' },
  { title: '会议纪要', desc: '议程、决策与待办', icon: 'users' },
  { title: '方案评审', desc: '背景、方案与风险', icon: 'layers' },
]
function newClientId() { return `client-${crypto.randomUUID?.() || Math.random().toString(36).slice(2)}` }

export function EditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [documents, setDocuments] = useState<EditorDocument[]>([])
  const [selectedDoc, setSelectedDoc] = useState<EditorDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState('全部文档')
  const [createOpen, setCreateOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newFolder, setNewFolder] = useState('我的文档')
  const [creating, setCreating] = useState(false)

  const loadDocuments = async () => {
    const rows = await api.get<EditorDocument[]>('/editor/documents')
    setDocuments(rows)
    return rows
  }
  useEffect(() => {
    const bootstrap = async () => {
      try {
        const rows = await loadDocuments()
        const targetId = id ? Number(id) : rows[0]?.id
        if (targetId) {
          const detail = await api.get<EditorDocument>(`/editor/documents/${targetId}`)
          setSelectedDoc(detail)
          if (!id) navigate(`/editor/${targetId}`, { replace: true })
        }
      } catch (error) { notify(error instanceof Error ? error.message : '编辑器加载失败', 'error') }
      finally { setLoading(false) }
    }
    bootstrap()
  }, [id])

  const selectDocument = async (doc: EditorDocument) => {
    try {
      const detail = await api.get<EditorDocument>(`/editor/documents/${doc.id}`)
      setSelectedDoc(detail)
      navigate(`/editor/${doc.id}`)
    } catch (error) { notify(error instanceof Error ? error.message : '文档加载失败', 'error') }
  }
  const createDocument = async (event?: React.FormEvent) => {
    event?.preventDefault()
    const title = newTitle.trim() || '未命名文档'
    setCreating(true)
    try {
      const doc = await api.post<EditorDocument>('/editor/documents', { title, folder: newFolder })
      await loadDocuments(); setCreateOpen(false); setNewTitle(''); setSelectedDoc(doc); navigate(`/editor/${doc.id}`)
      notify('文档已创建，可以邀请成员一起编辑')
    } catch (error) { notify(error instanceof Error ? error.message : '创建失败', 'error') }
    finally { setCreating(false) }
  }
  const filteredDocs = useMemo(() => documents.filter((doc) => {
    const matchesSearch = !search || `${doc.title}${doc.excerpt}${doc.folder}`.toLowerCase().includes(search.toLowerCase())
    const matchesFolder = folder === '全部文档' || doc.folder === folder
    return matchesSearch && matchesFolder
  }), [documents, search, folder])
  const onDocUpdated = (updated: EditorDocument) => {
    setSelectedDoc(updated)
    setDocuments((current) => current.map((doc) => doc.id === updated.id ? { ...doc, ...updated } : doc))
  }

  if (loading) return <div className="editor-loading"><Loader2 size={25} className="spin" /><span>正在加载协同工作区…</span></div>
  return (
    <div className="editor-page">
      <aside className="editor-doc-sidebar">
        <div className="editor-side-head"><div><span className="panel-kicker">WORKSPACE</span><h2>协同文档</h2></div><button className="icon-button primary-soft" onClick={() => setCreateOpen(true)}><Plus size={18} /></button></div>
        <button className="new-doc-button" onClick={() => setCreateOpen(true)}><span><Plus size={15} /></span>新建文档<kbd>⌘ N</kbd></button>
        <div className="editor-side-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索文档…" /></div>
        <div className="editor-side-nav"><button className={folder === '全部文档' ? 'active' : ''} onClick={() => setFolder('全部文档')}><FolderOpen size={15} /><span>全部文档</span><small>{documents.length}</small></button><button onClick={() => setFolder('产品规划')}><Star size={15} /><span>星标文档</span><small>{documents.filter((doc) => doc.is_starred).length}</small></button><button onClick={() => setFolder('客户案例')}><Users size={15} /><span>与我共享</span><small>3</small></button></div>
        <div className="editor-side-section"><span>文件夹</span>{folders.slice(1, 6).map((item) => <button key={item} className={folder === item ? 'active' : ''} onClick={() => setFolder(item)}><i style={{ background: item === '产品规划' ? '#3767f5' : item === '客户案例' ? '#0ea5a4' : item === '技术方法' ? '#7559f4' : item === '会议纪要' ? '#e77c3e' : '#9aa3b2' }} />{item}<ChevronRight size={12} /></button>)}</div>
        <div className="editor-doc-list"><div className="editor-list-label"><span>{filteredDocs.length} 份文档</span><MoreHorizontal size={15} /></div>{filteredDocs.map((doc) => <button key={doc.id} className={`editor-doc-item ${selectedDoc?.id === doc.id ? 'active' : ''}`} onClick={() => selectDocument(doc)}><span className="editor-doc-item-icon" style={{ color: doc.color, background: `${doc.color}14` }}><Icon name={doc.icon} size={16} /></span><span><strong>{doc.title}</strong><small>{doc.excerpt?.slice(0, 34) || '暂无摘要'}…</small><span className="doc-item-meta"><AvatarGroup members={doc.members} limit={3} /><time>{relativeTime(doc.updated_at)}</time></span></span>{doc.is_starred ? <Star size={11} fill="#e8b53e" color="#e8b53e" /> : null}</button>)}</div>
        <div className="editor-template-card"><span className="panel-kicker">QUICK START</span><strong>从模板开始</strong><p>用结构化模板快速创建高质量文档。</p><div className="template-row">{starterTemplates.map((item) => <button key={item.title} onClick={() => { setNewTitle(item.title); setCreateOpen(true) }} title={item.desc}><Icon name={item.icon} size={15} /></button>)}</div></div>
      </aside>
      {selectedDoc ? <DocumentStudio key={selectedDoc.id} doc={selectedDoc} onDocUpdated={onDocUpdated} onDocumentsChanged={loadDocuments} /> : <div className="editor-empty"><FileText size={36} /><h2>创建你的第一篇协同文档</h2><p>邀请团队实时编辑，或让 AI 帮你总结、续写和查找资料。</p><button className="button primary" onClick={() => setCreateOpen(true)}><Plus size={16} />新建文档</button></div>}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="新建协同文档" description="选择空白文档或从常用模板开始，创建后可直接邀请成员协作。" width={620}><form className="editor-create-form" onSubmit={createDocument}><label>文档标题<input autoFocus value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="例如：Q4 产品路线图" /></label><label>保存到<select value={newFolder} onChange={(event) => setNewFolder(event.target.value)}>{['我的文档', '产品规划', '客户案例', '技术方法', '会议纪要'].map((item) => <option key={item}>{item}</option>)}</select></label><div className="template-picker">{starterTemplates.map((item) => <button type="button" key={item.title} onClick={() => setNewTitle(item.title)}><span><Icon name={item.icon} size={18} /></span><strong>{item.title}</strong><small>{item.desc}</small></button>)}</div><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setCreateOpen(false)}>取消</button><button className="button primary" disabled={creating}>{creating ? <span className="button-spinner" /> : <><Plus size={15} />创建并编辑</>}</button></div></form></Modal>
    </div>
  )
}

function DocumentStudio({ doc, onDocUpdated, onDocumentsChanged }: { doc: EditorDocument; onDocUpdated: (doc: EditorDocument) => void; onDocumentsChanged: () => Promise<EditorDocument[]> }) {
  const { notify } = useToast()
  const [title, setTitle] = useState(doc.title)
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('syncing')
  const [onlineUsers, setOnlineUsers] = useState(doc.online_users || [])
  const [assistantOpen, setAssistantOpen] = useState(true)
  const [shareOpen, setShareOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'assistant' | 'prompts' | 'history'>('assistant')
  const [history, setHistory] = useState<EditorRevision[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [aiMessages, setAiMessages] = useState<EditorAIMessage[]>([])
  const [aiLoading, setAiLoading] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [currentAction, setCurrentAction] = useState<'qa' | 'summarize' | 'continue'>('qa')
  const [remoteActivity, setRemoteActivity] = useState('')
  const [panelWidth, setPanelWidth] = useState<'normal' | 'wide'>('normal')
  const wsRef = useRef<WebSocket | null>(null)
  const clientId = useRef(newClientId())
  const syncTimer = useRef<number | null>(null)
  const remoteRef = useRef(false)
  const aliveRef = useRef(true)
  const wsReconnect = useRef<number | null>(null)
  const currentVersion = useRef(doc.version)

  const handleEditorUpdate = useCallback(({ editor }: { editor: NonNullable<ReturnType<typeof useEditor>> }) => {
    if (remoteRef.current) return
    setSyncStatus('syncing')
    if (syncTimer.current) window.clearTimeout(syncTimer.current)
    syncTimer.current = window.setTimeout(() => {
      const ws = wsRef.current
      const payload = { type: 'update', client_id: clientId.current, title, content_html: editor.getHTML(), plain_text: editor.getText() }
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload))
      else {
        api.put(`/editor/documents/${doc.id}`, { title, content_html: editor.getHTML(), label: '自动保存' }).then(() => {
          setSyncStatus('offline')
          onDocUpdated({ ...doc, title, content_html: editor.getHTML(), word_count: editor.getText().length })
        }).catch(() => setSyncStatus('offline'))
      }
    }, 420)
  }, [doc, title, onDocUpdated])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight.configure({ multicolor: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder: '开始书写，或让右侧 AI 助手帮你完成第一段…' }),
    ],
    content: doc.content_html || '<h1>未命名文档</h1>',
    editorProps: { attributes: { class: 'tiptap-editor', spellcheck: 'false' } },
    onUpdate: handleEditorUpdate,
    onSelectionUpdate: ({ editor: current }) => {
      const ws = wsRef.current
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'cursor', client_id: clientId.current, position: current.state.selection.from }))
    },
  }, [doc.id])

  useEffect(() => {
    aliveRef.current = true
    const connect = () => {
      if (!aliveRef.current) return
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const token = localStorage.getItem('nexus_token') || ''
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/editor/ws/${doc.id}?token=${encodeURIComponent(token)}`)
      wsRef.current = ws
      ws.onopen = () => { if (aliveRef.current) setSyncStatus('synced') }
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data)
        if (message.type === 'state' || message.type === 'restore') {
          remoteRef.current = true
          if (message.content_html && editor && editor.getHTML() !== message.content_html) editor.commands.setContent(message.content_html, { emitUpdate: false })
          remoteRef.current = false
          if (message.version) currentVersion.current = message.version
          if (message.title) setTitle(message.title)
          if (message.type === 'restore' && message.reason) setRemoteActivity(`${message.reason} · 已同步到所有人`)
          setSyncStatus('synced')
        } else if (message.type === 'update') {
          if (message.sender_id !== clientId.current) {
            remoteRef.current = true
            if (message.content_html && editor) editor.commands.setContent(message.content_html, { emitUpdate: false })
            remoteRef.current = false
            if (message.version) currentVersion.current = message.version
            if (message.title) setTitle(message.title)
            if (message.user?.display_name) setRemoteActivity(`${message.user.display_name} 刚刚编辑了文档`)
            setSyncStatus('synced')
            window.setTimeout(() => setRemoteActivity(''), 2600)
          }
        } else if (message.type === 'sync') {
          if (message.version) currentVersion.current = message.version
          setSyncStatus('synced')
        } else if (message.type === 'presence') {
          setOnlineUsers(message.users || [])
        } else if (message.type === 'cursor' && message.user) {
          setRemoteActivity(`${message.user.display_name} 正在浏览文档`)
          window.setTimeout(() => setRemoteActivity(''), 1800)
        }
      }
      ws.onclose = () => {
        if (!aliveRef.current) return
        setSyncStatus('offline')
        wsReconnect.current = window.setTimeout(connect, 2200)
      }
      ws.onerror = () => setSyncStatus('offline')
    }
    connect()
    return () => {
      aliveRef.current = false
      if (wsReconnect.current) window.clearTimeout(wsReconnect.current)
      wsRef.current?.close()
    }
  }, [doc.id, editor])

  useEffect(() => { api.get<EditorAIMessage[]>(`/editor/documents/${doc.id}/ai/messages`).then(setAiMessages).catch(() => undefined) }, [doc.id])
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    try { setHistory(await api.get<EditorRevision[]>(`/editor/documents/${doc.id}/history`)) }
    finally { setHistoryLoading(false) }
  }, [doc.id])
  useEffect(() => { if (activeTab === 'history') loadHistory() }, [activeTab, loadHistory])

  const saveNow = async () => {
    if (!editor) return
    setSyncStatus('syncing')
    try {
      await api.put(`/editor/documents/${doc.id}`, { title, content_html: editor.getHTML(), label: '手动保存' })
      setSyncStatus('synced'); notify('版本已保存'); await loadHistory()
    } catch (error) { notify(error instanceof Error ? error.message : '保存失败', 'error'); setSyncStatus('offline') }
  }
  const updateTitle = async () => {
    const clean = title.trim() || '未命名文档'
    if (clean === doc.title) return
    setTitle(clean)
    try { await api.patch(`/editor/documents/${doc.id}/title`, { title: clean }); onDocUpdated({ ...doc, title: clean }); await onDocumentsChanged() }
    catch { notify('标题保存失败', 'error') }
  }
  const usePrompt = (prompt: string, action: 'qa' | 'summarize' | 'continue') => {
    setAiPrompt(prompt)
    setCurrentAction(action)
    setActiveTab('assistant')
    window.setTimeout(() => {
      const input = document.querySelector<HTMLTextAreaElement>('.assistant-composer textarea')
      input?.focus()
    }, 80)
  }

  const restoreRevision = async (revision: EditorRevision) => {
    try {
      const result = await api.post<{ content_html: string; version: number }>(`/editor/documents/${doc.id}/restore/${revision.id}`)
      remoteRef.current = true; editor?.commands.setContent(result.content_html, { emitUpdate: false }); remoteRef.current = false
      setSyncStatus('synced'); notify(`已恢复到「${revision.label}」`); await loadHistory()
    } catch (error) { notify(error instanceof Error ? error.message : '恢复失败', 'error') }
  }
  const askAI = async (action: 'qa' | 'summarize' | 'continue', prompt: string) => {
    if (!prompt.trim() || !editor || aiLoading) return
    const userMessage: EditorAIMessage = { id: -Date.now(), role: 'user', content: prompt.trim(), meta: {}, created_at: new Date().toISOString() }
    setAiMessages((current) => [...current, userMessage]); setAiPrompt(''); setAiLoading(true); setCurrentAction(action); setActiveTab('assistant')
    try {
      const response = await api.post<EditorAIResponse>('/editor/ai', { doc_id: doc.id, prompt, action, content_html: editor.getHTML(), plain_text: editor.getText() })
      const assistant: EditorAIMessage = { id: response.id, role: 'assistant', content: response.answer, meta: { tool_calls: response.tool_calls, mode: response.mode, action, suggested_text: response.suggested_text, latency_ms: response.latency_ms, model: response.mode === 'llm' ? 'remote-model' : 'grounded-local' }, created_at: new Date().toISOString() }
      setAiMessages((current) => [...current, assistant])
    } catch (error) { notify(error instanceof Error ? error.message : 'AI 助手调用失败', 'error') }
    finally { setAiLoading(false) }
  }
  const applySuggestion = (text: string) => {
    if (!editor) return
    editor.chain().focus('end').insertContent(`<p>${text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).run()
    notify('AI 建议已插入文档，并产生新的协同更新')
  }
  const copyShareLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/editor/${doc.id}`); notify('协作链接已复制') }
    catch { notify('复制失败，请手动复制地址栏链接', 'error') }
  }
  const activeUsers = onlineUsers.length ? onlineUsers : doc.members
  const statusLabel = syncStatus === 'synced' ? '所有更改已同步' : syncStatus === 'syncing' ? '正在同步…' : '离线，正在重连'

  return (
    <div className={`editor-studio ${assistantOpen ? '' : 'assistant-closed'} ${panelWidth === 'wide' ? 'assistant-wide' : ''}`}>
      <main className="editor-main">
        <header className="editor-doc-header">
          <div className="editor-doc-heading">
            <div className="editor-breadcrumb"><span>{doc.folder}</span><ChevronRight size={12} /><span className="muted">协同文档</span></div>
            <input value={title} onChange={(event) => setTitle(event.target.value)} onBlur={updateTitle} onKeyDown={(event) => event.key === 'Enter' && (event.target as HTMLInputElement).blur()} aria-label="文档标题" />
            <div className="editor-doc-subline"><span className={`sync-state ${syncStatus}`}>{syncStatus === 'synced' ? <Cloud size={13} /> : syncStatus === 'syncing' ? <Loader2 size={13} className="spin" /> : <CloudOff size={13} />}{statusLabel}</span><span className="editor-dot">·</span><span>版本 {currentVersion.current}</span><span className="editor-dot">·</span><span>最后编辑 {relativeTime(doc.updated_at)}</span></div>
          </div>
          <div className="editor-header-actions"><div className="presence-bar"><div className="presence-avatars">{activeUsers.slice(0, 3).map((member) => <div className="presence-avatar-wrap" key={member.id}><Avatar name={member.display_name} color={member.avatar_color} size={29} /><i /></div>)}</div><span>{activeUsers.length} 人在线</span></div><button className="button secondary small" onClick={() => setShareOpen(true)}><Share2 size={14} />分享</button><button className="button primary small" onClick={saveNow}><Check size={14} />保存版本</button><button className="icon-button"><MoreHorizontal size={17} /></button></div>
        </header>
        {remoteActivity && <div className="remote-activity-banner"><span className="pulse-dot" />{remoteActivity}</div>}
        <EditorToolbar editor={editor} />
        <div className="editor-canvas"><div className="editor-paper" onClick={() => editor?.commands.focus()}><div className="paper-meta"><span><PenLine size={13} />由 {doc.members[0]?.display_name || '林知远'} 创建</span><span>•</span><span>{doc.folder}</span><span className="paper-ai-chip"><Sparkles size={11} />AI copilot ready</span></div><EditorContent editor={editor} /></div></div>
        <div className="editor-statusbar"><span><Cloud size={13} />实时协同已开启</span><span>{editor?.getText().replace(/\s/g, '').length || 0} 字</span><span>自动保存</span><span>最后同步：刚刚</span><button onClick={() => setAssistantOpen((value) => !value)}>{assistantOpen ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}{assistantOpen ? '收起 AI' : '打开 AI'}</button></div>
      </main>

      {assistantOpen && <aside className="editor-assistant">
        <div className="assistant-head"><div><span className="assistant-orb"><Sparkles size={16} /></span><div><strong>AI 写作助手</strong><small><i />Agentic Write · 在线</small></div></div><div><button className={`assistant-width-button ${panelWidth === 'wide' ? 'active' : ''}`} onClick={() => setPanelWidth((value) => value === 'normal' ? 'wide' : 'normal')}><PanelRightOpen size={15} /></button><button className="icon-button" onClick={() => setAssistantOpen(false)}><X size={16} /></button></div></div>
        <div className="assistant-tabs"><button className={activeTab === 'assistant' ? 'active' : ''} onClick={() => setActiveTab('assistant')}><Sparkles size={14} />AI 助手</button><button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}><History size={14} />历史版本</button></div>
        {activeTab === 'assistant' ? <AssistantPanel messages={aiMessages} loading={aiLoading} onAction={askAI} prompt={aiPrompt} setPrompt={setAiPrompt} onApply={applySuggestion} action={currentAction} /> : <HistoryPanel revisions={history} loading={historyLoading} onRestore={restoreRevision} />}
        <div className="assistant-context-tools"><span><Wrench size={12} />可用工具</span><div><span>read_document</span><span>search_history</span><span>search_documents</span></div></div>
        {activeTab === 'assistant' && <div className="assistant-composer"><textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); askAI('qa', aiPrompt) } }} placeholder="询问文档、要求续写或总结…" rows={2} /><div><span>基于当前文档上下文</span><button onClick={() => askAI('qa', aiPrompt)} disabled={!aiPrompt.trim() || aiLoading}>{aiLoading ? <Loader2 size={15} className="spin" /> : <Send size={15} />}</button></div></div>}
      </aside>}

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="分享与协作" description="邀请成员一起编辑，实时查看彼此的更新。" width={560}><div className="share-panel"><div className="share-link"><input readOnly value={`${window.location.origin}/editor/${doc.id}`} /><button className="button primary small" onClick={copyShareLink}><Copy size={14} />复制链接</button></div><div className="share-section-title"><span>有访问权限的成员</span><span>{doc.members.length} 人</span></div>{doc.members.map((member) => <div className="share-member" key={member.id}><Avatar name={member.display_name} color={member.avatar_color} size={34} /><div><strong>{member.display_name}</strong><small>@{member.username}</small></div><select defaultValue={member.role}><option value="owner">所有者</option><option value="editor">可编辑</option><option value="commenter">可评论</option></select></div>)}<div className="share-security"><CheckCircle2 size={15} /><span>所有编辑实时同步，版本历史与 AI 建议应用记录可追溯。</span></div></div></Modal>
    </div>
  )
}

function EditorToolbar({ editor }: { editor: ReturnType<typeof useEditor> }) {
  if (!editor) return <div className="editor-toolbar toolbar-loading" />
  const button = (active: boolean, onClick: () => void, icon: React.ReactNode, title: string) => <button title={title} className={active ? 'active' : ''} onMouseDown={(event) => { event.preventDefault(); onClick() }}>{icon}</button>
  return <div className="editor-toolbar"><div className="toolbar-group"><button title="撤销" onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().undo().run() }}><Undo2 size={16} /></button><button title="重做" onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().redo().run() }}><Redo2 size={16} /></button></div><span className="toolbar-divider" /><div className="toolbar-group"><button title="正文" className={editor.isActive('paragraph') ? 'active' : ''} onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().setParagraph().run() }}>正文</button>{button(editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), <Heading1 size={16} />, '一级标题')}{button(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), <Heading2 size={16} />, '二级标题')}</div><span className="toolbar-divider" /><div className="toolbar-group">{button(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <Bold size={16} />, '加粗')}{button(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <Italic size={16} />, '斜体')}{button(editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <UnderlineIcon size={16} />, '下划线')}{button(editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run(), <Strikethrough size={16} />, '删除线')}{button(editor.isActive('highlight'), () => editor.chain().focus().toggleHighlight().run(), <Highlighter size={16} />, '高亮')}</div><span className="toolbar-divider" /><div className="toolbar-group">{button(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), <List size={16} />, '无序列表')}{button(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), <ListOrdered size={16} />, '有序列表')}{button(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), <Quote size={16} />, '引用')}{button(editor.isActive('codeBlock'), () => editor.chain().focus().toggleCodeBlock().run(), <Code2 size={16} />, '代码块')}</div><span className="toolbar-divider" /><div className="toolbar-group">{button(editor.isActive({ textAlign: 'left' }), () => editor.chain().focus().setTextAlign('left').run(), <AlignLeft size={16} />, '左对齐')}{button(editor.isActive({ textAlign: 'center' }), () => editor.chain().focus().setTextAlign('center').run(), <AlignCenter size={16} />, '居中')}{button(editor.isActive({ textAlign: 'right' }), () => editor.chain().focus().setTextAlign('right').run(), <AlignRight size={16} />, '右对齐')}</div><div className="toolbar-ai-hint"><Sparkles size={13} />选中文本可让 AI 改写</div></div>
}

function AssistantPanel({ messages, loading, onAction, prompt, setPrompt, onApply }: { messages: EditorAIMessage[]; loading: boolean; onAction: (action: 'qa' | 'summarize' | 'continue', prompt: string) => void; prompt: string; setPrompt: (value: string) => void; onApply: (text: string) => void; action: string }) {
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }) }, [messages, loading])
  return (
    <div className="assistant-body">
      <div className="assistant-scroll" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="assistant-welcome">
            <div className="assistant-welcome-icon"><WandSparkles size={23} /></div>
            <h3>一起把内容写得更好</h3>
            <p>我可以读取当前文档、检索历史版本，也能搜索你可见的其他文档。</p>
            <div className="ai-context-card"><span><BookOpen size={14} />当前上下文</span><strong>已连接当前文档</strong><small>可调用 3 个知识工具 · 自动引用</small></div>
            <div className="quick-actions">
              <button onClick={() => onAction('summarize', '总结这篇文档的核心目标、关键决策和风险。')}><span className="quick-icon blue"><BookOpen size={16} /></span><span><strong>总结全文</strong><small>提炼目标、决策与风险</small></span><ArrowRight size={14} /></button>
              <button onClick={() => onAction('continue', '基于当前结尾，继续写一段可执行的下一步计划。')}><span className="quick-icon teal"><PenLine size={16} /></span><span><strong>智能续写</strong><small>顺着当前思路补充内容</small></span><ArrowRight size={14} /></button>
              <button onClick={() => { setPrompt('这篇文档和「RAG 评测」有什么关系？'); onAction('qa', '这篇文档和「RAG 评测」有什么关系？搜索相关文档并说明。') }}><span className="quick-icon violet"><Search size={16} /></span><span><strong>跨文档问答</strong><small>搜索并关联其他文档</small></span><ArrowRight size={14} /></button>
            </div>
            <div className="ai-suggestion"><Sparkles size={14} /><span>提示：在文档中选中一段文字，可以让 AI 只围绕选中内容工作。</span></div>
          </div>
        )}
        {messages.map((message) => (
          <div key={message.id} className={`ai-message ${message.role}`}>
            {message.role === 'user' ? (
              <div className="ai-user-bubble">{message.content}</div>
            ) : (
              <div className="ai-assistant-message">
                <div className="ai-message-head">
                  <span className="ai-mini-orb"><Sparkles size={12} /></span>
                  <strong>Nexus Copilot</strong>
                  {message.meta.mode && <span className="ai-mode-tag">{message.meta.mode === 'llm' ? 'LLM' : 'Grounded'}</span>}
                  {message.meta.latency_ms ? <small>{(message.meta.latency_ms / 1000).toFixed(1)}s</small> : null}
                </div>
                <div className="ai-answer"><MarkdownText>{message.content}</MarkdownText></div>
                {message.meta.tool_calls?.length ? (
                  <div className="tool-trace">
                    <div className="tool-trace-title"><Wrench size={12} /><span>Function Calling · {message.meta.tool_calls.length} 个工具</span><CheckCircle2 size={12} /></div>
                    {message.meta.tool_calls.map((tool, index) => <ToolCallCard key={`${tool.name}-${index}`} tool={tool} />)}
                  </div>
                ) : null}
                {message.meta.suggested_text && (
                  <div className="ai-suggestion-box">
                    <span><Sparkles size={12} />续写建议</span>
                    <p>{message.meta.suggested_text}</p>
                    <button onClick={() => onApply(message.meta.suggested_text!)}>插入到文档 <ArrowRight size={12} /></button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="ai-message assistant">
            <div className="ai-assistant-message loading-answer">
              <div className="ai-message-head"><span className="ai-mini-orb"><Sparkles size={12} /></span><strong>Nexus Copilot</strong></div>
              <div className="tool-live"><span><Loader2 size={12} className="spin" />正在调用 read_document</span><i /><span>读取当前文档上下文</span></div>
              <div className="ai-thinking-lines"><span /><span /><span /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ToolCallCard({ tool }: { tool: EditorToolCall }) {
  const [open, setOpen] = useState(false)
  return <div className={`tool-call-card ${open ? 'open' : ''}`}><button onClick={() => setOpen((value) => !value)}><span className="tool-status"><Check size={10} /></span><code>{tool.name}</code><span>{tool.duration_ms}ms</span><ChevronDown size={12} /></button><div className="tool-result-summary">{tool.result_summary}</div>{open && <div className="tool-call-detail"><span>入参</span><pre>{JSON.stringify(tool.args, null, 2)}</pre><span>状态</span><strong>{tool.status}</strong></div>}</div>
}

function HistoryPanel({ revisions, loading, onRestore }: { revisions: EditorRevision[]; loading: boolean; onRestore: (revision: EditorRevision) => void }) {
  return <div className="history-panel"><div className="history-intro"><span className="panel-kicker">VERSION HISTORY</span><h3>版本时间线</h3><p>每次手动保存、AI 插入与版本恢复都会生成快照。</p></div>{loading ? <div className="history-loading"><Loader2 size={18} className="spin" />加载版本…</div> : revisions.map((revision, index) => <div className="history-item" key={revision.id}><div className="history-line"><span className={index === 0 ? 'current' : ''} />{index < revisions.length - 1 && <i />}</div><div className="history-card"><div><strong>{revision.label}</strong>{index === 0 && <span className="current-version-tag">当前</span>}<small>{revision.author} · {relativeTime(revision.created_at)} · v{revision.version}</small></div><p>{revision.excerpt}</p><div><span>{revision.word_count} 字</span>{index !== 0 && <button onClick={() => onRestore(revision)}><RotateCcw size={12} />恢复此版本</button>}</div></div></div>)}</div>
}



