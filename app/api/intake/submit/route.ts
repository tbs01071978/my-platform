import { auth } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { inngest } from '@/inngest/client'
import type { IntakeForm } from '@/types'

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return new Response('Unauthorized', { status: 401 })

  const intake: IntakeForm = await req.json()

  if (!intake.businessName || !intake.businessType || !intake.location) {
    return new Response('Missing fields', { status: 400 })
  }

  await supabaseAdmin.from('intake_forms').insert({
    user_id: userId,
    business_name: intake.businessName,
    business_type: intake.businessType,
    location: intake.location,
    phone: intake.phone,
    email: intake.email,
    offerings: intake.offerings,
    vibe: intake.vibe,
    why_choose_them: intake.whyChooseThem,
    target_customer: intake.targetCustomer,
    wants_website: intake.wantsWebsite,
    wants_social: intake.wantsSocial,
    social_platforms: intake.socialPlatforms,
  })

  await inngest.send({
    name: 'intake/form.submitted',
    data: { userId, intake },
  })

  return Response.json({ success: true })
}
