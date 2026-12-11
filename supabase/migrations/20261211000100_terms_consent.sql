-- 0029 — Prompt 30: record of the explicit consent to terms of use and privacy policy, equal for every sign-in method.
-- Principle 1: the consent date and version are never visible to other users (not in public_profiles, no RPC returns them);
-- the owner reads them on their own row (profiles_own_read). Accountability under GDPR: when and which version.

alter table public.profiles
  add column terms_accepted_at timestamptz,
  add column terms_version text check (terms_version is null or char_length(terms_version) between 1 and 20);
comment on column public.profiles.terms_accepted_at is 'When the owner accepted terms and privacy policy. Written only by accept_terms; own row only.';
comment on column public.profiles.terms_version is 'Version of terms and privacy policy accepted (client constant TERMS_VERSION). Written only by accept_terms; own row only.';
-- column-level update grants stay as they are: neither column is in them

create or replace function public.accept_terms(p_version text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_version text := btrim(coalesce(p_version, ''));
begin
  if char_length(v_version) not between 1 and 20 then
    raise exception 'INVALID_TERMS_VERSION' using errcode = 'P0001';
  end if;
  update public.profiles set terms_accepted_at = now(), terms_version = v_version where id = v_me;
end $$;
comment on function public.accept_terms(text) is
  'Privacy: records the caller''s own consent (now() and a non-empty version of at most 20 characters, else INVALID_TERMS_VERSION); the only write path to profiles.terms_accepted_at/terms_version, never readable by other users.';
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
