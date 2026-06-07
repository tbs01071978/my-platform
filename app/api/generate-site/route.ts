import { auth } from '@clerk/nextjs/server'
import { NextRequest } from 'next/server'
import { anthropic, WEBSITE_SYSTEM_PROMPT } from '@/lib/anthropic'
import { supabaseAdmin } from '@/lib/supabase'
import type { ChatMessage } from '@/types'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return new Response('Unauthorized', { status: 401 })

  const { messages }: { messages: ChatMessage[] } = await req.json()
  if (!messages?.length) return new Response('messages required', { status: 400 })

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: object) =>
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`))

      try {
        const claudeStream = anthropic.messages.stream({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          system: WEBSITE_SYSTEM_PROMPT,
          messages,
        })

        let full = ''
        for await (const chunk of claudeStream) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            full += chunk.delta.text
            send({ type: 'token', text: chunk.delta.text })
          }
          if (chunk.type === 'message_stop') send({ type: 'done', fullText: full })
        }

        try {
          const schema = JSON.parse(full)
          await supabaseAdmin.from('websites').upsert({
            user_id: userId,
            schema,
            status: 'ready',
            updated_at: new Date().toISOString(),
          }, { onConflict: 'user_id' })
        } catch {}

      } catch (err: any) {
        send({ type: 'error', message: err.message })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
