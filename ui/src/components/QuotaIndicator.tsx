import { useEffect, useState } from 'react'
import { getQuotaStatus, type QuotaStatus } from '../api/youtube'

export default function QuotaIndicator() {
  const [quota, setQuota] = useState<QuotaStatus | null>(null)

  useEffect(() => {
    getQuotaStatus()
      .then(setQuota)
      .catch(() => {})
  }, [])

  if (!quota) return null

  const pct = Math.min((quota.used / quota.limit) * 100, 100)
  const color = pct >= 90 ? 'bg-danger' : pct >= 70 ? 'bg-warn' : 'bg-accent shadow-[0_0_8px_rgb(141_185_240/0.8)]'

  return (
    <div className="flex items-center gap-2" title={`Quota: ${quota.used} / ${quota.limit} units`}>
      <span className="font-mono text-[11px] text-ink-3 hidden sm:block">
        {quota.used.toLocaleString()} / {quota.limit.toLocaleString()}
      </span>
      <div className="w-20 h-1.5 bg-line rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
