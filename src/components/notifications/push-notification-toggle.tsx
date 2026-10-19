"use client";

import { useState, useEffect } from "react";
import { Bell, BellOff, Send, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle({ compact = false }: { compact?: boolean }) {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
      setIsSupported(true);
      setPermission(Notification.permission);
      checkExistingSubscription();
    }
  }, []);

  const checkExistingSubscription = async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setIsSubscribed(!!sub);
    } catch (err) {
      console.error("Error checking push subscription:", err);
    }
  };

  const subscribeUser = async () => {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      toast.error("VAPID Public Key belum diset");
      return;
    }

    setIsLoading(true);
    try {
      // 1. Register service worker if not ready
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;

      // 2. Request permission
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        toast.error("Izin notifikasi ditolak oleh browser");
        return;
      }

      // 3. Subscribe push manager
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      // 4. Save to backend
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) throw new Error("Gagal menyimpan langganan ke server");

      setIsSubscribed(true);
      toast.success("Push notifikasi berhasil diaktifkan!");
    } catch (err: any) {
      console.error("Push subscribe error:", err);
      toast.error(err.message || "Gagal mengaktifkan push notifikasi");
    } finally {
      setIsLoading(false);
    }
  };

  const unsubscribeUser = async () => {
    setIsLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();

      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }

      setIsSubscribed(false);
      toast.info("Push notifikasi dinonaktifkan");
    } catch (err: any) {
      console.error("Push unsubscribe error:", err);
      toast.error("Gagal menonaktifkan notifikasi");
    } finally {
      setIsLoading(false);
    }
  };

  const sendTestPush = async () => {
    setIsTesting(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.delivered > 0) {
        toast.success("Notifikasi uji coba terkirim! Cek layar Anda.");
      } else {
        toast.warning("Notifikasi terkirim tapi tidak ada perangkat aktif");
      }
    } catch (err) {
      toast.error("Gagal mengirim notifikasi tes");
    } finally {
      setIsTesting(false);
    }
  };

  if (!isSupported) {
    if (compact) return null;
    return (
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
        Browser Anda tidak mendukung Web Push API
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
        <div className="flex items-center gap-2">
          {isSubscribed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <Bell className="w-4 h-4 text-slate-400" />
          )}
          <span className="text-xs text-slate-700 font-medium">
            {isSubscribed ? "Push Aktif" : "Push Nonaktif"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isSubscribed ? (
            <>
              <button
                onClick={sendTestPush}
                disabled={isTesting}
                className="text-[11px] px-2 py-0.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded transition-colors"
                title="Kirim tes notifikasi"
              >
                {isTesting ? <Loader2 className="w-3 h-3 animate-spin inline" /> : "Tes"}
              </button>
              <button
                onClick={unsubscribeUser}
                disabled={isLoading}
                className="text-[11px] px-2 py-0.5 bg-slate-200 text-slate-700 hover:bg-slate-300 rounded transition-colors"
              >
                Matikan
              </button>
            </>
          ) : (
            <button
              onClick={subscribeUser}
              disabled={isLoading || permission === "denied"}
              className="text-[11px] px-2.5 py-1 bg-blue-600 text-white hover:bg-blue-700 rounded transition-colors disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-3 h-3 animate-spin inline" /> : "Aktifkan"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-lg ${isSubscribed ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
            {isSubscribed ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 text-sm">Web Push Notifikasi</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Terima pemberitahuan langsung di HP atau laptop saat pengajuan diproses.
            </p>
          </div>
        </div>
        <span
          className={`text-xs px-2.5 py-1 rounded-full font-medium ${
            isSubscribed
              ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
              : "bg-slate-100 text-slate-600 border border-slate-200"
          }`}
        >
          {isSubscribed ? "Aktif" : "Nonaktif"}
        </span>
      </div>

      {permission === "denied" && (
        <p className="text-xs text-amber-600 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
          Izin notifikasi diblokir di browser ini. Mohon buka pengaturan browser dan izinkan notifikasi untuk situs ini.
        </p>
      )}

      <div className="flex items-center gap-3 pt-1">
        {isSubscribed ? (
          <>
            <button
              onClick={sendTestPush}
              disabled={isTesting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-medium rounded-lg transition-colors"
            >
              {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Kirim Tes Notifikasi
            </button>
            <button
              onClick={unsubscribeUser}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-medium rounded-lg transition-colors"
            >
              Nonaktifkan
            </button>
          </>
        ) : (
          <button
            onClick={subscribeUser}
            disabled={isLoading || permission === "denied"}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
            Aktifkan Push Notifikasi
          </button>
        )}
      </div>
    </div>
  );
}
