import { z } from 'zod';

import { hasCurrentConsent, type TermsConsent } from '@/features/legal/domain/termsConsent';
import type { Language } from '@/i18n/domain/pickLanguage';
import { callRpc } from '@/lib/callRpc';
import { RpcError, toRpcErrorCode } from '@/lib/rpcError';

import type { HandleWindow } from './domain/handle';
import { supabase } from '@/lib/supabase';

export type Gender = 'female' | 'male' | 'other';

const profileRowSchema = z.object({
  id: z.string(),
  handle: z.string(),
  handle_changed_at: z.string().nullable(),
  handle_confirmed_at: z.string().nullable(),
  birth_date: z.string().nullable(),
  gender: z.enum(['female', 'male', 'other']).nullable(),
  locale: z.enum(['it', 'en']),
  location_opt_in: z.boolean(),
  contacts_opt_in: z.boolean(),
  is_creator: z.boolean(),
  // own row only: never in public_profiles
  is_support: z.boolean(),
  deleted_at: z.string().nullable(),
  // embedded from profiles.city_id: the map city the user chose, own row only
  cities: z.object({ slug: z.string() }).nullable(),
});

// Read apart from the profile: before the migration is applied the column does not exist and the read fails,
// which must not take the whole profile down (the client ships before `db push`).
const adminRowSchema = z.object({ is_admin: z.boolean().optional().default(false) });
// Dec 2026 columns: missing before the db push, so they get their own request and safe defaults.
const flagsRowSchema = z.object({
  can_create_city_spots: z.boolean().optional().default(false),
  is_public: z.boolean().optional().default(false),
});
export type ProfileFlags = { canCreateCitySpots: boolean; isPublic: boolean };
const NO_FLAGS: ProfileFlags = { canCreateCitySpots: false, isPublic: false };

// Read apart like is_admin: before `db push` the columns do not exist and the read fails; that must not lock anyone out.
const termsRowSchema = z.object({
  terms_accepted_at: z.string().nullable().optional().default(null),
  terms_version: z.string().nullable().optional().default(null),
});

// Read apart like is_admin: before `db push` the columns do not exist; the weekly allowance then shows as untouched
// and the server still enforces the real limit.
const handleWindowRowSchema = z.object({
  handle_window_started_at: z.string().nullable().optional().default(null),
  handle_window_changes: z.number().optional().default(0),
});

const PROFILE_COLUMNS = Object.keys(profileRowSchema.shape)
  .map((column) => (column === 'cities' ? 'cities(slug)' : column))
  .join(', ');

export type MyProfile = {
  id: string;
  handle: string;
  handleChangedAt: string | null;
  // null = still in the onboarding @tag step: free changes, no limit yet
  handleConfirmedAt: string | null;
  // the current 7-day window of @tag changes (at most 5 in it)
  handleWindow: HandleWindow;
  birthDate: string | null;
  gender: Gender | null;
  locale: Language;
  locationOptIn: boolean;
  contactsOptIn: boolean;
  isCreator: boolean;
  // support team: sees the feedback inbox (set only with SQL on the server)
  isSupport: boolean;
  // administrator: sees the usage log (set only with SQL on the server)
  isAdmin: boolean;
  // may open a map night to the whole city (Miro, Dec 2026: only @francesco.reale; set only with SQL)
  canCreateCitySpots: boolean;
  // public profile (Miro, Dec 2026): anyone sees bio and public posts; follows still need my OK
  isPublic: boolean;
  // slug of profiles.city_id (the city the server uses for e.g. the feed digest); null = never set
  citySlug: string | null;
  // accepted the current terms and privacy (true as well when consent is not trackable yet)
  termsAccepted: boolean;
  deleted: boolean;
};

type ProfileExtras = {
  isAdmin: boolean;
  flags: ProfileFlags;
  terms: TermsConsent;
  handleWindow: HandleWindow;
};

function toMyProfile(
  row: z.infer<typeof profileRowSchema>,
  { isAdmin, flags, terms, handleWindow }: ProfileExtras,
): MyProfile {
  return {
    id: row.id,
    handle: row.handle,
    handleChangedAt: row.handle_changed_at,
    handleConfirmedAt: row.handle_confirmed_at,
    handleWindow,
    birthDate: row.birth_date,
    gender: row.gender,
    locale: row.locale,
    locationOptIn: row.location_opt_in,
    contactsOptIn: row.contacts_opt_in,
    isCreator: row.is_creator,
    isSupport: row.is_support,
    isAdmin,
    canCreateCitySpots: flags.canCreateCitySpots,
    isPublic: flags.isPublic,
    citySlug: row.cities?.slug ?? null,
    termsAccepted: hasCurrentConsent(terms),
    deleted: row.deleted_at !== null,
  };
}

// Own row only: RLS on profiles never returns other people (they go through public_profiles).
export async function fetchMyProfile(userId: string): Promise<MyProfile | null> {
  const [{ data, error }, isAdmin, flags, terms, handleWindow] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
    fetchIsAdmin(userId),
    fetchProfileFlags(userId),
    fetchTermsConsent(userId),
    fetchHandleWindow(userId),
  ]);
  if (error) throw new RpcError(toRpcErrorCode(error));
  return data
    ? toMyProfile(profileRowSchema.parse(data), { isAdmin, flags, terms, handleWindow })
    : null;
}

async function fetchHandleWindow(userId: string): Promise<HandleWindow> {
  const { data, error } = await supabase
    .from('profiles')
    .select('handle_window_started_at, handle_window_changes')
    .eq('id', userId)
    .maybeSingle();
  if (error) console.warn('handle window unavailable', error);
  const row = handleWindowRowSchema.parse((error ? null : data) ?? {});
  return {
    windowStartedAt: row.handle_window_started_at,
    windowChanges: row.handle_window_changes,
  };
}

async function fetchTermsConsent(userId: string): Promise<TermsConsent> {
  const { data, error } = await supabase
    .from('profiles')
    .select('terms_accepted_at, terms_version')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('terms consent unavailable', error);
    return null;
  }
  const row = termsRowSchema.parse(data ?? {});
  return { acceptedAt: row.terms_accepted_at, version: row.terms_version };
}

async function fetchProfileFlags(userId: string): Promise<ProfileFlags> {
  const { data, error } = await supabase
    .from('profiles')
    .select('can_create_city_spots, is_public')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('profile flags unavailable', error);
    return NO_FLAGS;
  }
  const row = flagsRowSchema.parse(data ?? {});
  return { canCreateCitySpots: row.can_create_city_spots, isPublic: row.is_public };
}

async function fetchIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('admin flag unavailable', error);
    return false;
  }
  return adminRowSchema.parse(data ?? {}).is_admin;
}

export type ProfileInput = {
  birthDate: string;
  gender: Gender;
  locale: Language;
  locationOptIn: boolean;
  contactsOptIn: boolean;
  isCreator: boolean;
};

// Launch city is Milano (CLAUDE.md); city choice arrives with multi-city.
export const DEFAULT_CITY_SLUG = 'milano';

// The map city also reaches the server (profiles.city_id): only a city slug, never a position.
export function setProfileCity(citySlug: string): Promise<void> {
  return callRpc('set_profile_city', { p_city_slug: citySlug });
}

// citySlug is the city already on the profile (or the one resolved on the device): saving the profile
// must never reset it to the launch default.
export function completeProfile(
  input: ProfileInput,
  citySlug: string = DEFAULT_CITY_SLUG,
): Promise<void> {
  return callRpc('complete_profile', {
    p_birth_date: input.birthDate,
    p_gender: input.gender,
    p_city_slug: citySlug,
    p_locale: input.locale,
    p_location_opt_in: input.locationOptIn,
    p_contacts_opt_in: input.contactsOptIn,
    p_is_creator: input.isCreator,
  });
}

// profiles.locale drives push and AI; auth metadata drives Supabase Auth emails: keep both aligned.
export async function setLocale(locale: Language): Promise<void> {
  await callRpc('set_locale', { p_locale: locale });
  const { error } = await supabase.auth.updateUser({ data: { locale } });
  if (error) throw new RpcError(toRpcErrorCode(error));
}

export async function regenerateHandle(): Promise<string> {
  return z.string().parse(await callRpc('regenerate_handle'));
}

export async function setHandle(handle: string): Promise<string> {
  return z.string().parse(await callRpc('set_handle', { p_handle: handle }));
}

// Ends the free choice of the onboarding and starts the weekly limit (idempotent on the server).
export function confirmHandle(): Promise<void> {
  return callRpc('confirm_handle');
}

const availabilitySchema = z.enum(['available', 'invalid', 'not_allowed', 'taken']);
export type HandleAvailability = z.infer<typeof availabilitySchema>;

export async function checkHandleAvailability(handle: string): Promise<HandleAvailability> {
  return availabilitySchema.parse(await callRpc('is_handle_available', { p_handle: handle }));
}

export function deleteMyAccount(): Promise<void> {
  return callRpc('delete_my_account');
}

export function updateCoarseLocation(lat: number, lng: number): Promise<void> {
  return callRpc('update_coarse_location', { p_lat: lat, p_lng: lng });
}
