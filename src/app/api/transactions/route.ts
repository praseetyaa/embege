import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") // 'unassigned' or 'assigned' or 'all'

    let query = supabase
      .from("reimbursement_items")
      .select(`
        *,
        categories(name)
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })

    if (status === 'unassigned') {
      query = query.is("reimbursement_id", null)
    } else if (status === 'assigned') {
      query = query.not("reimbursement_id", "is", null)
    }

    const { data, error } = await query

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error: any) {
    console.error("GET Transactions Error:", error)
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { items } = body

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Invalid items data" }, { status: 400 })
    }

    // Since categories are fetched as names in UI, we might need category_id
    // But currently new/page.tsx maps category names.
    // Let's find category IDs based on names if category_id is not provided.
    const { data: categories } = await supabase.from("categories").select("id, name")
    const categoryMap: Record<string, string> = {}
    categories?.forEach(c => categoryMap[c.name] = c.id)

    const itemsToInsert = items.map((item: any) => {
      // Find category ID by name if category_id is missing but category (name) is present
      let catId = item.category_id
      if (!catId && item.category && categoryMap[item.category]) {
        catId = categoryMap[item.category]
      }

      return {
        user_id: user.id,
        date: item.date,
        description: item.description,
        category_id: catId || null,
        vendor: item.vendor,
        amount: Number(item.amount),
        bank_charges: Number(item.bank_charges) || 0,
        receipt_url: item.receipt_url || null,
        evidence_urls: item.evidence_urls || []
      }
    })

    let { data, error } = await supabase
      .from("reimbursement_items")
      .insert(itemsToInsert)
      .select()

    if (error && error.message?.includes("bank_charges")) {
      console.warn("Column bank_charges missing in reimbursement_items. Retrying insert without bank_charges.")
      const itemsWithoutBC = itemsToInsert.map(({ bank_charges, ...rest }: any) => rest)
      const retry = await supabase
        .from("reimbursement_items")
        .insert(itemsWithoutBC)
        .select()
      data = retry.data
      error = retry.error
    }

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error: any) {
    console.error("POST Transactions Error:", error)
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    let idsToDelete: string[] = []
    if (id) {
      idsToDelete = [id]
    } else {
      const body = await request.json().catch(() => ({}))
      if (body.ids && Array.isArray(body.ids)) {
        idsToDelete = body.ids
      }
    }

    if (idsToDelete.length === 0) {
      return NextResponse.json({ error: "ID transaksi tidak ditemukan" }, { status: 400 })
    }

    // Only allow deleting items owned by this user and not yet assigned to an active reimbursement
    const { error } = await supabase
      .from("reimbursement_items")
      .delete()
      .in("id", idsToDelete)
      .eq("user_id", user.id)
      .is("reimbursement_id", null)

    if (error) {
      throw error
    }

    return NextResponse.json({ success: true, count: idsToDelete.length })
  } catch (error: unknown) {
    const err = error as Error
    console.error("DELETE Transactions Error:", err)
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    )
  }
}


