import { useEffect, useRef } from 'react'

export default function ScanDialog({ titleId, className, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog.open) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
  }, [])

  return (
    <dialog ref={ref} className={className} aria-modal="true" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      {children}
    </dialog>
  )
}
