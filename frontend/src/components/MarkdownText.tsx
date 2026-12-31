import React, { Children } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function decorateCitations(children: React.ReactNode): React.ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return child.split(/(\[\d+\])/g).map((piece, index) => {
        const match = piece.match(/^\[(\d+)\]$/)
        if (match) return <sup className="citation-ref" title={`引用来源 ${match[1]}`} key={`${piece}-${index}`}>{match[1]}</sup>
        return <React.Fragment key={`text-${index}`}>{piece}</React.Fragment>
      })
    }
    if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
      return React.cloneElement(child, { children: decorateCitations(child.props.children) })
    }
    return child
  })
}

export function MarkdownText({ children }: { children: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        p: ({ children }) => <p>{decorateCitations(children)}</p>,
        li: ({ children }) => <li>{decorateCitations(children)}</li>,
        strong: ({ children }) => <strong>{children}</strong>,
        code: ({ children }) => <code>{children}</code>,
      }}>{children}</ReactMarkdown>
    </div>
  )
}
