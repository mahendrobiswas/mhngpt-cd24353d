import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { MhnLogo } from '@/components/mhn-logo'
import { AuroraBackground } from '@/components/aurora-background'

export const Route = createFileRoute('/unsubscribe')({
  head: () => ({ meta: [{ title: 'Unsubscribe — MHN GPT' }] }),
  component: UnsubscribePage,
})

type State = 'loading' | 'valid' | 'invalid' | 'already' | 'success' | 'error'

function UnsubscribePage() {
  const [state, setState] = useState<State>('loading')
  const [submitting, setSubmitting] = useState(false)
  const token = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('token') : null

  useEffect(() => {
    if (!token) { setState('invalid'); return }
    fetch(`/email/unsubscribe?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.valid) setState('valid')
        else if (d.reason === 'already_unsubscribed') setState('already')
        else setState('invalid')
      })
      .catch(() => setState('error'))
  }, [token])

  const confirm = async () => {
    if (!token) return
    setSubmitting(true)
    try {
      const res = await fetch('/email/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const d = await res.json()
      if (d.success) setState('success')
      else if (d.reason === 'already_unsubscribed') setState('already')
      else setState('error')
    } catch { setState('error') }
    finally { setSubmitting(false) }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4">
      <AuroraBackground />
      <div className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-8 text-center">
        <div className="flex justify-center"><MhnLogo size={48} /></div>
        <h1 className="font-display mt-4 text-2xl font-bold text-neon-gradient">Email Unsubscribe</h1>

        {state === 'loading' && <p className="mt-4 text-sm text-muted-foreground">যাচাই হচ্ছে…</p>}

        {state === 'valid' && (
          <>
            <p className="mt-4 text-sm text-muted-foreground">আপনি কি নিশ্চিত যে আর কোনো email পেতে চান না MHN GPT থেকে?</p>
            <button onClick={confirm} disabled={submitting}
              className="mt-6 w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {submitting ? 'প্রসেস হচ্ছে…' : 'হ্যাঁ, unsubscribe করুন'}
            </button>
          </>
        )}

        {state === 'success' && (
          <p className="mt-4 text-sm text-emerald-300">✓ আপনি সফলভাবে unsubscribe হয়েছেন। আর কোনো email পাবেন না।</p>
        )}
        {state === 'already' && (
          <p className="mt-4 text-sm text-amber-300">আপনি ইতিমধ্যে unsubscribe হয়ে আছেন।</p>
        )}
        {state === 'invalid' && (
          <p className="mt-4 text-sm text-destructive">এই লিংকটি অবৈধ বা মেয়াদ শেষ হয়েছে।</p>
        )}
        {state === 'error' && (
          <p className="mt-4 text-sm text-destructive">কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।</p>
        )}
      </div>
    </div>
  )
}
