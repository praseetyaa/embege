-- Migration: Add bank_charges column to reimbursement_items
-- Run this in Supabase SQL Editor

ALTER TABLE reimbursement_items
  ADD COLUMN IF NOT EXISTS bank_charges DECIMAL(12, 2) DEFAULT 0 NOT NULL;
