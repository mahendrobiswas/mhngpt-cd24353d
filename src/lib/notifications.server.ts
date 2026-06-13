import * as React from 'react'
import { render } from '@react-email/components'
import { createClient } from '@supabase/supabase-js'
import { template as broadcastTemplate } from './email-templates/notification-broadcast'

const SITE_NAME = 'mhngpt'
const SENDER_DOMAIN = 'notify.www.mhngpt.xyz'
const FROM_DOMAIN = 'www.mhngpt.xyz'

function generateToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function getAdmin() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Server config missing')
  return createClient(url, key)
}

interface BroadcastArgs {
  notificationId: string
  title: string
  body: string
}

/**
 * Broadcast a notification email to every non-suppressed user.
 * Renders the template once (generic, no per-recipient name) and enqueues per recipient.
 */
export async function broadcastNotificationEmail(args: BroadcastArgs): Promise<number> {
  const supabase = getAdmin()

  // 1) Render template once
  const element = React.createElement(broadcastTemplate.component, {
    title: args.title,
    body: args.body,
    appUrl: 'https://www.mhngpt.xyz',
  })
  const html = await render(element)
  const text = await render(element, { plainText: true })
  const subject =
    typeof broadcastTemplate.subject === 'function'
      ? broadcastTemplate.subject({ title: args.title })
      : broadcastTemplate.subject

  // 2) Fetch all profile emails
  const { data: profiles, error: profilesErr } = await supabase
    .from('profiles')
    .select('id, email')
    .not('email', 'is', null)
  if (profilesErr) throw new Error(profilesErr.message)

  // 3) Fetch suppression list
  const { data: suppressed } = await supabase.from('suppressed_emails').select('email')
  const suppressedSet = new Set((suppressed ?? []).map((s) => s.email.toLowerCase()))

  let sentCount = 0

  // Process in small batches to keep within request budget
  const recipients = (profiles ?? [])
    .map((p) => ({ ...p, email: (p.email ?? '').toLowerCase() }))
    .filter((p) => p.email && !suppressedSet.has(p.email))

  for (const r of recipients) {
    try {
      // Ensure unsubscribe token
      let token: string
      const { data: existing } = await supabase
        .from('email_unsubscribe_tokens')
        .select('token, used_at')
        .eq('email', r.email)
        .maybeSingle()

      if (existing && !existing.used_at) {
        token = existing.token
      } else if (!existing) {
        token = generateToken()
        await supabase
          .from('email_unsubscribe_tokens')
          .upsert({ token, email: r.email }, { onConflict: 'email', ignoreDuplicates: true })
        const { data: stored } = await supabase
          .from('email_unsubscribe_tokens')
          .select('token')
          .eq('email', r.email)
          .maybeSingle()
        token = stored?.token ?? token
      } else {
        // Token used = unsubscribed (safety)
        continue
      }

      const messageId = crypto.randomUUID()
      await supabase.from('email_send_log').insert({
        message_id: messageId,
        template_name: 'notification-broadcast',
        recipient_email: r.email,
        status: 'pending',
        metadata: { notification_id: args.notificationId },
      })

      const { error: enqErr } = await supabase.rpc('enqueue_email', {
        queue_name: 'transactional_emails',
        payload: {
          message_id: messageId,
          to: r.email,
          from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
          sender_domain: SENDER_DOMAIN,
          subject,
          html,
          text,
          purpose: 'transactional',
          label: 'notification-broadcast',
          idempotency_key: `notif-${args.notificationId}-${r.id}`,
          unsubscribe_token: token,
          queued_at: new Date().toISOString(),
        },
      })

      if (enqErr) {
        await supabase.from('email_send_log').insert({
          message_id: messageId,
          template_name: 'notification-broadcast',
          recipient_email: r.email,
          status: 'failed',
          error_message: enqErr.message,
        })
        continue
      }
      sentCount++
    } catch (e) {
      console.warn('broadcast: skipped recipient', e)
    }
  }

  // Update notification row with email stats
  await supabase
    .from('notifications')
    .update({ email_sent_at: new Date().toISOString(), email_sent_count: sentCount })
    .eq('id', args.notificationId)

  return sentCount
}
