import { createClient } from "@/lib/supabase/server"
import { HistoryFilters } from "./history-filters"
import { HistoryTable } from "./history-table"

export const dynamic = "force-dynamic"

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; period?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  // Await the search parameters to fix Next.js 15+ error where searchParams is a promise
  const params = await searchParams

  let query = supabase
    .from("reimbursements")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  if (params.status) {
    query = query.eq("status", params.status)
  }

  if (params.period) {
    query = query.eq("period", params.period)
  }

  const { data: reimbursements } = await query

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Riwayat Catatan</h1>
          <p className="text-slate-500">Daftar semua pengeluaran yang pernah Anda catat</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[calc(100vh-220px)] min-h-[400px]">
        <HistoryFilters />

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          <HistoryTable initialData={reimbursements || []} />
        </div>
      </div>
    </div>
  )
}

