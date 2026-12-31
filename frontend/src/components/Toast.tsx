import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, Info, XCircle } from 'lucide-react'

type ToastItem = { id: number; message: string; type: 'success' | 'info' | 'error' }
type ToastContextValue = { notify: (message: string, type?: ToastItem['type']) => void }
const ToastContext = createContext<ToastContextValue>({ notify: () => undefined })

export function useToast() { return useContext(ToastContext) }

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const notify = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random()
    setItems((current) => [...current, { id, message, type }])
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 3200)
  }, [])
  const value = useMemo(() => ({ notify }), [notify])
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {items.map((item) => (
          <div className={`toast toast-${item.type}`} key={item.id}>
            {item.type === 'success' ? <CheckCircle2 size={18} /> : item.type === 'error' ? <XCircle size={18} /> : <Info size={18} />}
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
