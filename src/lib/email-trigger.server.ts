import * as React from 'react'
import { render } from '@react-email/components'
import { createClient } from '@supabase/supabase-js'
import { template as welcomeTemplate } from './email-templates/welcome'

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

export async function sendWelcomeEmail(args: { email: string; name: string; username: string }) {
  const supabase = getAdmin()
  const to = args.email.toLowerCase()

  // Check suppression
  const { data: suppressed } = await supabase
    .from('suppressed_emails').select('id').eq('email', to).maybeSingle()
  if (suppressed) return

  // Get or create unsubscribe token
  let token: string
  const { data: existing } = await supabase
    .from('email_unsubscribe_tokens')
    .select('token, used_at').eq('email', to).maybeSingle()
  if (existing?.used_at) return
  if (existing) token = existing.token
  else {
    token = generateToken()
    await supabase.from('email_unsubscribe_tokens')
      .upsert({ token, email: to }, { onConflict: 'email', ignoreDuplicates: true })
    const { data: stored } = await supabase.from('email_unsubscribe_tokens')
      .select('token').eq('email', to).maybeSingle()
    token = stored?.token ?? token
  }

  const element = React.createElement(welcomeTemplate.component, {
    name: args.name,
    username: args.username,
    appUrl: 'https://www.mhngpt.xyz',
  })
  const html = await render(element)
  const text = await render(element, { plainText: true })
  const subject =
    typeof welcomeTemplate.subject === 'function'
      ? welcomeTemplate.subject({ name: args.name })
      : welcomeTemplate.subject

  const messageId = crypto.randomUUID()
  await supabase.from('email_send_log').insert({
    message_id: messageId,
    template_name: 'welcome',
    recipient_email: to,
    status: 'pending',
  })

  const { error } = await supabase.rpc('enqueue_email', {
    queue_name: 'transactional_emails',
    payload: {
      message_id: messageId,
      to,
      from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
      sender_domain: SENDER_DOMAIN,
      subject,
      html,
      text,
      purpose: 'transactional',
      label: 'welcome',
      idempotency_key: `welcome-${to}`,
      unsubscribe_token: token,
      queued_at: new Date().toISOString(),
    },
  })

  if (error) {
    await supabase.from('email_send_log').insert({
      message_id: messageId,
      template_name: 'welcome',
      recipient_email: to,
      status: 'failed',
      error_message: error.message,
    })
  }
}
