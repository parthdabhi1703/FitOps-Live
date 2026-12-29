export function formatInrExact(paise) {
  const amount = Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatSavedShort(paise) {
  const amount = Number(paise || 0) / 100;
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.001;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `₹${formatted}/-`;
}

/**
 * Uses strictly backend-provided fields (pricePaise, mrpPaise, savingsPaise, discountPercent).
 * Never invents fake discounts.
 */
export function getPricingMeta(product) {
  const pricePaise = Number(product?.pricePaise || 0);
  const mrpPaise = Number(product?.mrpPaise ?? pricePaise);
  const effectiveMrpPaise = mrpPaise >= pricePaise ? mrpPaise : pricePaise;
  const savingsPaise =
    typeof product?.savingsPaise === 'number'
      ? Math.max(0, product.savingsPaise)
      : Math.max(0, effectiveMrpPaise - pricePaise);
  const discountPercent =
    typeof product?.discountPercent === 'number'
      ? product.discountPercent
      : effectiveMrpPaise > 0 && savingsPaise > 0
        ? Math.round((savingsPaise / effectiveMrpPaise) * 100)
        : 0;
  return {
    pricePaise,
    mrpPaise: effectiveMrpPaise,
    savingsPaise,
    discountPercent,
    hasDiscount: savingsPaise > 0 && discountPercent > 0,
  };
}

export function PriceDisplay({
  product,
  size = 'md',
  showSaveLine = true,
  compact = false,
  qty = 1,
}) {
  const meta = getPricingMeta(product);
  const price = meta.pricePaise * qty;
  const mrp = meta.mrpPaise * qty;
  const savings = meta.savingsPaise * qty;

  const priceCls = {
    sm: 'text-[13px] sm:text-sm font-bold tabular-nums text-slate-900',
    md: 'text-sm sm:text-lg font-bold tabular-nums text-slate-900',
    lg: 'text-2xl sm:text-3xl font-bold tabular-nums text-slate-950',
  }[size];

  const mrpCls = {
    sm: 'text-[10px] sm:text-[11px] text-slate-400 line-through tabular-nums',
    md: 'text-[11px] sm:text-xs text-slate-400 line-through tabular-nums',
    lg: 'text-sm sm:text-base text-slate-400 line-through tabular-nums',
  }[size];

  return (
    <div className="min-w-0 space-y-0.5">
      <div className={`flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${compact ? 'justify-end' : ''}`}>
        <span className={priceCls}>{formatInrExact(price)}</span>
        {meta.hasDiscount && (
          <span className={mrpCls} title={`MRP ${formatInrExact(mrp)}`}>
            {formatInrExact(mrp)}
          </span>
        )}
      </div>
      {showSaveLine && meta.hasDiscount && (
        <p className={`break-words text-[10px] font-semibold leading-tight text-emerald-700 sm:text-[11px] ${compact ? 'text-right' : ''}`}>
          {compact
            ? `Saved ${formatSavedShort(savings)}`
            : `You saved ${formatSavedShort(savings)} 🥳 · ${meta.discountPercent}% OFF`}
        </p>
      )}
    </div>
  );
}
