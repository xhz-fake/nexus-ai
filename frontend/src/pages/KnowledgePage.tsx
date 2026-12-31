import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Database, Files, Filter, FolderPlus, Layers3, Plus, Search, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react'
import { api, formatNumber } from '../api'
import type { KB } from '../types'
import { PageHeader } from '../components/PageHeader'
import { KnowledgeCard } from '../components/KnowledgeCard'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { Icon } from '../components/Icon'

const categories = ['全部', '产品研发', '客户服务', '组织与人才', '风险合规', '品牌市场', '项目管理']

export function KnowledgePage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const [items, setItems] = useState<KB[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('全部')
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', category: '通用知识', visibility: 'organization', color: '#3767f5', icon: 'boxes' })
  const load = async () => { setLoading(true); try { setItems(await api.get<KB[]>('/knowledge-bases')) } finally { setLoading(false) } }
  useEffect(() => { load() }, [])
  const filtered = useMemo(() => items.filter((item) => (category === '全部' || item.category === category) && (!query || `${item.name}${item.description}${item.category}`.toLowerCase().includes(query.toLowerCase()))), [items, category, query])
  const totalDocs = items.reduce((sum, item) => sum + item.document_count, 0)
  const totalChunks = items.reduce((sum, item) => sum + item.chunk_count, 0)
  const restricted = items.filter((item) => item.visibility === 'restricted').length
  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setCreating(true)
    try {
      const kb = await api.post<KB>('/knowledge-bases', form)
      notify('知识库已创建，可以开始上传文档')
      setModalOpen(false); setForm({ name: '', description: '', category: '通用知识', visibility: 'organization', color: '#3767f5', icon: 'boxes' })
      navigate(`/knowledge/${kb.id}`)
    } catch (error) { notify(error instanceof Error ? error.message : '创建失败', 'error') }
    finally { setCreating(false) }
  }
  return (
    <div className="page knowledge-page">
      <PageHeader eyebrow={<><span className="live-dot" />KNOWLEDGE FOUNDATION</>} title="企业知识空间" description="统一管理多源文档、切分策略、向量索引与访问权限，为每一次可信回答建立事实基础。" actions={<><button className="button secondary"><SlidersHorizontal size={15} />索引设置</button><button className="button primary" onClick={() => setModalOpen(true)}><Plus size={16} />新建知识库</button></>} />
      <section className="knowledge-overview panel">
        <div className="knowledge-overview-copy"><span className="panel-kicker">KNOWLEDGE AT A GLANCE</span><h2>6 个知识域，持续为企业 AI 提供可信上下文</h2><p>所有知识库均已启用版本化索引和引用回溯，权限策略在下游问答应用中被强制执行。</p><div className="overview-pills"><span><i className="green" />索引服务正常</span><span><i className="blue" />Embedding v4</span><span><i className="purple" />Hybrid + Rerank</span></div></div>
        <div className="knowledge-overview-stats"><div><span className="stat-badge blue"><Database size={17} /></span><strong>{items.length}</strong><small>知识库</small></div><div><span className="stat-badge teal"><Files size={17} /></span><strong>{totalDocs}</strong><small>文档</small></div><div><span className="stat-badge violet"><Layers3 size={17} /></span><strong>{formatNumber(totalChunks)}</strong><small>片段</small></div><div><span className="stat-badge orange"><ShieldCheck size={17} /></span><strong>{restricted}</strong><small>受限空间</small></div></div>
      </section>
      <div className="toolbar-row"><div className="category-tabs">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="toolbar-right"><div className="search-input"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索知识库…" /></div><button className="icon-button bordered"><Filter size={17} /></button></div></div>
      {loading ? <div className="kb-grid">{Array.from({ length: 6 }).map((_, index) => <div className="skeleton kb-skeleton" key={index} />)}</div> : filtered.length ? <div className="kb-grid">{filtered.map((kb) => <KnowledgeCard kb={kb} key={kb.id} onClick={() => navigate(`/knowledge/${kb.id}`)} />)}</div> : <div className="empty-state"><Icon name="library" size={34} /><h3>没有找到匹配的知识库</h3><p>尝试调整分类或搜索关键词。</p></div>}
      <section className="permission-banner"><div className="permission-icon"><Users size={22} /></div><div><strong>权限继承已启用</strong><p>知识库权限会自动同步到挂载的问答应用，成员无法通过检索接口绕过空间隔离。</p></div><button className="button subtle" onClick={() => navigate('/members')}>管理成员权限</button></section>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="新建知识库" description="创建一个独立的知识空间，稍后上传文档并配置检索策略。" width={600}>
        <form className="create-kb-form" onSubmit={create}>
          <div className="form-grid two"><label>知识库名称<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="例如：产品帮助中心" /></label><label>业务分类<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select></label></div>
          <label>描述<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="简要说明这个知识库包含什么内容、服务于哪些团队…" rows={3} /></label>
          <div className="form-grid two"><label>可见范围<select value={form.visibility} onChange={(event) => setForm({ ...form, visibility: event.target.value })}><option value="organization">组织内可见</option><option value="restricted">仅受邀成员</option></select></label><label>标识颜色<div className="color-picker-row">{['#3767f5', '#0ea5a4', '#e77c3e', '#d4a12a', '#d65e8c', '#5276a8'].map((color) => <button type="button" key={color} className={form.color === color ? 'selected' : ''} style={{ background: color }} onClick={() => setForm({ ...form, color })} />)}</div></label></div>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setModalOpen(false)}>取消</button><button className="button primary" disabled={creating}>{creating ? <span className="button-spinner dark" /> : <><FolderPlus size={16} />创建知识库</>}</button></div>
        </form>
      </Modal>
    </div>
  )
}
