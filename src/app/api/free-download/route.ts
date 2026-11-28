import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
const H = { 'Cache-Control': 'no-store' }

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const file: string = body.file ?? ''
  if (file !== 'vol1' && file !== 'vol2') {
    return NextResponse.json({ error: 'not found' }, { status: 404, headers: H })
  }
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const n = file.replace('vol', '')
  const { data, error } = await sb.storage.from('downloads').createSignedUrl(`${file}.pdf`, 600, { download: `MTHR-The-Golden-Season-Volume-${n}.pdf` })
  if (error || !data) return NextResponse.json({ error: 'file unavailable. please try again.' }, { status: 500, headers: H })
  return NextResponse.json({ url: data.signedUrl }, { headers: H })
}
