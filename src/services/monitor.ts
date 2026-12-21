import { useEffect } from 'react'
import { useStudio } from '../store/useStudio'
import { MONITORED_ADAPTERS } from './adapters'

// No model prompt is submitted. Only the local quota endpoints are requested.
export function useQuotaMonitor() {
  const live = useStudio(s => s.ui.liveMonitor)
  useEffect(() => {
    if (!live) return
    const update = () => {
      const s = useStudio.getState()
      if (!s.ui.liveMonitor) return
      MONITORED_ADAPTERS.filter(kind => s.members.some(m => m.adapter === kind && m.quota.autoRefresh)).forEach(kind => { void s.syncAdapter(kind) })
    }
    update()
    const id = window.setInterval(update, 5 * 60 * 1000)
    return () => window.clearInterval(id)
  }, [live])
}
