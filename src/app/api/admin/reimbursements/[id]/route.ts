import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { sendPushToUser } from "@/lib/push"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Verify user is super_admin
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profile?.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 })
    }

    const body = await request.json()
    const { status, admin_notes } = body

    if (!["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 })
    }

    const p = await params

    const { data: updated, error } = await supabase
      .from("reimbursements")
      .update({
        status,
        admin_notes: admin_notes || null,
        updated_at: new Date().toISOString()
      })
      .eq("id", p.id)
      .select("user_id, title")
      .single()

    if (error) {
      throw error
    }

    if (updated?.user_id) {
      const isApproved = status === "approved"
      const notifTitle = isApproved ? "Pengajuan Disetujui" : "Pengajuan Ditolak"
      const notifBody = `Pengajuan "${updated.title}" telah ${isApproved ? "disetujui" : "ditolak"}.${admin_notes ? ` Catatan: ${admin_notes}` : ""}`

      // Insert in-app notification
      try {
        await supabase.from("notifications").insert({
          user_id: updated.user_id,
          title: notifTitle,
          message: notifBody,
          reimbursement_id: p.id,
          is_read: false,
        })
      } catch (e) {
        console.error("Failed to insert notification:", e)
      }

      // Send push notification
      sendPushToUser(updated.user_id, {
        title: notifTitle,
        body: notifBody,
        url: `/history/${p.id}`,
        tag: `reimbursement-${p.id}`,
      }).catch(console.error)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Admin Update Reimbursement Error:", error)
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    )
  }
}
