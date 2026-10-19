import { z } from "zod";

export const profileSchema = z.object({
  department: z.string().min(1, "Departemen harus diisi"),
  bank_name: z.string().min(1, "Nama bank harus diisi"),
  bank_account: z.string().min(5, "Nomor rekening minimal 5 digit"),
  signature_url: z.string().nullable().optional(),
});

export const reimbursementItemSchema = z.object({
  id: z.string().optional(),
  date: z.string(),
  description: z.string().min(1, "Keterangan harus diisi"),
  category: z.string().nullable().optional(),
  category_id: z.string().nullable().optional(),
  vendor: z.string().nullable().optional(),
  amount: z.coerce.number().positive("Nominal harus positif"),
  bank_charges: z.coerce.number().optional().default(0),
  receipt_url: z.string().nullable().optional(),
  evidence_urls: z.array(z.string()).optional(),
});

export const reimbursementSchema = z.object({
  title: z.string().min(1, "Judul pengajuan harus diisi"),
  period: z.string().min(1, "Periode harus dipilih"),
  notes: z.string().optional(),
  total_amount: z.coerce.number(),
  items: z.array(reimbursementItemSchema).min(1, "Minimal harus ada 1 item"),
});

export const adminActionSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  admin_notes: z.string().optional(),
});
