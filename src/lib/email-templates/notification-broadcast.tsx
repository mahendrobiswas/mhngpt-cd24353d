import * as React from 'react'
import {
  Body, Container, Head, Heading, Html, Preview, Section, Text, Button, Hr, Link,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  title?: string
  body?: string
  recipientName?: string
  appUrl?: string
}

const APP_URL = 'https://www.mhngpt.xyz'

const Email = ({ title = 'নতুন আপডেট', body = '', recipientName, appUrl = APP_URL }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{title}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={brand}>MHN GPT</Heading>
          <Text style={tag}>📢 ANNOUNCEMENT</Text>
        </Section>

        <Section style={card}>
          <Heading style={h1}>{title}</Heading>
          {recipientName && <Text style={pSmall}>প্রিয় {recipientName},</Text>}
          {body.split(/\n+/).filter(Boolean).map((para, i) => (
            <Text key={i} style={p}>{para}</Text>
          ))}

          <Section style={{ textAlign: 'center', marginTop: 24 }}>
            <Button href={appUrl} style={btn}>অ্যাপ-এ যান</Button>
          </Section>

          <Hr style={hr} />
          <Text style={footerSmall}>
            এই বার্তাটি MHN GPT অ্যাডমিন দ্বারা পাঠানো হয়েছে। ভবিষ্যতে এমন email
            পেতে না চাইলে নিচের unsubscribe লিংকে ক্লিক করুন।
          </Text>
        </Section>

        <Section style={footer}>
          <Text style={footerText}>
            <Link href={appUrl} style={footerLink}>www.mhngpt.xyz</Link>
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => d?.title ? `📢 ${d.title}` : '📢 MHN GPT থেকে নতুন আপডেট',
  displayName: 'Notification Broadcast',
  previewData: {
    title: 'নতুন AI mode এসেছে!',
    body: 'আজ থেকে Translation mode চালু হলো। বাংলা থেকে যেকোনো ভাষায় অনুবাদ করুন।',
    recipientName: 'Mahendro',
  },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', margin: 0, padding: 0 }
const container: React.CSSProperties = { maxWidth: 560, margin: '0 auto', padding: '32px 16px' }
const header: React.CSSProperties = { textAlign: 'center', paddingBottom: 16 }
const brand: React.CSSProperties = { fontSize: 22, fontWeight: 800, background: 'linear-gradient(90deg,#7c3aed,#06b6d4)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }
const tag: React.CSSProperties = { fontSize: 10, fontWeight: 700, letterSpacing: 2, color: '#a78bfa', margin: '4px 0 0' }
const card: React.CSSProperties = { background: '#0b0f1a', borderRadius: 20, padding: '28px 24px', color: '#e6e9f2' }
const h1: React.CSSProperties = { fontSize: 22, fontWeight: 800, color: '#ffffff', margin: '0 0 14px' }
const p: React.CSSProperties = { fontSize: 15, lineHeight: 1.65, color: '#cbd5e1', margin: '0 0 12px' }
const pSmall: React.CSSProperties = { fontSize: 13, color: '#94a3b8', margin: '0 0 12px' }
const btn: React.CSSProperties = { background: 'linear-gradient(90deg,#7c3aed,#06b6d4)', color: '#ffffff', padding: '12px 28px', borderRadius: 12, fontSize: 14, fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const hr: React.CSSProperties = { borderColor: '#1e293b', margin: '20px 0' }
const footerSmall: React.CSSProperties = { fontSize: 11, color: '#64748b', lineHeight: 1.5, margin: 0 }
const footer: React.CSSProperties = { textAlign: 'center', paddingTop: 16 }
const footerText: React.CSSProperties = { fontSize: 12, color: '#94a3b8', margin: 0 }
const footerLink: React.CSSProperties = { color: '#7c3aed', textDecoration: 'none' }
