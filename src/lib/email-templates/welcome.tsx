import * as React from 'react'
import {
  Body, Container, Head, Heading, Html, Preview, Section, Text, Button, Hr, Link,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  username?: string
  appUrl?: string
}

const APP_URL = 'https://www.mhngpt.xyz'

const Email = ({ name, username, appUrl = APP_URL }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>স্বাগতম MHN GPT-তে! আপনার AI সহকারী প্রস্তুত।</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={brand}>MHN GPT</Heading>
        </Section>

        <Section style={card}>
          <Heading style={h1}>স্বাগতম{name ? `, ${name}` : ''}! 🎉</Heading>
          <Text style={p}>
            আপনার MHN GPT অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। এখন থেকে আপনি বাংলা ও ইংরেজিতে
            স্মার্ট AI সহকারীর সাথে কথা বলতে পারবেন — যেকোনো সময়, যেকোনো বিষয়ে।
          </Text>

          {username && (
            <Text style={pSmall}>
              আপনার ইউজারনেম: <strong style={mono}>@{username}</strong>
            </Text>
          )}

          <Section style={{ textAlign: 'center', marginTop: 28 }}>
            <Button href={appUrl} style={btn}>চ্যাট শুরু করুন</Button>
          </Section>

          <Hr style={hr} />

          <Heading style={h2}>আপনি যা করতে পারেন</Heading>
          <Text style={li}>💬 যেকোনো প্রশ্ন করুন — বাংলা/ইংরেজি/হিন্দি</Text>
          <Text style={li}>🎨 বিভিন্ন AI mode — Code, Study, Creative, Translation</Text>
          <Text style={li}>📚 PRO mode-এ আনলিমিটেড অ্যাক্সেস</Text>
          <Text style={li}>🔔 নতুন ফিচারের নোটিফিকেশন সরাসরি ইমেইলে</Text>
        </Section>

        <Section style={footer}>
          <Text style={footerText}>
            <Link href={appUrl} style={footerLink}>www.mhngpt.xyz</Link> • Made with care
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `স্বাগতম MHN GPT-তে${d?.name ? `, ${d.name}` : ''}!`,
  displayName: 'Welcome Email',
  previewData: { name: 'Mahendro', username: 'mahendro' },
} satisfies TemplateEntry

// Styles — keep Body bg white per email convention; inner card is dark/neon brand
const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', margin: 0, padding: 0 }
const container: React.CSSProperties = { maxWidth: 560, margin: '0 auto', padding: '32px 16px' }
const header: React.CSSProperties = { textAlign: 'center', paddingBottom: 16 }
const brand: React.CSSProperties = { fontSize: 22, fontWeight: 800, letterSpacing: -0.3, background: 'linear-gradient(90deg,#7c3aed,#06b6d4)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }
const card: React.CSSProperties = { background: '#0b0f1a', borderRadius: 20, padding: '28px 24px', color: '#e6e9f2' }
const h1: React.CSSProperties = { fontSize: 24, fontWeight: 800, color: '#ffffff', margin: '0 0 12px' }
const h2: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: '#c7d2fe', margin: '20px 0 10px' }
const p: React.CSSProperties = { fontSize: 15, lineHeight: 1.6, color: '#cbd5e1', margin: '0 0 12px' }
const pSmall: React.CSSProperties = { fontSize: 13, color: '#94a3b8', margin: '8px 0 0' }
const mono: React.CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#a78bfa' }
const li: React.CSSProperties = { fontSize: 14, lineHeight: 1.7, color: '#cbd5e1', margin: '4px 0' }
const btn: React.CSSProperties = { background: 'linear-gradient(90deg,#7c3aed,#06b6d4)', color: '#ffffff', padding: '12px 28px', borderRadius: 12, fontSize: 14, fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const hr: React.CSSProperties = { borderColor: '#1e293b', margin: '24px 0' }
const footer: React.CSSProperties = { textAlign: 'center', paddingTop: 18 }
const footerText: React.CSSProperties = { fontSize: 12, color: '#94a3b8', margin: 0 }
const footerLink: React.CSSProperties = { color: '#7c3aed', textDecoration: 'none' }
