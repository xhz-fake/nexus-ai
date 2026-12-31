import React, { useEffect } from 'react'
import { X } from 'lucide-react'

export function Modal({ open, title, description, children, onClose, width = 560 }: { open: boolean; title: string; description?: string; children: React.ReactNode; onClose: () => void; width?: number }) {
  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal-card" style={{ maxWidth: width }}>
        <div className="modal-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" onClick={onClose} aria-label="关闭"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  )
}
