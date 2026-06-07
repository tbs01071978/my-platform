import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { supabaseAdmin } from '@/lib/supabase'
import Link from 'next/link'
import type { WebsiteSchema, SocialPost } from '@/types'
import RefreshButton from './RefreshButton'

export const dynamic = 'force-dynamic'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ generating?: string }> }) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const params = await searchParams
  const generating = params.generating === 'true'

  const [{ data: intake }, { data: website }, { data: posts }] = await Promise.all([
    supabaseAdmin.from('intake_forms').select('*').eq('user_id', userId).order('submitted_at', { ascending: false }).limit(1).single(),
    supabaseAdmin.from('websites').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).single(),
    supabaseAdmin.from('social_posts').select('*').eq('user_id', userId).order('scheduled_day', { ascending: true }).limit(30),
  ])

  // No intake form yet — send to onboarding
  if (!intake && !generating) redirect('/onboarding')

  const schema: WebsiteSchema | null = website?.schema ?? null
  const socialPosts: SocialPost[] = (posts ?? []).map((p: Record<string, unknown>) => ({
    day: p.scheduled_day as number,
    platform: p.platform as 'instagram' | 'facebook',
    type: p.post_type as SocialPost['type'],
    caption: p.caption as string,
    hashtags: p.hashtags as string[],
    imagePrompt: p.image_prompt as string,
    imageUrl: p.image_url as string | null,
  }))

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              {intake?.business_name ?? 'Your Dashboard'}
            </h1>
            {intake && <p className="text-slate-500 mt-1">{intake.business_type} · {intake.location}</p>}
          </div>
          <Link href="/onboarding" className="text-sm text-blue-600 hover:underline">
            Start over / New business
          </Link>
        </div>

        {generating && !schema && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-8 text-center mb-8">
            <div className="text-4xl mb-3">⚡</div>
            <h2 className="text-xl font-semibold text-blue-800 mb-2">Generating your content…</h2>
            <p className="text-blue-600">Our AI is building your website and social posts. This takes 1–2 minutes. Refresh the page to check progress.</p>
            <RefreshButton />
          </div>
        )}

        {schema && <WebsitePreview schema={schema} />}
        {socialPosts.length > 0 && <SocialPostsSection posts={socialPosts} />}

        {!schema && !generating && (
          <div className="text-center py-20 text-slate-400">
            <p>No content generated yet.</p>
            <Link href="/onboarding" className="text-blue-600 hover:underline mt-2 block">Fill out the intake form →</Link>
          </div>
        )}
      </div>
    </div>
  )
}

function WebsitePreview({ schema }: { schema: WebsiteSchema }) {
  const { meta, pages } = schema
  const { home, contact } = pages

  return (
    <div className="mb-10">
      <h2 className="text-xl font-bold text-slate-800 mb-4">🌐 Your Website</h2>
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {/* Hero */}
        <div className="p-8 text-white text-center" style={{ background: `linear-gradient(135deg, ${meta.primaryColor}, ${meta.secondaryColor})` }}>
          <h3 className="text-3xl font-bold mb-2">{home.hero.headline}</h3>
          <p className="text-lg opacity-90 mb-4">{home.hero.subtext}</p>
          <button className="bg-white px-6 py-2 rounded-full text-sm font-semibold" style={{ color: meta.primaryColor }}>{home.hero.ctaText}</button>
        </div>

        {/* About */}
        <div className="p-8 border-b border-slate-100">
          <h4 className="text-xl font-bold text-slate-800 mb-2">{home.about.headline}</h4>
          <p className="text-slate-600">{home.about.body}</p>
        </div>

        {/* Services */}
        <div className="p-8 border-b border-slate-100">
          <h4 className="text-xl font-bold text-slate-800 mb-4">Our Services</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {home.services.map((s, i) => (
              <div key={i} className="border border-slate-200 rounded-xl p-4">
                <div className="flex justify-between items-start mb-1">
                  <p className="font-semibold text-slate-800">{s.name}</p>
                  <p className="text-sm font-medium" style={{ color: meta.primaryColor }}>{s.price}</p>
                </div>
                <p className="text-sm text-slate-500">{s.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Contact */}
        <div className="p-8 grid grid-cols-2 gap-4 text-sm text-slate-600">
          <div><span className="font-medium">📍 Address:</span> {contact.address}</div>
          <div><span className="font-medium">📞 Phone:</span> {contact.phone}</div>
          <div><span className="font-medium">✉️ Email:</span> {contact.email}</div>
          <div><span className="font-medium">🕐 Hours:</span> {contact.hours}</div>
        </div>
      </div>

      {/* SEO */}
      <div className="mt-3 bg-slate-800 text-slate-300 rounded-xl p-4 text-sm">
        <p className="text-white font-medium mb-1">SEO</p>
        <p><span className="text-slate-400">Title:</span> {schema.seo.metaTitle}</p>
        <p><span className="text-slate-400">Description:</span> {schema.seo.metaDescription}</p>
        <p><span className="text-slate-400">Keywords:</span> {schema.seo.keywords.join(', ')}</p>
      </div>
    </div>
  )
}

function SocialPostsSection({ posts }: { posts: SocialPost[] }) {
  const TYPE_COLORS: Record<string, string> = {
    promotional: 'bg-orange-100 text-orange-700',
    educational: 'bg-blue-100 text-blue-700',
    community: 'bg-green-100 text-green-700',
    behindthescenes: 'bg-purple-100 text-purple-700',
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-slate-800 mb-4">📱 30 Days of Social Posts</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {posts.map((p, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Day {p.day} · {p.platform}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[p.type] ?? 'bg-slate-100 text-slate-600'}`}>{p.type}</span>
            </div>
            {p.imageUrl && (
              <img src={p.imageUrl} alt="Post image" className="w-full h-40 object-cover rounded-lg mb-3" />
            )}
            <p className="text-sm text-slate-700 mb-2">{p.caption}</p>
            <p className="text-xs text-blue-500">{p.hashtags.map(h => `#${h}`).join(' ')}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
