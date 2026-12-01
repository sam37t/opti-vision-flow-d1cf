import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getAccounting = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staff, error } = await context.supabase.rpc('is_staff', { _user_id: context.userId });
    if (error || !staff) throw new Error('Accès réservé à l’équipe Optic House.');
    setResponseHeader('Cache-Control', 'private, no-store');
    const { accountingSnapshot } = await import('./accounting-snapshot.server');
    const { bankSnapshot } = await import('./accounting-bank.server');
    return { ...accountingSnapshot, bank: bankSnapshot };
  });