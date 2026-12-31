import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { notify, useSwap } from '../store'
import { usePresence } from './usePresence'

/** One short message at a time. */
export function Notice() {
  const notice = useSwap((s) => s.notice)
  const { mounted, closing } = usePresence(!!notice)
  // What it said, while it leaves.
  const [said, setSaid] = useState(notice)
  if (notice && notice !== said) setSaid(notice)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(null), 4000 + notice.length * 50)
    return () => clearTimeout(timer)
  }, [notice])
  return (
    <div className="notice" role="status">
      {mounted && <p key={said} data-closing={closing}>{said}<button type="button" aria-label="Dismiss" onClick={() => notify(null)}><X /></button></p>}
    </div>
  )
}
