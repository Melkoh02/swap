import { useEffect, useState } from 'react'
/** Whether the device asks for less movement. Everything then happens at once. */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Keeps something on the page a moment longer, so it can leave as smoothly as it came. */
export function usePresence(open: boolean, ms = 140) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    if (open || !mounted) return
    const timer = setTimeout(() => setMounted(false), calm() ? 0 : ms)
    return () => clearTimeout(timer)
  }, [open, mounted, ms])
  return { mounted: open || mounted, closing: !open && mounted }
}
