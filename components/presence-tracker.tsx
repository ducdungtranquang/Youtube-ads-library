"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";

export const ONLINE_PRESENCE_CHANNEL = "ast_online_users";

function getAnonPresenceKey(): string {
  if (typeof window === "undefined") return "anon_ssr";
  try {
    const existing = sessionStorage.getItem("ast_presence_anon_id");
    if (existing) return existing;
    const created = `anon_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem("ast_presence_anon_id", created);
    return created;
  } catch {
    return `anon_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function PresenceTracker() {
  const { user, session } = useAuth();
  const pathname = usePathname();
  const lastPingAtRef = useRef<number>(0);
  const lastPingPathRef = useRef<string>("");

  // 1. Supabase Realtime Presence (live online indicator)
  useEffect(() => {
    const key = user?.id || getAnonPresenceKey();
    const channel = supabase.channel(ONLINE_PRESENCE_CHANNEL, {
      config: {
        presence: { key },
      },
    });

    const trackPresence = async () => {
      try {
        await channel.track({
          user_id: user?.id || null,
          email: user?.email || null,
          is_guest: !user?.id,
          path: pathname || "/",
          online_at: new Date().toISOString(),
        });
      } catch {
        // Ignore realtime errors silently
      }
    };

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        trackPresence();
      }
    });

    return () => {
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
    };
  }, [user?.id, user?.email, pathname]);

  // 2. Heartbeat to persist last_seen_at in user_profiles
  useEffect(() => {
    if (!user?.id || !session?.access_token) return;

    const sendHeartbeat = (force = false) => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const now = Date.now();
      const currentPath = pathname || "/";
      const elapsed = now - lastPingAtRef.current;

      if (!force && elapsed < 30_000 && lastPingPathRef.current === currentPath) {
        return;
      }

      lastPingAtRef.current = now;
      lastPingPathRef.current = currentPath;

      fetch("/api/user/heartbeat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ path: currentPath }),
        keepalive: true,
      }).catch(() => {});
    };

    sendHeartbeat(true);

    const intervalId = setInterval(() => {
      sendHeartbeat(false);
    }, 60_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat(false);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user?.id, session?.access_token, pathname]);

  return null;
}

