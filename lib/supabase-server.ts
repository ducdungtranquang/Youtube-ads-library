import { createClient, SupabaseClient, User } from '@supabase/supabase-js'
import {
  aggregateFrequentKeywords,
  FrequentKeyword,
  UserPreferences,
} from './personalization'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * Tạo Supabase client phía server dùng anon key + access token của user (tuân thủ RLS, không dùng service_role).
 */
export function createServerSupabaseClient(accessToken?: string | null): SupabaseClient {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  })
}

export async function getServerSessionUser(accessToken?: string | null): Promise<{
  user: User | null
  supabase: SupabaseClient | null
}> {
  try {
    if (!accessToken) {
      return { user: null, supabase: null }
    }

    const supabase = createServerSupabaseClient(accessToken)
    const { data, error } = await supabase.auth.getUser(accessToken)
    if (error || !data?.user) {
      return { user: null, supabase: null }
    }

    return { user: data.user, supabase }
  } catch {
    return { user: null, supabase: null }
  }
}

export async function getServerPersonalizationData(accessToken?: string | null): Promise<{
  userId: string | null
  preferences: UserPreferences | null
  frequentKeywords: FrequentKeyword[]
}> {
  try {
    const { user, supabase } = await getServerSessionUser(accessToken)
    if (!user || !supabase) {
      return { userId: null, preferences: null, frequentKeywords: [] }
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const [prefsRes, searchesRes] = await Promise.all([
      supabase
        .from('user_preferences')
        .select('user_id, markets, industries, budget_range, use_case, onboarded_at, onboarding_skipped_at, updated_at')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('user_searches')
        .select('keyword, keyword_norm, created_at')
        .eq('user_id', user.id)
        .gte('created_at', thirtyDaysAgo)
        .order('created_at', { ascending: false })
        .limit(200),
    ])

    const preferences = !prefsRes.error && prefsRes.data ? (prefsRes.data as UserPreferences) : null
    const frequentKeywords =
      !searchesRes.error && Array.isArray(searchesRes.data)
        ? aggregateFrequentKeywords(searchesRes.data, 8)
        : []

    return {
      userId: user.id,
      preferences,
      frequentKeywords,
    }
  } catch {
    return { userId: null, preferences: null, frequentKeywords: [] }
  }
}

