import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await sendPushToUser(user.id, {
      title: "Uji Coba Notifikasi Embege",
      body: "Web Push API berhasil aktif dan terhubung!",
      url: "/dashboard",
      tag: "test-push",
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to send test push" },
      { status: 500 }
    );
  }
}
