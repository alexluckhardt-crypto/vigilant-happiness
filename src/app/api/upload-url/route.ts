import { NextRequest, NextResponse } from 'next/server'

export const maxDuration = 300

// This route accepts the video file and uploads it to Supabase server-side
// This avoids all browser CORS issues with Supabase Storage
export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl) return NextResponse.json({ error: 'NEXT_PUBLIC_SUPABASE_URL not set' }, { status: 503 })
    if (!serviceKey) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY not set' }, { status: 503 })

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path = `uploads/${Date.now()}_${safeName}`
    const bucket = 'raw-footage'

    // Upload directly from server — no CORS issues
    const uploadRes = await fetch(
      `${supabaseUrl}/storage/v1/object/${bucket}/${path}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceKey}`,
          'Content-Type': file.type || 'video/mp4',
          'x-upsert': 'true',
        },
        body: new Uint8Array(await file.arrayBuffer()),
      }
    )

    if (!uploadRes.ok) {
      const errText = await uploadRes.text()
      return NextResponse.json({ error: `Supabase upload failed (${uploadRes.status}): ${errText}` }, { status: 502 })
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`
    return NextResponse.json({ publicUrl, path })

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
