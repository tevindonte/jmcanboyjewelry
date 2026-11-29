import { NextResponse } from 'next/server';
import { getDoc, col } from '@/lib/db';
import { toPublicDesignResponse } from '@/lib/public-design';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const data = await getDoc(col.designs, id);
  if (!data) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json(toPublicDesignResponse(data));
}
