
export enum BusinessMode {
  DIGITAL = 'DIGITAL',
  OFFLINE = 'OFFLINE'
}

export type UserRole = 'owner' | 'staff' | 'marketer' | 'superadmin';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  businessMode: BusinessMode;
  createdAt: string;
}

export enum LeadStatus {
  NEW = 'New Lead',
  ENGAGED = 'Engaged',
  WARM = 'Warm',
  HOT = 'Hot',
  CLOSING = 'Closing',
  CLOSED = 'Closed'
}

export interface LeadFormResponses {
  trigger: string; // What made you click?
  perception: string; // What do you imagine about the product?
  problem: string; // What problem do you want to solve?
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  status: LeadStatus;
  responses: LeadFormResponses;
  tags: string[];
  createdAt: string;
  score: number;
}

export interface Prospect {
  name: string;
  industry: string;
  description: string;
  website: string;
  contact_info: string;
  location: string;
}

export interface Supplier {
  id: string;
  name: string; // e.g., UD. Sayur Segar
  contactPerson: string;
  phone: string; // WhatsApp number
  address: string;
  category: string; // e.g., Bahan Baku, Packaging
  paymentTerm: 'Cash' | 'Tempo 7 Hari' | 'Tempo 14 Hari' | 'Tempo 30 Hari';
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  price: number; // Harga Jual
  cost: number; // HPP (Harga Modal)
  stock: number;
  minStock: number; // Batas stok tipis
  unit: string; // kg, pcs, liter, karton
  supplierId: string;
  imageUrl?: string; // Optional URL for product image
  videoUrl?: string; // Optional URL for product video
}

export interface GeneratedContent {
  day: number;
  type: 'EMAIL' | 'WHATSAPP';
  category: 'Nurturing' | 'Education' | 'Storytelling' | 'Softsell' | 'Promo' | 'FAQ';
  subject?: string; // For email
  content: string;
}

export interface ProductContext {
  name: string;
  description: string;
  targetAudience: string;
  price: string;
}

// MARKET TRENDS INTERFACES
export interface TrendItem {
  title: string;
  region: string;
  volume: string; // e.g., "High", "10k searches"
  insight: string; // Short reason why it's trending
  source_tip: string; // How to verify/access this data
}

export interface MarketTrends {
  products: TrendItem[];
  services: TrendItem[];
  complaints: TrendItem[];
  wishes: TrendItem[];
}

export interface BusinessSolution {
  productName: string;
  concept: string; // The "Vehicle"
  targetMarket: string;
  usp: string; // Unique Selling Proposition
  pricingStrategy: string;
  marketingAngle: string; // "From Pain to Hope" hook
}
