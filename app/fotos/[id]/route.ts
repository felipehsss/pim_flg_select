import { getUser } from '@/lib/auth';
import { query } from '@/lib/database';
import { positiveId } from '@/lib/validation';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  const id = positiveId((await params).id);
  if (!user || !id) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const result = await query<{ mime: string; dados: Buffer }>(`SELECT f.mime, f.dados FROM fotos_vistoria f
    JOIN vistorias v ON v.id = f.vistoria_id JOIN ordens o ON o.id = v.ordem_id
    WHERE f.id = $1 AND ($2::boolean OR o.responsavel_id = $3)`, [id, user.perfil === 'GERENTE', user.id]);
  const photo = result.rows[0];
  if (!photo) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(photo.dados), { headers: {
    'Content-Type': photo.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}
