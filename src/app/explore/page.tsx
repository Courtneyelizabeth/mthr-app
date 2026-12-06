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
      category, status, created_at, quarter_featured, moods,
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
      category, status, created_at, quarter_featured, moods,
      profiles:photographer_id (id, full_name, username, avatar_url, instagram)
    `)
    .eq('submission_type', 'app')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(300)

  const featuredList: any[] = submissions ?? []
  const approvedList: any[] = approvedData ?? []

  // 1) first 15 spots: featured photos, always
  const top: any[] = featuredList.slice(0, 15)
  const placed = new Set(top.map((s: any) => s.id))

  // 2) next: newest 50 photos from the last 5 days (featured or approved)
  const cutoff = Date.now() - 5 * 24 * 60 * 60 * 1000
  const fresh: any[] = [...featuredList, ...approvedList]
    .filter((s: any) => !placed.has(s.id) && new Date(s.created_at).getTime() >= cutoff)
    .sort((x: any, y: any) => new Date(y.created_at).getTime() - new Date(x.created_at).getTime())
    .slice(0, 50)
  fresh.forEach((s: any) => placed.add(s.id))

  // 3) then the rest: featured, with approved speckled in 1 per 4
  const restFeatured = featuredList.filter((s: any) => !placed.has(s.id))
  const restApproved = approvedList.filter((s: any) => !placed.has(s.id))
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
