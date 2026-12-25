-- Selisih di Statistik dirinci per akun untuk [p_from, p_to): pemasukan −
-- pengeluaran (nominal bersih setelah kaitan reimburse/utang) ditambah transfer
-- masuk dan dikurangi transfer keluar. Transfer hanya memindahkan uang antar
-- akun, jadi jumlah semua akun = selisih. Koreksi saldo dan biaya transfer
-- tidak dihitung, sama dengan Statistik. Akun yang hasilnya 0 tidak muncul.

create function public.period_account_net(
  p_book_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (account_id uuid, net bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with tx as (
    select t.type, t.account_id, t.to_account_id, t.amount, coalesce(o.linked, 0) as linked
    from public.transactions t
    left join private.offsets_by_tx(p_book_id) o on o.id = t.id
    where t.book_id = p_book_id
      and not t.is_adjustment
      and t.occurred_at >= p_from
      and t.occurred_at < p_to
  ),
  moves as (
    select
      tx.account_id,
      case tx.type
        when 'income' then tx.amount - tx.linked
        when 'expense' then tx.linked - tx.amount
        else -tx.amount
      end as delta
    from tx
    union all
    -- sisi penerima transfer
    select tx.to_account_id, tx.amount from tx where tx.type = 'transfer'
  )
  select m.account_id, sum(m.delta)::bigint
  from moves m
  group by m.account_id
  having sum(m.delta) <> 0;
$$;

revoke all on function public.period_account_net(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.period_account_net(uuid, timestamptz, timestamptz) to authenticated;
