import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/server";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT || "mailto:admin@embege.local";

if (publicKey && privateKey) {
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/**
 * Send push notification to a specific user across all their registered devices.
 * Automatically prunes expired subscriptions (status 404 / 410).
 */
export async function sendPushToUser(userId: string, payload: PushPayload) {
  if (!publicKey || !privateKey) {
    console.warn("VAPID keys not configured, push notification skipped");
    return { success: false, reason: "VAPID not configured" };
  }

  const supabase = createAdminClient();
  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error || !subs || subs.length === 0) {
    return { success: true, delivered: 0 };
  }

  const stringified = JSON.stringify(payload);
  const deadSubIds: string[] = [];

  const results = await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          stringified
        );
        return true;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          deadSubIds.push(sub.id);
        } else {
          console.error("Push delivery error for endpoint:", sub.endpoint, err);
        }
        return false;
      }
    })
  );

  // Clean up inactive subscriptions
  if (deadSubIds.length > 0) {
    await supabase.from("push_subscriptions").delete().in("id", deadSubIds);
  }

  const delivered = results.filter((r) => r.status === "fulfilled" && r.value).length;
  return { success: true, delivered, total: subs.length };
}

/**
 * Send push notification to all Super Admins.
 */
export async function sendPushToAdmins(payload: PushPayload) {
  const supabase = createAdminClient();
  const { data: adminProfiles } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "super_admin");

  if (!adminProfiles || adminProfiles.length === 0) {
    return { success: true, delivered: 0 };
  }

  let totalDelivered = 0;
  for (const admin of adminProfiles) {
    const res = await sendPushToUser(admin.id, payload);
    totalDelivered += res.delivered || 0;
  }

  return { success: true, delivered: totalDelivered };
}
