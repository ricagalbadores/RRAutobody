import { useState } from 'react';
import { Check, Copy, ExternalLink, Printer, Receipt, ShieldCheck, X } from 'lucide-react';

export interface ReceiptModalData {
  receiptNumber: string;
  squarePaymentId?: string;
  paymentProvider?: string;
  paymentStatus?: string;
  receiptUrl?: string;
  title: string;
  category?: string;
  buyerName: string;
  providerName: string;
  quantityOrHoursLabel: string;
  unitRateUsd?: number;
  grossAmount: number;
  commissionPct: number;
  platformFee: number;
  netAmount: number;
  notes?: string;
}

interface ReceiptModalProps {
  receipt: ReceiptModalData | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  if (!receipt) return null;

  const isLiveSquare = receipt.paymentProvider === 'square';
  const copySummary = [
    `R&R AUTOBODY — OFFICIAL SQUARE RECEIPT`,
    `Receipt #: ${receipt.receiptNumber}`,
    `Method: ${isLiveSquare ? 'Square Online Checkout' : 'Square Merchant Ledger'}`,
    receipt.squarePaymentId ? `Square Ref: ${receipt.squarePaymentId}` : '',
    `Item/Service: ${receipt.title}`,
    `Detail: ${receipt.quantityOrHoursLabel}`,
    `Buyer/Client: ${receipt.buyerName}`,
    `Provider/Seller: ${receipt.providerName}`,
    `Gross Total: $${receipt.grossAmount.toFixed(2)}`,
    `App Developer / Admin Fee (${receipt.commissionPct}%): $${receipt.platformFee.toFixed(2)}`,
    `Provider Net Payout: $${receipt.netAmount.toFixed(2)}`,
    receipt.receiptUrl ? `Square Link: ${receipt.receiptUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copySummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/30 flex items-center justify-center">
              <Receipt className="w-5 h-5 text-[#d4af37]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Square Official Receipt</h3>
              <p className="text-xs font-mono text-[#d4af37]">{receipt.receiptNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#9ca3af] hover:text-white"
            aria-label="Close receipt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9ca3af]">Payment Processor</span>
            <span className="font-mono text-emerald-300 font-semibold">
              {isLiveSquare ? 'Square Online Checkout' : 'Square Merchant Ledger'}
            </span>
          </div>
          {receipt.squarePaymentId && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#9ca3af]">Square Transaction ID</span>
              <span className="font-mono text-white truncate max-w-[200px]">
                {receipt.squarePaymentId}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9ca3af]">Status</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono uppercase">
              {receipt.paymentStatus || 'paid'}
            </span>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[#9ca3af]">Service / Product</span>
            <span className="text-white font-semibold text-right">{receipt.title}</span>
          </div>
          {receipt.category && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#9ca3af]">Category</span>
              <span className="text-[#d1d5db]">{receipt.category}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9ca3af]">Units / Duration</span>
            <span className="font-mono text-white">{receipt.quantityOrHoursLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9ca3af]">Customer / Buyer</span>
            <span className="text-white">{receipt.buyerName}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#9ca3af]">Provider / Seller</span>
            <span className="text-white">{receipt.providerName}</span>
          </div>
          {receipt.notes && (
            <div className="p-2 rounded bg-[#0a0b0e] border border-white/10 text-[11px] text-[#9ca3af]">
              {receipt.notes}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-lg bg-[#0a0b0e] border border-[#d4af37]/30 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#9ca3af]">Gross Paid</span>
            <span className="font-mono font-bold text-white tabular-nums text-sm">
              ${receipt.grossAmount.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#93c5fd] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin / Developer Fee ({receipt.commissionPct}%)
            </span>
            <span className="font-mono font-bold text-[#d4af37] tabular-nums">
              ${receipt.platformFee.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-white/10 pt-1.5">
            <span className="text-[#9ca3af]">Seller / Talent Net Payout</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">
              ${receipt.netAmount.toFixed(2)}
            </span>
          </div>
        </div>

        {receipt.receiptUrl && (
          <a
            href={receipt.receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open Square Checkout / Receipt Link
          </a>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Receipt'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
