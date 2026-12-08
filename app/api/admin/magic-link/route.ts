import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verificarAdmin } from '@/lib/adminAuth'

export async function POST(request: Request) {
  const auth = await verificarAdmin(request)
  if (!auth.ok) return auth.response

  const { email } = await request.json()

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data, error } = await supabaseAdmin.auth.admin
    .generateLink({
      type: 'magiclink',
      email,
      options: {
        redirectTo: 'https://quinielamundial2026metro.vercel.app/auth/callback'
      }
    })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ 
    link: data.properties?.action_link 
  })
}
