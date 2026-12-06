import { createClient } from '@/lib/supabase/server'
import TopNav from '@/components/layout/TopNav'
import Footer from '@/components/layout/Footer'
import ExploreClient from './ExploreClient'
import Link from 'next/link'

export const revalidate = 60

export default async function ExplorePage() {
  const supabase = createClient()

  const { data: submissions } = await (supabase as any)
    .from('submissions')
    .select(`
      id, title, location_name, location_country, location_state,
      subjects, instagram_handle, cover_image, images,
      category, status, created_at, approved_at, quarter_featured, moods,
      profiles:photographer_id (id, full_name, username, avatar_url, instagram)
    `)
    .eq('submission_type', 'app')
    .eq('status', 'featured')
    .order('quarter_featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000)

  // Approved images, speckled in 1 per 4 featured
  const { data: approvedData } = await (supabase as any)
    .from('submissions')
    .select(`
      id, title, location_name, location_country, location_state,
      subjects, instagram_handle, cover_image, images,
      category, status, created_at, approved_at, quarter_featured, moods,
      profiles:photographer_id (id, full_name, username, avatar_url, instagram)
    `)
    .eq('submission_type', 'app')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(300)

  const featuredList: any[] = submissions ?? []
  const approvedList: any[] = approvedData ?? []

  // newest approved/featured in the last 5 days go on top, featured first, newest approval first
  const when = (s: any) => new Date(s.approved_at ?? s.created_at).getTime()
  const cutoff = Date.now() - 5 * 24 * 60 * 60 * 1000
  const fresh: any[] = [...featuredList, ...approvedList]
    .filter((s: any) => when(s) >= cutoff)
    .sort((x: any, y: any) => (Number(y.status === 'featured') - Number(x.status === 'featured')) || (when(y) - when(x)))
    .slice(0, 50)
  const placed = new Set(fresh.map((s: any) => s.id))
  const top: any[] = []

  // 3) then the rest: featured, with approved speckled in 1 per 4
  // reshuffle the rest once a day (same order all day, new order tomorrow)
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Denver' })
  let seed = 0
  for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const shuffle = (arr: any[]) => {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const restFeatured = shuffle(featuredList.filter((s: any) => !placed.has(s.id)))
  const restApproved = shuffle(approvedList.filter((s: any) => !placed.has(s.id)))
  const allSubmissions: any[] = [...top, ...fresh]
  let ai = 0
  restFeatured.forEach((s: any, i: number) => {
    allSubmissions.push(s)
    if ((i + 1) % 4 === 0 && ai < restApproved.length) allSubmissions.push(restApproved[ai++])
  })
  allSubmissions.push(...restApproved.slice(ai))

  // Get unique states for location filter
  const { data: locationData } = await supabase
    .from('submissions')
    .select('location_state, location_country, location_name')
    .in('status', ['approved', 'featured'])
    .eq('submission_type', 'app')
    .not('location_state', 'is', null)
    .not('location_name', 'is', null)

  const states = Array.from(new Set((locationData ?? [] as any[])
    .filter((s: any) => {
      if (!s.location_name || s.location_name.trim() === '') return false
      const wordCount = s.location_name.trim().split(/\s+/).filter(Boolean).length
      return wordCount >= 2
    })
    .map((s: any) => s.location_state)
    .filter(Boolean)
  )).sort() as string[]

  const { data: photographers } = await supabase
    .from('profiles')
    .select('id, full_name, username, location, avatar_url, instagram, submission_count, is_featured')
    .eq('is_featured', true)
    .order('created_at', { ascending: false })
    .limit(3)

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F2EE]">
      <TopNav />
      <main className="flex-1">

        {/* ── EXPLORE FEED ── */}
        <ExploreClient
          submissions={allSubmissions}
          photographers={photographers ?? []}
          states={states ?? []}
        />

      </main>
      <Footer />
    </div>
  )
}
