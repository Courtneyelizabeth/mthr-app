'use client'
import { track } from '@vercel/analytics'
import { useState } from 'react'

export default function FreeDownloadButton({ file, label }: { file: string; label: string }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <span className="inline-flex flex-col items-start">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true); setErr('')
          try {
            track('pdf_download', { file })
            const r = await fetch('/api/free-download', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file }) })
            const j = await r.json()
            if (j.url) window.location.href = j.url
            else setErr(j.error || 'something went wrong. please try again.')
          } catch { setErr('something went wrong. please try again.') }
          setBusy(false)
        }}
        className="px-6 py-3 border border-mthr-black text-mthr-black text-[10px] tracking-[0.14em] uppercase rounded-full hover:bg-mthr-black hover:text-white transition-colors disabled:opacity-40"
      >
        {busy ? '...' : label}
      </button>
      {err && <span className="text-[11px] text-mthr-mid mt-2">{err}</span>}
    </span>
  )
}
