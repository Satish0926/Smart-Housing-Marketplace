const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const compactInrFormatter = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1
});

export function formatCurrency(value) {
  return inrFormatter.format(Number(value || 0));
}

export function formatCompactCurrency(value) {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return inrFormatter.format(0);
  if (Math.abs(amount) < 100000) return inrFormatter.format(amount);
  return `INR ${compactInrFormatter.format(amount)}`;
}

/**
 * Returns a full tax + fee breakdown for a property purchase.
 * Rates are standard Indian real-estate transaction charges.
 */
export function calculateTaxBreakdown(price) {
  const base = Math.round(Number(price || 0));

  // Stamp duty: 5% (standard for most Indian states)
  const stampDuty = Math.round(base * 0.05);
  // Registration fee: 1% capped at ₹30,000
  const registrationFee = Math.min(Math.round(base * 0.01), 30000);
  // GST on under-construction: 5% — for ready-to-move we show 0 but keep the line
  const gst = Math.round(base * 0.05);
  // Legal / documentation charges (flat estimate)
  const legalCharges = 15000;
  // Platform service fee: 0.5% capped at ₹50,000
  const platformFee = Math.min(Math.round(base * 0.005), 50000);

  const totalTaxes = stampDuty + registrationFee + gst + legalCharges + platformFee;
  const totalPayable = base + totalTaxes;

  return {
    base,
    stampDuty,
    registrationFee,
    gst,
    legalCharges,
    platformFee,
    totalTaxes,
    totalPayable,
  };
}
