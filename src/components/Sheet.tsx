import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'

/** A sheet on <dialog>: a fixed title, a part that scrolls, and an optional fixed foot. */
export function Sheet({ title, foot, onClose, children }: { title: string; foot?: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal() }, [])
  return (
    <dialog className="sheet" ref={dialog} aria-labelledby="sheet-title" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className="sheet-body">
        <header>
          <h2 className="name" id="sheet-title">{title}</h2>
          <button className="round" type="button" aria-label="Close" onClick={() => dialog.current!.close()}><Icon name="close" /></button>
        </header>
        <div className="sheet-scroll">{children}</div>
        {foot}
      </div>
    </dialog>
  )
}
