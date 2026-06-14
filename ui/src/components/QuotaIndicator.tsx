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
  const color = pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-yellow-400' : 'bg-green-500'

  return (
    <div className="flex items-center gap-2" title={`Quota: ${quota.used} / ${quota.limit} units`}>
      <span className="text-xs text-gray-500 hidden sm:block">
        {quota.used.toLocaleString()} / {quota.limit.toLocaleString()}
      </span>
      <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
