-- Pembeda antara selisih di Statistik dan perubahan saldo semua akun pada
-- [p_from, p_to). Statistik tidak menghitung biaya transfer dan koreksi saldo,
-- dan memakai nominal bersih setelah kaitan reimburse/utang; saldo akun memuat
-- semuanya. Nilai bertanda (minus = saldo berkurang), jadi:
--   selisih + fees + adjustments + offsets = perubahan saldo semua akun
--
-- offsets: kaitan yang kedua sisinya di periode ini saling menghapus. Yang
-- tersisa hanya kaitan lintas periode: minus kalau pengeluarannya di periode
-- ini dan penggantinya di periode lain, plus untuk kebalikannya.

create function public.period_net_extras(
  p_book_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (fees bigint, adjustments bigint, offsets bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select
    coalesce(-sum(t.fee) filter (where t.type = 'transfer'), 0)::bigint,
    coalesce(sum(case t.type when 'income' then t.amount else -t.amount end)
      filter (where t.is_adjustment and t.type <> 'transfer'), 0)::bigint,
    coalesce(sum(case t.type when 'income' then o.linked else -o.linked end)
      filter (where not t.is_adjustment and t.type <> 'transfer'), 0)::bigint
  from public.transactions t
  left join private.offsets_by_tx(p_book_id) o on o.id = t.id
  where t.book_id = p_book_id
    and t.occurred_at >= p_from
    and t.occurred_at < p_to;
$$;

revoke all on function public.period_net_extras(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.period_net_extras(uuid, timestamptz, timestamptz) to authenticated;
