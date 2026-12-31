import React, { useState } from 'react'
import { ArrowRight, Check, Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { BrandMark } from '../components/BrandMark'
import { login } from '../api'
import type { User } from '../types'

export function LoginPage({ onSuccess }: { onSuccess: (token: string, user: User) => void }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('123456')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError('')
    try {
      const response = await login(username.trim(), password)
      localStorage.setItem('nexus_token', response.access_token)
      localStorage.setItem('nexus_user', JSON.stringify(response.user))
      onSuccess(response.access_token, response.user)
    } catch (err) { setError(err instanceof Error ? err.message : '登录失败') }
    finally { setLoading(false) }
  }
  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="login-grid" /><div className="login-glow glow-one" /><div className="login-glow glow-two" />
        <div className="login-visual-top"><div className="login-brand"><BrandMark size={40} /><div><strong>NEXUS <span>AI</span></strong><small>企业知识引擎</small></div></div><span className="login-version"><i />v1.0 · 企业版</span></div>
        <div className="login-hero">
          <div className="login-kicker"><Sparkles size={14} /> KNOWLEDGE, ORCHESTRATED</div>
          <h1>让企业知识<br /><span>成为可信答案。</span></h1>
          <p>统一接入多源文档，用混合检索、Agentic RAG 与量化评测，让每一次回答都有依据、可追踪、持续进化。</p>
          <div className="login-proof"><div><strong>96.8%</strong><span>引用可溯源率</span></div><div><strong>85.6%</strong><span>Context Recall</span></div><div><strong>1.8s</strong><span>P95 首字响应</span></div></div>
        </div>
        <div className="knowledge-orbit" aria-hidden="true">
          <div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-core"><BrandMark size={50} /></div>
          <div className="orbit-node node-one"><span>PDF</span></div><div className="orbit-node node-two"><span>DOCX</span></div><div className="orbit-node node-three"><span>IMG</span></div><div className="orbit-node node-four"><span>API</span></div>
          <div className="orbit-pulse pulse-one" /><div className="orbit-pulse pulse-two" />
        </div>
        <div className="login-visual-bottom"><span><ShieldCheck size={15} />企业级权限隔离</span><span><Check size={15} />私有化部署就绪</span><span><Check size={15} />完整审计追踪</span></div>
      </section>
      <section className="login-form-side">
        <div className="login-form-wrap">
          <div className="mobile-login-brand"><BrandMark size={36} /><strong>NEXUS AI</strong></div>
          <div className="login-form-head"><span className="login-form-eyebrow">WELCOME BACK</span><h2>登录知识工作台</h2><p>使用企业账号继续。所有问答与操作均会记录在审计日志中。</p></div>
          <form onSubmit={submit} className="login-form">
            <label>账号<div className="field-with-icon"><UserRound size={18} /><input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="请输入企业账号" autoComplete="username" /></div></label>
            <label>密码<div className="field-with-icon"><LockKeyhole size={18} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="请输入密码" autoComplete="current-password" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label="切换密码可见性">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
            <div className="login-options"><label className="checkbox-label"><input type="checkbox" defaultChecked /><span>保持登录</span></label><button type="button" className="text-button">忘记密码？</button></div>
            {error && <div className="login-error">{error}</div>}
            <button className="login-submit" disabled={loading}>{loading ? <span className="button-spinner" /> : <><span>进入工作台</span><ArrowRight size={18} /></>}</button>
          </form>
          <div className="demo-accounts">
            <div className="demo-title"><span>演示账号</span><i /></div>
            <button onClick={() => { setUsername('admin'); setPassword('123456') }}><span className="demo-avatar admin">林</span><span><strong>管理员工作台</strong><small>admin / 123456</small></span>{username === 'admin' && <Check size={16} />}</button>
            <button onClick={() => { setUsername('zhangsan'); setPassword('123456') }}><span className="demo-avatar member">张</span><span><strong>成员体验账号</strong><small>zhangsan / 123456</small></span>{username === 'zhangsan' && <Check size={16} />}</button>
          </div>
          <div className="login-security"><KeyRound size={15} />加密会话 · 最小权限访问 · SOC 2 审计就绪</div>
        </div>
        <div className="login-footer"><span>© 2026 知枢科技</span><span>隐私政策 · 服务条款 · 联系支持</span></div>
      </section>
    </div>
  )
}
