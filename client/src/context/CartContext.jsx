import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { getPricingMeta } from '../components/PriceDisplay';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback((product, qty = 1, { showDrawer = true } = {}) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.qty + qty);
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, product, qty: nextQty } : i
        );
      }
      return [...prev, { product, qty: Math.min(product.stock, qty) }];
    });
    if (showDrawer) {
      setIsDrawerOpen(true);
    }
  }, []);

  const updateQty = useCallback((productId, qty) => {
    setItems((prev) => {
      if (qty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) =>
        i.product.id === productId
          ? { ...i, qty: Math.min(i.product.stock, qty) }
          : i
      );
    });
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const summary = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.qty, 0);
    const subtotalPaise = items.reduce(
      (sum, i) => sum + i.product.pricePaise * i.qty,
      0
    );
    const totalMrpPaise = items.reduce((sum, i) => {
      const meta = getPricingMeta(i.product);
      return sum + meta.mrpPaise * i.qty;
    }, 0);
    const totalSavingsPaise = Math.max(0, totalMrpPaise - subtotalPaise);
    // Client preview mirrors backend rules — backend always recalculates authoritatively
    const taxPaise = Math.round(subtotalPaise * 0.18);
    const shippingPaise = subtotalPaise === 0 || subtotalPaise >= 199900 ? 0 : 9900;
    const totalPaise = subtotalPaise + taxPaise + shippingPaise;
    return {
      count,
      subtotalPaise,
      totalMrpPaise,
      totalSavingsPaise,
      taxPaise,
      shippingPaise,
      totalPaise,
    };
  }, [items]);

  const value = {
    items,
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    ...summary,
    addItem,
    updateQty,
    removeItem,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
