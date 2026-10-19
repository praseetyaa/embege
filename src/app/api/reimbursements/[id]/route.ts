import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { createClient, createAdminClient } from "@/lib/supabase/server"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const p = await params
    const { data, error } = await supabase
      .from("reimbursements")
      .select(`
        *,
        reimbursement_items (*, categories (*)),
        profiles (full_name, department, bank_name, bank_account)
      `)
      .eq("id", p.id)
      .eq("user_id", user.id) // Ensure user can only read their own
      .single()

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error: unknown) {
    const err = error as Error
    console.error("GET Reimbursement Detail Error:", err)
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    )
  }
}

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

    // Verify it's pending and belongs to user
    const p = await params
    const { data: existing, error: verifyError } = await supabase
      .from("reimbursements")
      .select("status, user_id")
      .eq("id", p.id)
      .single()

    if (verifyError || !existing) {
      return NextResponse.json({ error: "Reimbursement not found" }, { status: 404 })
    }

    if (existing.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    if (existing.status !== "pending") {
      return NextResponse.json({ error: "Can only update pending reimbursements" }, { status: 400 })
    }

    await request.json().catch(() => ({}))
    // Update logic would go here. For simplicity in Phase 3, we might recreate items.
    
    return NextResponse.json({ message: "Not implemented yet" })
  } catch (error: unknown) {
    const err = error as Error
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    )
  }

}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const p = await params
    const { searchParams } = new URL(request.url)
    const deleteItems = searchParams.get("delete_items") === "true"

    // Verify ownership
    const { data: reimbursement, error: fetchError } = await supabase
      .from("reimbursements")
      .select("id, user_id")
      .eq("id", p.id)
      .eq("user_id", user.id)
      .single()

    if (fetchError || !reimbursement) {
      return NextResponse.json({ error: "Pengajuan tidak ditemukan" }, { status: 404 })
    }

    const adminClient = createAdminClient()

    if (deleteItems) {
      // Delete all related items
      const { error: itemsError } = await adminClient
        .from("reimbursement_items")
        .delete()
        .eq("reimbursement_id", p.id)
        .eq("user_id", user.id)

      if (itemsError) throw itemsError
    } else {
      // Unlink items so they return to "Belum Diajukan" in Riwayat Transaksi
      const { error: unlinkError } = await adminClient
        .from("reimbursement_items")
        .update({ reimbursement_id: null })
        .eq("reimbursement_id", p.id)
        .eq("user_id", user.id)

      if (unlinkError) throw unlinkError
    }

    // Delete the reimbursement record
    const { data: deletedRows, error: deleteError } = await adminClient
      .from("reimbursements")
      .delete()
      .eq("id", p.id)
      .eq("user_id", user.id)
      .select()

    if (deleteError) {
      throw deleteError
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error("Gagal menghapus pengajuan dari database")
    }

    revalidatePath("/history")
    revalidatePath("/transactions")
    revalidatePath("/dashboard")

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const err = error as Error
    console.error("DELETE Reimbursement Error:", err)
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    )
  }
}


