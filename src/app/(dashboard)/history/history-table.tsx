"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { formatCurrency } from "@/lib/utils"
import { DownloadExcelButton } from "@/components/ui/download-excel-button"
import { 
  FileText, 
  ChevronRight, 
  Trash2, 
  AlertTriangle, 
  X, 
  Loader2 
} from "lucide-react"
import { toast } from "sonner"

export interface ReimbursementItem {
  id: string
  user_id: string
  period: string
  title: string
  status: string
  total_amount: number
  notes?: string | null
  admin_notes?: string | null
  created_at: string
  updated_at?: string
}

export function HistoryTable({ initialData }: { initialData: ReimbursementItem[] }) {
  const [data, setData] = useState<ReimbursementItem[]>(initialData)
  const [prevInitialData, setPrevInitialData] = useState<ReimbursementItem[]>(initialData)
  
  // State modal konfirmasi hapus
  const [deleteTarget, setDeleteTarget] = useState<ReimbursementItem | null>(null)
  const [deleteItems, setDeleteItems] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const router = useRouter()

  // Sinkronisasi data ketika initialData dari server berubah
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setData(initialData)
  }

  const handleOpenDeleteModal = (item: ReimbursementItem) => {
    setDeleteTarget(item)
    setDeleteItems(false)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)

    try {
      const url = `/api/reimbursements/${deleteTarget.id}?delete_items=${deleteItems}`
      const response = await fetch(url, {
        method: "DELETE",
      })

      if (!response.ok) {
        const resData = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(resData.error || "Gagal menghapus pengajuan")
      }

      setData((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      toast.success(
        deleteItems
          ? "Pengajuan dan semua nota terkait berhasil dihapus"
          : "Pengajuan berhasil dihapus (nota dikembalikan ke Belum Diajukan)"
      )
      setDeleteTarget(null)
      router.refresh()
    } catch (error: unknown) {
      const err = error as Error
      console.error("Error deleting reimbursement:", err)
      toast.error(err.message || "Gagal menghapus pengajuan")
    } finally {
      setIsDeleting(false)
    }
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-center">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <FileText className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-medium text-slate-900 mb-1">Belum ada data</h3>
        <p className="text-slate-500">Tidak ada catatan yang sesuai dengan kriteria.</p>
      </div>
    )
  }

  return (
    <>
      <table className="data-table w-full relative">
        <thead className="sticky top-0 z-10 shadow-xs bg-slate-50 border-b border-slate-200">
          <tr>
            <th className="p-4 text-left font-semibold text-sm text-slate-600">ID</th>
            <th className="p-4 text-left font-semibold text-sm text-slate-600">Tanggal Dicatat</th>
            <th className="p-4 text-left font-semibold text-sm text-slate-600">Periode</th>
            <th className="p-4 text-left font-semibold text-sm text-slate-600">Judul/Keterangan</th>
            <th className="p-4 text-right font-semibold text-sm text-slate-600">Total Nilai</th>
            <th className="p-4 text-center font-semibold text-sm text-slate-600 w-48">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50/80 transition-colors border-b border-slate-100">
              <td className="p-4 font-mono font-medium text-slate-900 text-sm">
                #{item.id.substring(0, 8).toUpperCase()}
              </td>
              <td className="p-4 text-slate-600 text-sm">
                {new Date(item.created_at).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </td>
              <td className="p-4 text-slate-600 text-sm">{item.period}</td>
              <td className="p-4 font-medium text-slate-900 text-sm">{item.title}</td>
              <td className="p-4 text-right font-bold text-slate-900 text-sm">
                {formatCurrency(item.total_amount)}
              </td>
              <td className="p-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  <Link
                    href={`/history/${item.id}`}
                    className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center transition-colors"
                  >
                    Detail <ChevronRight className="w-4 h-4 ml-0.5" />
                  </Link>

                  <DownloadExcelButton
                    reimbursement={item}
                    className="px-2.5 py-1 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-xs font-medium rounded-md flex items-center gap-1 transition-colors shadow-xs"
                  />

                  <button
                    type="button"
                    onClick={() => handleOpenDeleteModal(item)}
                    title="Hapus pengajuan ini"
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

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
              Hapus Pengajuan Reimbursement?
            </h3>

            <p className="text-sm text-slate-500 mb-4 leading-relaxed">
              Apakah Anda yakin ingin menghapus catatan pengajuan ini? Tindakan ini tidak dapat dibatalkan.
            </p>

            {/* Detail ringkasan pengajuan yang akan dihapus */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 mb-4 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-slate-500">
                  #{deleteTarget.id.substring(0, 8).toUpperCase()}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Periode: {deleteTarget.period}
                </span>
              </div>
              <div className="font-semibold text-slate-900 line-clamp-1">
                {deleteTarget.title}
              </div>
              <div className="text-right pt-1 border-t border-slate-200/60 font-bold text-slate-900">
                {formatCurrency(deleteTarget.total_amount)}
              </div>
            </div>

            {/* Checkbox opsi penanganan nota */}
            <div className="mb-6 bg-slate-50/70 p-3 rounded-xl border border-slate-200/60">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteItems}
                  onChange={(e) => setDeleteItems(e.target.checked)}
                  disabled={isDeleting}
                  className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4"
                />
                <div className="text-xs">
                  <span className="font-medium text-slate-800">
                    Hapus permanen juga semua nota di dalamnya
                  </span>
                  <p className="text-slate-500 mt-0.5">
                    {deleteItems
                      ? "Semua nota dalam pengajuan ini akan dihapus bersih dari sistem."
                      : "Nota akan dikembalikan ke status 'Belum Diajukan' di Riwayat Transaksi."}
                  </p>
                </div>
              </label>
            </div>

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
    </>
  )
}
