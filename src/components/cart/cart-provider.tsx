"use client";

// Le panier est hydraté depuis le stockage local après le montage : la lecture
// ne peut pas se faire pendant le rendu serveur. Les mises à jour d'état dans
// les effets ci-dessous sont donc intentionnelles.
/* eslint-disable react-hooks/set-state-in-effect */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CartLine, CartOption } from "@/lib/types";

const STORAGE_KEY = "speedrepas.cart.v1";

type Toast = { id: number; message: string; tone: "success" | "error" };

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  isOpen: boolean;
  mounted: boolean;
  addLine: (input: {
    productId: string;
    slug: string;
    name: string;
    imageUrl: string | null;
    basePriceFcfa: number;
    quantity: number;
    options: CartOption[];
  }) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
  showToast: (message: string, tone?: Toast["tone"]) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function lineKey(productId: string, optionValueIds: string[]) {
  return `${productId}:${[...optionValueIds].sort().join("|")}`;
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as CartLine;
  return (
    typeof line.key === "string" &&
    typeof line.productId === "string" &&
    typeof line.name === "string" &&
    typeof line.unitPriceFcfa === "number" &&
    typeof line.quantity === "number" &&
    Array.isArray(line.options)
  );
}

export function CartProvider({
  children,
  defaultDeliveryFee,
  freeDeliveryThreshold,
}: {
  children: React.ReactNode;
  defaultDeliveryFee: number;
  freeDeliveryThreshold: number;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setLines(parsed.filter(isCartLine));
      }
    } catch {
      // Panier local illisible : on repart d'un panier vide.
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, mounted]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (Array.isArray(parsed)) setLines(parsed.filter(isCartLine));
      } catch {
        // Ignore les valeurs corrompues.
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const showToast = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = ++toastId.current;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3200);
  }, []);

  const addLine = useCallback<CartContextValue["addLine"]>(
    (input) => {
      const optionValueIds = input.options.map((option) => option.valueId);
      const key = lineKey(input.productId, optionValueIds);
      const optionsDelta = input.options.reduce(
        (sum, option) => sum + option.priceDeltaFcfa,
        0,
      );
      const unitPriceFcfa = input.basePriceFcfa + optionsDelta;

      setLines((current) => {
        const existing = current.find((line) => line.key === key);
        if (existing) {
          return current.map((line) =>
            line.key === key
              ? {
                  ...line,
                  quantity: Math.min(20, line.quantity + input.quantity),
                }
              : line,
          );
        }
        return [
          ...current,
          {
            key,
            productId: input.productId,
            slug: input.slug,
            name: input.name,
            imageUrl: input.imageUrl,
            basePriceFcfa: input.basePriceFcfa,
            unitPriceFcfa,
            quantity: Math.min(20, input.quantity),
            options: input.options,
          },
        ];
      });
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(12);
        } catch {
          // Retour haptique indisponible (iOS).
        }
      }
      showToast(`${input.name} ajouté au panier`);
    },
    [showToast],
  );

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) =>
            line.key === key
              ? { ...line, quantity: Math.min(20, quantity) }
              : line,
          ),
    );
  }, []);

  const removeLine = useCallback((key: string) => {
    setLines((current) => current.filter((line) => line.key !== key));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.unitPriceFcfa * line.quantity, 0),
    [lines],
  );
  const count = useMemo(
    () => lines.reduce((sum, line) => sum + line.quantity, 0),
    [lines],
  );
  const deliveryFee =
    subtotal > 0 && freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold
      ? 0
      : subtotal > 0
        ? defaultDeliveryFee
        : 0;

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      isOpen,
      mounted,
      addLine,
      setQuantity,
      removeLine,
      clear,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      showToast,
    }),
    [
      lines,
      count,
      subtotal,
      deliveryFee,
      isOpen,
      mounted,
      addLine,
      setQuantity,
      removeLine,
      clear,
      showToast,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-8"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-lift ${
              toast.tone === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-ink/10 bg-ink text-cream"
            }`}
          >
            <span className="grid size-5 place-items-center rounded-full bg-orange text-[11px] text-white">
              ✓
            </span>
            {toast.message}
          </div>
        ))}
      </div>
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart doit être utilisé dans CartProvider.");
  return context;
}
