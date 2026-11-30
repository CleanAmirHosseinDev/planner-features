import type { ReactNode } from 'react'

export function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <label className="f">
      <span className="fl">
        <span>{label}</span>
        {children}
      </span>
      {help && <span className="help">{help}</span>}
    </label>
  )
}

export function Help({ text }: { text: string }) {
  return <span className="help">{text}</span>
}
