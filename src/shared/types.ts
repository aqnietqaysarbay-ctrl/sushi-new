export interface MenuItem {
  id: string;
  img: string;
  name: string;
  price: number;
  portion: string;
  taste: string;
  spiciness: string;
  ingredients: string;
  weight: string;
}

export type OrderExtra = "cola" | "miso_soup";
export type Fulfillment = "delivery" | "pickup" | "dine_in";
export type DeliverySpeed = "standard" | "express";
export type PaymentMethod = "cash" | "card_on_delivery" | "at_counter";

export interface OrderRequest {
  items: Array<{ productId: string; quantity: number }>;
  sauce: "soy" | "spicy" | "eel";
  extras: OrderExtra[];
  fulfillment: Fulfillment;
  deliverySpeed: DeliverySpeed;
  orderTiming: "asap" | "scheduled";
  scheduledAt?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  address?: string;
  tableNumber?: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  cutlery: boolean;
}

export interface Order extends OrderRequest {
  id: string;
  createdAt: string;
  itemsTotal: number;
  deliveryFee: number;
  total: number;
}

export interface ContactInquiry {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  message: string;
}
