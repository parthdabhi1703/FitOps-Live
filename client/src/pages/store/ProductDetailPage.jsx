import {
  ArrowLeft,
  LifeBuoy,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { PriceDisplay } from '../../components/PriceDisplay';
import { ProductArtwork } from '../../components/ProductArtwork';
import { ProductCard } from '../../components/ProductCard';
import { useCart } from '../../context/CartContext';
import { formatInr } from '../../utils/format';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    setQty(1);
    apiRequest(`/products/${id}`, { auth: false })
      .then(async (res) => {
        const current = res.data.product;
        setProduct(current);
        try {
          const relRes = await apiRequest(
            `/products?category=${encodeURIComponent(current.category)}&limit=4`,
            { auth: false }
          );
          setRelated((relRes.data || []).filter((p) => p.id !== current.id).slice(0, 3));
        } catch {
          setRelated([]);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  function handleAddToCart(goToCart = false) {
    if (!product || product.stock === 0) return;
    addItem(product, qty);
    if (goToCart) {
      navigate('/store/cart');
      return;
    }
    setNotice(`Added ${qty} × "${product.name}" to your cart.`);
    setTimeout(() => setNotice(''), 2500);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-[460px] animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16">
        <Alert type="error" message={error || 'Product not found.'} />
        <Link to="/store" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const outOfStock = product.stock === 0;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:space-y-14 sm:px-6 sm:py-10 lg:px-8">
      <div className="space-y-4">
        <Link
          to="/store"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalogue
        </Link>

        <Alert type="success" message={notice} onDismiss={() => setNotice('')} />

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="aspect-[4/3] w-full bg-slate-100">
              <ProductArtwork product={product} className="h-full w-full object-cover" />
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-5 sm:space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/store?category=${encodeURIComponent(product.category)}`}
                  className="text-xs font-semibold uppercase tracking-widest text-emerald-700 hover:underline"
                >
                  {product.category}
                </Link>
                <span className="text-slate-300">•</span>
                <span className="font-mono text-xs text-slate-400">SKU: {product.sku}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {product.name}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <PriceDisplay product={product} size="lg" />
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-500">+ 18% GST at checkout</span>
                  {outOfStock ? (
                    <Badge value="cancelled" label="Out of stock" />
                  ) : product.stock <= 10 ? (
                    <Badge value="pending" label={`Low stock: ${product.stock} left`} />
                  ) : (
                    <Badge value="active" label={`${product.stock} available`} />
                  )}
                </div>
              </div>
            </div>

            <p className="text-base leading-relaxed text-slate-600">
              {product.description ||
                'Crafted for consistent training routines. Live inventory and server-side checkout pricing apply.'}
            </p>

            {/* Quantity & CTAs */}
            <div className="space-y-4 border-y border-slate-200 py-6">
              <div className="flex items-center gap-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Quantity
                </span>
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
                  <button
                    type="button"
                    disabled={outOfStock || qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-12 text-center text-sm font-semibold tabular-nums">
                    {outOfStock ? 0 : qty}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || qty >= product.stock}
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAddToCart(false)}
                  className="btn-accent flex-1 py-3"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {outOfStock ? 'Out of stock' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAddToCart(true)}
                  className="btn-primary flex-1 py-3"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Policy highlights */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-start gap-2.5 rounded-xl bg-white p-3.5 ring-1 ring-slate-200">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Free Shipping</p>
                  <p className="text-slate-500">Orders ₹1,999+ (else ₹99)</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-white p-3.5 ring-1 ring-slate-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Verified Stock</p>
                  <p className="text-slate-500">Atomic server deduction</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-white p-3.5 ring-1 ring-slate-200">
                <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Easy Support</p>
                  <p className="text-slate-500">7-day unopened return tickets</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-6 border-t border-slate-200 pt-10">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Related in {product.category}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onAdd={(p) => {
                  addItem(p, 1);
                  setNotice(`Added "${p.name}" to your cart.`);
                  setTimeout(() => setNotice(''), 2500);
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
