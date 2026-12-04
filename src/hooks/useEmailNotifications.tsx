import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useChatNotifications } from "@/hooks/useChatNotifications";
import { playChime, showSystemNotification } from "@/lib/notify";

const SYNC_INTERVAL_MS = 120_000; // 2 minutes

/**
 * Keeps email notifications alive across the whole CRM:
 * - Tracks unread email count for the Dock/favicon red badge
 * - Listens to new email_messages in real time -> corner bubble + Teams chime + OS notification
 * - Periodically triggers `email-sync` while the tab is visible (fails silently if module is not deployed yet)
 */
export function useEmailNotifications() {
  const { user } = useAuth();
  const { isInformatica } = usePermissions();
  const location = useLocation();
  const navigate = useNavigate();
  const { pushCornerNotice, setEmailUnreadCount } = useChatNotifications();
  const disabledRef = useRef(false);

  const refreshUnread = useCallback(async () => {
    if (!user || !isInformatica || disabledRef.current) return;
    try {
      const { count, error } = await (supabase as any)
        .from("email_messages")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false);
      if (error) {
        if (/relation .* does not exist|email_messages/i.test(error.message)) {
          disabledRef.current = true;
        }
        return;
      }
      setEmailUnreadCount(count ?? 0);
    } catch {
      /* ignore */
    }
  }, [user, isInformatica, setEmailUnreadCount]);

  useEffect(() => {
    if (!isInformatica) {
      setEmailUnreadCount(0);
      return;
    }
    refreshUnread();
  }, [isInformatica, refreshUnread, setEmailUnreadCount]);

  // Background auto-sync every 2 minutes while the app tab is visible (admin only)
  useEffect(() => {
    if (!user || !isInformatica) return;
    const runSync = async () => {
      if (disabledRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      try {
        const { data: s } = await supabase.auth.getSession();
        if (!s.session) return;
        await supabase.functions.invoke("email-sync", { body: {} });
      } catch {
        /* ignore if edge function is not deployed yet */
      }
    };
    const initial = window.setTimeout(runSync, 6000);
    const interval = window.setInterval(runSync, SYNC_INTERVAL_MS);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [user, isInformatica]);

  // Realtime listener for incoming emails & read-state updates (admin only)
  useEffect(() => {
    if (!user || !isInformatica) return;
    const channel = supabase
      .channel("email_messages_realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "email_messages" },
        (payload) => {
          const m: any = payload.new;
          refreshUnread();

          const sender = m.from_name || m.from_address || "Nuevo correo";
          const subject = m.subject || m.preview || "Has recibido un correo nuevo";
          const onEmailPage = location.pathname.startsWith("/email");
          const appHidden = typeof document !== "undefined" && document.visibilityState !== "visible";

          showSystemNotification({
            title: `Correo de ${sender}`,
            body: subject,
            tag: `email-${m.id}`,
            onClick: () => navigate("/email"),
            path: "/email",
          });

          if (!onEmailPage || appHidden) {
            pushCornerNotice({
              title: sender,
              badge: m.ai_category === "lead" ? "Lead · Correo" : "Correo",
              body: subject,
              path: "/email",
            });
            playChime();
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "email_messages" },
        () => {
          refreshUnread();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, isInformatica, location.pathname, navigate, pushCornerNotice, refreshUnread]);
}
