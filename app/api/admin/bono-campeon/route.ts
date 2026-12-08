import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { verificarAdmin } from '@/lib/adminAuth';

export async function POST(request: Request) {
  const auth = await verificarAdmin(request);
  if (!auth.ok) return auth.response;

  // Cliente creado dentro del handler para no requerir env vars al compilar
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data, error } = await supabaseAdmin.rpc('sumar_bono_campeon');

  if (error) {
    console.error('Error sumar_bono_campeon:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}