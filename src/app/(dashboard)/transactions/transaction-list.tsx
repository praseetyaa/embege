"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { formatCurrency } from "@/lib/utils"
import { 
  FileText, 
  CheckCircle, 
  ArrowRight, 
  Search, 
  Filter, 
  Trash2, 
  AlertTriangle, 
  X, 
  Loader2 
} from "lucide-react"
import { toast } from "sonner"

export interface TransactionItem {
  id: string
  user_id?: string
  reimbursement_id?: string | null
  date: string
  description: string
  vendor?: string | null
  amount: number
  bank_charges?: number | null
  receipt_url?: string | null
  created_at?: string
  reimbursements?: {
    id: string
    status: string
    title: string
  } | null
}

type FilterStatus = "semua" | "belum_diajukan" | "sudah_diajukan"

type DeleteTarget = 
  | { type: "single"; item: TransactionItem }
  | { type: "bulk"; count: number; totalAmount: number }

export function TransactionList({ initialData }: { initialData: TransactionItem[] }) {
  const [data, setData] = useState<TransactionItem[]>(initialData)
  const [prevInitialData, setPrevInitialData] = useState<TransactionItem[]>(initialData)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("belum_diajukan")
  
  // State modal konfirmasi hapus
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const router = useRouter()

  // Sinkronisasi data ketika props initialData berubah tanpa memicu cascading effect
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setData(initialData)
  }

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      // Filter by search query
      const searchLower = searchQuery.toLowerCase()
      const matchesSearch = 
        (item.description && item.description.toLowerCase().includes(searchLower)) ||
        (item.vendor && item.vendor.toLowerCase().includes(searchLower))

      // Filter by status
      const isAssigned = !!item.reimbursement_id
      const matchesStatus = 
        filterStatus === "semua" ? true :
        filterStatus === "sudah_diajukan" ? isAssigned :
        !isAssigned // belum_diajukan

      return matchesSearch && matchesStatus
    })
  }, [data, searchQuery, filterStatus])

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(itemId => itemId !== id))
    } else {
      setSelectedIds([...selectedIds, id])
    }
  }

  const unassignedFilteredItems = filteredData.filter(item => !item.reimbursement_id)
  
  const toggleSelectAll = () => {
    if (selectedIds.length === unassignedFilteredItems.length && unassignedFilteredItems.length > 0) {
      setSelectedIds([])
    } else {
      setSelectedIds(unassignedFilteredItems.map(item => item.id))
    }
  }

  const handleReimburse = () => {
    if (selectedIds.length === 0) return
    router.push(`/reimburse?items=${selectedIds.join(',')}`)
  }

  // Handler eksekusi hapus setelah konfirmasi
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)

    try {
      let idsToDelete: string[] = []
      if (deleteTarget.type === "single" && deleteTarget.item) {
        idsToDelete = [deleteTarget.item.id]
      } else if (deleteTarget.type === "bulk") {
        idsToDelete = selectedIds
      }

      const response = await fetch("/api/transactions", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ids: idsToDelete }),
      })

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(errorData.error || "Gagal menghapus transaksi")
      }

      // Update state data lokal
      setData((prev) => prev.filter((item) => !idsToDelete.includes(item.id)))
      setSelectedIds((prev) => prev.filter((id) => !idsToDelete.includes(id)))
      
      toast.success(
        deleteTarget.type === "single"
          ? "Transaksi berhasil dihapus"
          : `${idsToDelete.length} transaksi berhasil dihapus`
      )
      
      setDeleteTarget(null)
      router.refresh()
    } catch (error: unknown) {
      const err = error as Error
      console.error("Error deleting transaction:", err)
      toast.error(err.message || "Gagal menghapus transaksi")
    } finally {
      setIsDeleting(false)
    }
  }


  const allSelected = unassignedFilteredItems.length > 0 && selectedIds.length === unassignedFilteredItems.length

  return (
    <div className="space-y-4">
      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            placeholder="Cari keterangan atau vendor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
          />
        </div>
        
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
            className="block w-full sm:w-auto pl-3 pr-8 py-2 border border-slate-200 rounded-lg text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
          >
            <option value="belum_diajukan">Belum Diajukan</option>
            <option value="sudah_diajukan">Sudah Diajukan</option>
            <option value="semua">Semua Transaksi</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative min-h-[400px]">
        
        {filteredData.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-1">Data tidak ditemukan</h3>
            <p className="text-slate-500 mb-6">
              {data.length === 0 
                ? "Anda belum pernah menginput nota apapun." 
                : "Tidak ada nota yang sesuai dengan pencarian atau filter Anda."}
            </p>
            {data.length === 0 && (
              <button onClick={() => router.push('/transactions/new')} className="btn-primary">
                Input Nota Sekarang
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto pb-24">
            <table className="data-table w-full relative">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="w-12 px-4 py-3">
                    <input 
                      type="checkbox" 
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={unassignedFilteredItems.length === 0}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 disabled:opacity-50"
                    />
                  </th>
                  <th className="text-left font-semibold text-sm text-slate-600 p-4">Tanggal</th>
                  <th className="text-left font-semibold text-sm text-slate-600 p-4">Keterangan</th>
                  <th className="text-left font-semibold text-sm text-slate-600 p-4">Vendor</th>
                  <th className="text-right font-semibold text-sm text-slate-600 p-4">Jumlah (Rp)</th>
                  <th className="text-center font-semibold text-sm text-slate-600 p-4">Status</th>
                  <th className="text-center font-semibold text-sm text-slate-600 p-4 w-16">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item) => {
                  const isAssigned = !!item.reimbursement_id
                  const isSelected = selectedIds.includes(item.id)

                  return (
                    <tr 
                      key={item.id} 
                      className={`border-b border-slate-100 transition-colors ${
                        isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                      } ${isAssigned ? 'opacity-70' : ''}`}
                      onClick={() => !isAssigned && toggleSelect(item.id)}
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox" 
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                          disabled={isAssigned}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 disabled:opacity-50"
                        />
                      </td>
                      <td className="p-4 text-slate-700 text-sm">
                        {new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-4 font-medium text-slate-900 text-sm">
                        {item.description}
                      </td>
                      <td className="p-4 text-slate-600 text-sm">
                        {item.vendor || '-'}
                      </td>
                      <td className="p-4 text-right font-semibold text-slate-900">
                        <div>{formatCurrency(item.amount)}</div>
                        {Boolean(item.bank_charges && Number(item.bank_charges) > 0) && (
                          <div className="text-[11px] font-normal text-amber-700">
                            BC: {formatCurrency(Number(item.bank_charges))}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        {isAssigned ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Sudah Diajukan
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                            Belum Diajukan
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {isAssigned ? (
                          <span 
                            title="Nota yang sudah diajukan tidak dapat dihapus"
                            className="inline-flex p-1.5 text-slate-300 cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: "single", item })}
                            title="Hapus transaksi"
                            className="inline-flex p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Floating Action Bar */}
        {selectedIds.length > 0 && (
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] flex justify-between items-center animate-slide-up z-20">
            <div className="flex items-center">
              <div className="bg-blue-100 text-blue-700 w-8 h-8 rounded-full flex items-center justify-center font-bold mr-3">
                {selectedIds.length}
              </div>
              <span className="text-slate-700 font-medium">Nota dipilih</span>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const selectedItems = data.filter((i) => selectedIds.includes(i.id))
                  const total = selectedItems.reduce((acc, curr) => acc + Number(curr.amount || 0), 0)
                  setDeleteTarget({
                    type: "bulk",
                    count: selectedIds.length,
                    totalAmount: total,
                  })
                }}
                className="px-4 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer bg-white shadow-xs"
              >
                <Trash2 className="w-4 h-4" />
                Hapus ({selectedIds.length})
              </button>

              <button 
                onClick={handleReimburse}
                className="btn-primary flex items-center bg-blue-600 hover:bg-blue-700 shadow-sm"
              >
                Reimburse Sekarang <ArrowRight className="w-4 h-4 ml-2" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 animate-scale-in relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Tombol Tutup X */}
            <button
              type="button"
              onClick={() => !isDeleting && setDeleteTarget(null)}
              disabled={isDeleting}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Icon Peringatan */}
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 mb-1">
              {deleteTarget.type === "single"
                ? "Hapus Transaksi?"
                : `Hapus ${deleteTarget.count} Transaksi?`}
            </h3>

            <p className="text-sm text-slate-500 mb-4 leading-relaxed">
              {deleteTarget.type === "single"
                ? "Apakah Anda yakin ingin menghapus transaksi ini dari daftar? Tindakan ini tidak dapat dibatalkan."
                : `Apakah Anda yakin ingin menghapus ${deleteTarget.count} transaksi yang dipilih? Tindakan ini tidak dapat dibatalkan.`}
            </p>

            {/* Detail ringkasan item yang akan dihapus */}
            {deleteTarget.type === "single" && deleteTarget.item && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 mb-6 space-y-1 text-sm">
                <div className="font-medium text-slate-900 line-clamp-1">
                  {deleteTarget.item.description}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{deleteTarget.item.vendor || "Tanpa Vendor"}</span>
                  <span className="font-semibold text-slate-800">
                    {formatCurrency(deleteTarget.item.amount)}
                  </span>
                </div>
              </div>
            )}

            {deleteTarget.type === "bulk" && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 mb-6 flex justify-between items-center text-sm">
                <span className="text-slate-600">Total Nominal:</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(deleteTarget.totalAmount || 0)}
                </span>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-medium text-sm transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Ya, Hapus
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

