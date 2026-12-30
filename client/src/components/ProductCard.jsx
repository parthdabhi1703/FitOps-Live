import { memo } from 'react';
import { Eye, ShoppingBag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from './Badge';
import { getPricingMeta, PriceDisplay } from './PriceDisplay';
import { ProductArtwork } from './ProductArtwork';

export const ProductCard = memo(function ProductCard({ product, onAdd }) {
  const { t } = useTranslation();
  const outOfStock = product.stock === 0;
  const lowStock = product.stock > 0 && product.stock <= 10;
  const meta = getPricingMeta(product);
  const hasDiscount = meta.hasDiscount;

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg">
      <Link
        to={`/store/products/${product.id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-slate-100"
      >
        <ProductArtwork
          product={product}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute left-1.5 top-1.5 flex flex-wrap gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
          {hasDiscount && (
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm sm:px-2.5 sm:text-[11px]">
              {product.discountPercent}% {t('common.off')}
            </span>
          )}
          {outOfStock ? (
            <Badge value="cancelled" label={t('common.outOfStock')} className="!px-1.5 !text-[10px] sm:!px-2.5 sm:!text-xs" />
          ) : lowStock ? (
            <Badge value="pending" label={`${product.stock} left`} className="!px-1.5 !text-[10px] sm:!px-2.5 sm:!text-xs" />
          ) : (
            <Badge value="active" label={t('common.inStock')} className="hidden sm:inline-flex" />
          )}
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-5">
        <div className="mb-1 flex items-center justify-between gap-1">
          <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-emerald-700 sm:text-[11px]">
            {product.category}
          </span>
          <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
            {product.sku}
          </span>
        </div>

        <Link to={`/store/products/${product.id}`}>
          <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 transition group-hover:text-emerald-700 sm:text-base">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1 hidden line-clamp-2 flex-1 text-sm leading-relaxed text-slate-500 sm:block">
          {product.description || 'Lab-tested quality designed for everyday training and recovery.'}
        </p>

        <div className="mt-auto pt-2.5 sm:mt-4 sm:border-t sm:border-slate-100 sm:pt-3.5">
          <PriceDisplay product={product} size="md" />
        </div>

        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:mt-3 sm:grid-cols-2 sm:gap-2">
          <Link
            to={`/store/products/${product.id}`}
            className="hidden items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:inline-flex"
          >
            <Eye className="h-3.5 w-3.5" />
            {t('common.details')}
          </Link>
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAdd(product)}
            className="inline-flex min-h-[38px] w-full min-w-0 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 py-2 text-[11px] font-semibold leading-tight text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:gap-1.5 sm:px-2.5 sm:text-xs"
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{outOfStock ? t('common.soldOut') : t('common.addToCart')}</span>
          </button>
        </div>
      </div>
    </article>
  );
});
