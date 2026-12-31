import React from 'react'
import { ChevronRight } from 'lucide-react'

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="page-header">
      <div className="page-header-copy">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  )
}

export function Breadcrumbs({ items }: { items: string[] }) {
  return (
    <div className="breadcrumbs">
      {items.map((item, index) => (
        <React.Fragment key={item}>
          {index > 0 && <ChevronRight size={13} />}
          <span className={index === items.length - 1 ? 'current' : ''}>{item}</span>
        </React.Fragment>
      ))}
    </div>
  )
}
