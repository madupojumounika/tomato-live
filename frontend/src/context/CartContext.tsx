import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface SelectedCustomization {
  group: string;
  option: string;
  priceDeltaCents: number;
}

export interface CartMenuItem {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  prep_minutes?: number;
  image_url?: string | null;
  is_veg?: boolean;
  delivery_fee_cents?: number;
  min_order_cents?: number;
}

export interface CartEntry {
  lineKey: string;
  item: CartMenuItem;
  qty: number;
  customizations: SelectedCustomization[];
  unitPriceCents: number;
}

interface CartState {
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantDeliveryFeeCents: number;
  restaurantMinOrderCents: number;
  entries: CartEntry[];
}

interface CartContextValue extends CartState {
  itemCount: number;
  subtotalCents: number;
  deliveryFeeCents: number;
  minOrderCents: number;
  belowMinOrder: boolean;
  totalCents: number;
  addItem: (
    item: CartMenuItem,
    restaurantName: string,
    qty?: number,
    customizations?: SelectedCustomization[]
  ) => void;
  updateQty: (lineKeyOrItemId: string, delta: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'tomato_live_cart_v2';

const CartContext = createContext<CartContextValue | undefined>(undefined);

function buildLineKey(itemId: string, customizations: SelectedCustomization[]): string {
  if (!customizations.length) return itemId;
  const sorted = [...customizations]
    .sort((a, b) => `${a.group}:${a.option}`.localeCompare(`${b.group}:${b.option}`))
    .map((c) => `${c.group}=${c.option}`)
    .join('|');
  return `${itemId}::${sorted}`;
}

function loadInitialCart(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        restaurantId: null,
        restaurantName: null,
        restaurantDeliveryFeeCents: 4000,
        restaurantMinOrderCents: 0,
        entries: []
      };
    }
    const parsed = JSON.parse(raw) as Partial<CartState>;
    if (!Array.isArray(parsed.entries)) {
      return {
        restaurantId: null,
        restaurantName: null,
        restaurantDeliveryFeeCents: 4000,
        restaurantMinOrderCents: 0,
        entries: []
      };
    }
    const normalizedEntries: CartEntry[] = parsed.entries.map((entry) => {
      const custs = Array.isArray(entry.customizations) ? entry.customizations : [];
      const delta = custs.reduce((sum, c) => sum + (c.priceDeltaCents || 0), 0);
      return {
        lineKey: entry.lineKey || buildLineKey(entry.item.id, custs),
        item: entry.item,
        qty: entry.qty,
        customizations: custs,
        unitPriceCents: entry.item.price_cents + delta
      };
    });
    return {
      restaurantId: parsed.restaurantId ?? null,
      restaurantName: parsed.restaurantName ?? null,
      restaurantDeliveryFeeCents:
        typeof parsed.restaurantDeliveryFeeCents === 'number' ? parsed.restaurantDeliveryFeeCents : 4000,
      restaurantMinOrderCents:
        typeof parsed.restaurantMinOrderCents === 'number' ? parsed.restaurantMinOrderCents : 0,
      entries: normalizedEntries
    };
  } catch {
    return {
      restaurantId: null,
      restaurantName: null,
      restaurantDeliveryFeeCents: 4000,
      restaurantMinOrderCents: 0,
      entries: []
    };
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CartState>(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const addItem = useCallback(
    (
      item: CartMenuItem,
      restaurantName: string,
      qty = 1,
      customizations: SelectedCustomization[] = []
    ) => {
      setState((prev) => {
        const isDifferentRest =
          prev.restaurantId && prev.restaurantId !== item.restaurant_id && prev.entries.length > 0;
        const baseEntries = isDifferentRest ? [] : prev.entries;
        const lineKey = buildLineKey(item.id, customizations);
        const deltaCents = customizations.reduce((sum, c) => sum + (c.priceDeltaCents || 0), 0);
        const unitPriceCents = item.price_cents + deltaCents;

        const existing = baseEntries.find((e) => e.lineKey === lineKey);
        const nextEntries = existing
          ? baseEntries.map((e) => (e.lineKey === lineKey ? { ...e, qty: e.qty + qty } : e))
          : [...baseEntries, { lineKey, item, qty, customizations, unitPriceCents }];

        return {
          restaurantId: item.restaurant_id,
          restaurantName,
          restaurantDeliveryFeeCents:
            typeof item.delivery_fee_cents === 'number'
              ? item.delivery_fee_cents
              : isDifferentRest
                ? 4000
                : prev.restaurantDeliveryFeeCents,
          restaurantMinOrderCents:
            typeof item.min_order_cents === 'number'
              ? item.min_order_cents
              : isDifferentRest
                ? 0
                : prev.restaurantMinOrderCents,
          entries: nextEntries.filter((e) => e.qty > 0)
        };
      });
    },
    []
  );

  const updateQty = useCallback((lineKeyOrItemId: string, delta: number) => {
    setState((prev) => {
      const hasExactLine = prev.entries.some((e) => e.lineKey === lineKeyOrItemId);
      const nextEntries = prev.entries
        .map((e) => {
          const matches = hasExactLine ? e.lineKey === lineKeyOrItemId : e.item.id === lineKeyOrItemId;
          return matches ? { ...e, qty: e.qty + delta } : e;
        })
        .filter((e) => e.qty > 0);
      return {
        restaurantId: nextEntries.length > 0 ? prev.restaurantId : null,
        restaurantName: nextEntries.length > 0 ? prev.restaurantName : null,
        restaurantDeliveryFeeCents:
          nextEntries.length > 0 ? prev.restaurantDeliveryFeeCents : 4000,
        restaurantMinOrderCents: nextEntries.length > 0 ? prev.restaurantMinOrderCents : 0,
        entries: nextEntries
      };
    });
  }, []);

  const clearCart = useCallback(() => {
    setState({
      restaurantId: null,
      restaurantName: null,
      restaurantDeliveryFeeCents: 4000,
      restaurantMinOrderCents: 0,
      entries: []
    });
  }, []);

  const itemCount = state.entries.reduce((sum, e) => sum + e.qty, 0);
  const subtotalCents = state.entries.reduce((sum, e) => sum + e.unitPriceCents * e.qty, 0);
  const deliveryFeeCents = itemCount > 0 ? state.restaurantDeliveryFeeCents : 0;
  const minOrderCents = itemCount > 0 ? state.restaurantMinOrderCents : 0;
  const belowMinOrder = itemCount > 0 && minOrderCents > 0 && subtotalCents < minOrderCents;
  const totalCents = subtotalCents + deliveryFeeCents;

  return (
    <CartContext.Provider
      value={{
        ...state,
        itemCount,
        subtotalCents,
        deliveryFeeCents,
        minOrderCents,
        belowMinOrder,
        totalCents,
        addItem,
        updateQty,
        clearCart
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
