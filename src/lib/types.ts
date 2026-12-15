export type Category = {
  id: string;
  slug: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
};

export type ProductOptionValue = {
  id: string;
  group_id: string;
  name: string;
  price_delta_fcfa: number;
  is_default: boolean;
  sort_order: number;
};

export type ProductOptionGroup = {
  id: string;
  product_id: string;
  name: string;
  is_required: boolean;
  max_selections: number;
  sort_order: number;
  values: ProductOptionValue[];
};

export type Product = {
  id: string;
  category_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  price_fcfa: number;
  image_url: string | null;
  is_available: boolean;
  is_popular: boolean;
  rating: number | null;
  reviews_count: number | null;
  sort_order: number;
  category: Pick<Category, "id" | "slug" | "name"> | null;
  has_options?: boolean;
};

export type ProductDetail = Product & {
  option_groups: ProductOptionGroup[];
};

export type PromotionPlacement = "hero" | "offer";

export type Promotion = {
  id: string;
  title: string;
  subtitle: string | null;
  badge: string | null;
  image_url: string | null;
  cta_label: string;
  cta_href: string;
  placement: PromotionPlacement;
  theme: "dark" | "cream" | "leaf";
  sort_order: number;
  is_active: boolean;
};

export type DeliveryZone = {
  id: string;
  name: string;
  fee_fcfa: number;
  is_active: boolean;
  sort_order: number;
};

export type StoreSettings = {
  delivery_fee_fcfa: number;
  free_delivery_threshold_fcfa: number;
  restaurant_phone: string;
  restaurant_address: string;
  restaurant_hours: string;
  instagram_url: string;
  whatsapp_url: string;
};

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "delivering"
  | "delivered"
  | "cancelled";

export type Driver = {
  id: string;
  first_name: string;
  last_name: string;
  whatsapp_number: string;
  identity_type: string;
  identity_number: string;
  identity_notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type DriverOption = Pick<
  Driver,
  "id" | "first_name" | "last_name" | "whatsapp_number" | "is_active"
>;

export type AdminNotification = {
  id: string;
  order_id: string | null;
  type: string;
  title: string;
  order_number: string;
  customer_name: string;
  driver_name: string | null;
  amount_fcfa: number | null;
  delivered_at: string;
  is_read: boolean;
  created_at: string;
};

export type FulfillmentType = "delivery" | "pickup";

export type OrderItemOption = {
  group_id: string;
  group_name: string;
  value_id: string;
  value_name: string;
  price_delta_fcfa: number;
};

export type OrderItem = {
  id: string;
  product_id: string | null;
  product_name: string;
  unit_price_fcfa: number;
  quantity: number;
  line_total_fcfa: number;
  options: OrderItemOption[];
};

export type Order = {
  id: string;
  order_number: string;
  tracking_token: string;
  customer_name: string;
  phone: string;
  neighborhood: string;
  address: string | null;
  notes: string | null;
  fulfillment: FulfillmentType;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  driver_id: string | null;
  driver_name: string | null;
  dispatched_at: string | null;
  delivery_confirmation_token: string | null;
  delivery_confirmation_expires_at: string | null;
  delivery_confirmed_at: string | null;
  subtotal_fcfa: number;
  delivery_fee_fcfa: number;
  total_fcfa: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  events?: { status: OrderStatus; created_at: string }[];
};

export type PublicOrder = Omit<
  Order,
  | "id"
  | "tracking_token"
  | "phone"
  | "delivery_latitude"
  | "delivery_longitude"
  | "driver_id"
  | "driver_name"
  | "dispatched_at"
  | "delivery_confirmation_token"
  | "delivery_confirmation_expires_at"
  | "delivery_confirmed_at"
> & {
  phone_masked: string;
};

export type CartOption = {
  groupId: string;
  groupName: string;
  valueId: string;
  valueName: string;
  priceDeltaFcfa: number;
};

export type CartLine = {
  key: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  basePriceFcfa: number;
  unitPriceFcfa: number;
  quantity: number;
  options: CartOption[];
};

export type OrderPayload = {
  customerName: string;
  phone: string;
  neighborhood: string;
  address: string;
  notes: string;
  fulfillment: FulfillmentType;
  latitude?: number | null;
  longitude?: number | null;
  items: {
    productId: string;
    quantity: number;
    optionValueIds: string[];
  }[];
};
