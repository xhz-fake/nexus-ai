import React, { useMemo, useState } from 'react'
import { ArrowRight, Search, Sparkles } from 'lucide-react'
import { promptCategories, promptPresets, type PromptAction } from '../data/promptPresets'
import { Icon } from './Icon'

export function PromptLibrary({ onUse }: { onUse: (prompt: string, action: PromptAction) => void }) {
  const [category, setCategory] = useState<(typeof promptCategories)[number]>('全部')
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => promptPresets.filter((preset) => {
    const categoryMatch = category === '全部' || preset.category === category
    const queryMatch = !query.trim() || `${preset.title}${preset.description}${preset.prompt}`.toLowerCase().includes(query.trim().toLowerCase())
    return categoryMatch && queryMatch
  }), [category, query])

  return (
    <div className="prompt-library">
      <div className="prompt-library-intro">
        <div className="prompt-library-icon"><Sparkles size={18} /></div>
        <div><span className="panel-kicker">PROMPT STUDIO</span><h3>提示词库</h3><p>选择一个模板填入输入框，可继续修改后发送。</p></div>
        <span className="prompt-count">{promptPresets.length}</span>
      </div>
      <div className="prompt-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索提示词…" /></div>
      <div className="prompt-categories">{promptCategories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
      <div className="prompt-grid">
        {filtered.map((preset) => (
          <button className={`prompt-card prompt-${preset.tone}`} key={preset.id} onClick={() => onUse(preset.prompt, preset.action)}>
            <div className="prompt-card-top"><span className="prompt-card-icon"><Icon name={preset.icon} size={15} /></span><span className="prompt-card-category">{preset.category}</span></div>
            <strong>{preset.title}</strong>
            <p>{preset.description}</p>
            <span className="prompt-card-use">使用 Prompt <ArrowRight size={12} /></span>
          </button>
        ))}
      </div>
      {filtered.length === 0 && <div className="prompt-empty">没有找到匹配的提示词</div>}
      <div className="prompt-note"><Sparkles size={12} /><span>提示词只会填入当前输入框，不会自动发送请求。</span></div>
    </div>
  )
}
