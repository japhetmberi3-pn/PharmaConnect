// Types alignés sur les réponses JSON de mon-backend (Laravel).
// Correspondance métier : Shop = pharmacie, Product = médicament,
// rôle "vendeur" = pharmacien, Order = réservation / commande.

export type Role = "client" | "vendeur" | "seller" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  profile_photo?: string | null;
  /** URL publique de la photo de profil (null : initiale affichée). */
  profile_photo_url?: string | null;
  created_at?: string;
}

export interface Pharmacy {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  /** Certification PharmaConnect (à partir de 50 produits en vente). */
  certified_at?: string | null;
  /** Seuil de certification (fiche de sa propre pharmacie). */
  certification_threshold?: number;
  /** Position GPS (null : pas encore placée sur la carte). */
  latitude?: number | null;
  longitude?: number | null;
  /** Distance au visiteur en km, avec « autour de moi » (?lat=&lng=). */
  distance_km?: number | null;
  /** De garde en ce moment (calendrier publié par PharmaConnect). */
  on_duty?: boolean;
  /** Garde en cours ou prochaine garde (fiche de la pharmacie). */
  next_duty?: { starts_at: string; ends_at: string; note: string | null } | null;
  created_at: string;
  updated_at: string;
  products?: Medicine[];
}

export interface Medicine {
  id: number;
  user_id: number;
  shop_id: number | null;
  name: string;
  description: string | null;
  price: string | number;
  stock: number;
  /** URL publique de la photo du produit (null : pictogramme). */
  image_url?: string | null;
  /** Fiche réglementaire (renseignée par la pharmacie ou le back-office). */
  dci?: string | null;
  dosage?: string | null;
  form?: string | null;
  packaging?: string | null;
  laboratory?: string | null;
  barcode?: string | null;
  prescription_required?: boolean;
  /** Produit retiré de la vente. */
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
  user?: User;
  shop?: Pharmacy | null;
  /** Même médicament dans les autres pharmacies (listes /products/browse). */
  comparison?: { pharmacies: number; in_stock: number; min_price: number } | null;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  price: string | number;
  product?: Medicine | null;
}

/** État de l'ordonnance jointe (le fichier se lit à part, droits vérifiés). */
export interface PrescriptionInfo {
  status: "pending" | "accepted" | "rejected";
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  mime: string;
  available: boolean;
}

export interface Order {
  prescription_info?: PrescriptionInfo | null;
  /** Listes : état de l'ordonnance jointe. */
  prescription?: { status: PrescriptionInfo["status"] } | null;
  awaiting_payment?: boolean;
  promo_code?: string | null;
  /** Remise du code promo sur les articles (FCFA). */
  discount?: number | string;
  id: number;
  user_id: number;
  status: OrderStatus;
  /** N° de suivi (ex. PC-2612-K7M4XQ), imprimé sur le reçu. */
  tracking_number: string | null;
  order_type: "purchase" | "delivery";
  payment_method?: string;
  payment_status?: "pending" | "paid" | "refunded";
  paid_at?: string | null;
  recipient_name: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  address: string | null;
  address_details: string | null;
  delivery_note: string | null;
  delivery_date: string | null;
  delivery_time: string | null;
  /** Livraison : to_assign, assigned, on_the_way, delivered, failed. */
  delivery_status?: DeliveryStatus | null;
  /** Code à 4 chiffres que le client donne au livreur (visible seulement par le client). */
  delivery_code?: string | null;
  delivery_fee?: number;
  delivery_method_name?: string | null;
  out_for_delivery_at?: string | null;
  delivered_at?: string | null;
  delivery_failed_reason?: string | null;
  courier?: { id: number; name: string; phone: string; vehicle: string | null } | null;
  created_at: string;
  updated_at: string;
  user?: User;
  items: OrderItem[];
}

export type DeliveryStatus = "to_assign" | "assigned" | "on_the_way" | "delivered" | "failed";

/** Mode de paiement proposé au client (GET /payment-methods?all=1). */
export interface PaymentMethodOption {
  code: string;
  name: string;
  description: string | null;
  enabled: boolean;
  coming_soon: boolean;
}

export interface CartItem {
  id: number;
  cart_id: number;
  product_id: number;
  quantity: number;
  product: Medicine;
}

export interface AppNotification {
  id: string;
  data: { type: string; message: string; [k: string]: unknown };
  read_at: string | null;
  created_at: string;
}

export interface ChatUser extends User {
  is_online?: boolean;
  profile_photo_url?: string | null;
}

export interface Conversation {
  id: number;
  created_at: string;
  updated_at: string;
  unread_count?: number;
  participants: ChatUser[];
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_id: number;
  message: string;
  /** Pièce jointe (photo, image, document) : `url` est une route de l'API, à ouvrir avec le jeton. */
  attachment?: ChatAttachment | null;
  read_at: string | null;
  created_at: string;
  sender?: User;
}

export interface ChatAttachment {
  name: string;
  mime: string;
  size: number;
  is_image: boolean;
  url: string;
}

/** Suivi d'un e-mail envoyé par le Gmail expéditeur (EmailLog côté backend). */
export interface EmailLog {
  id: number;
  order_id: number | null;
  user_id: number | null;
  email: string;
  audience: "client" | "vendeur" | "admin";
  status: "sent" | "pending" | "failed";
  attempts: number;
  sent_at: string | null;
  opened_at: string | null;
  last_opened_at: string | null;
  open_count: number;
  created_at: string;
  user?: { id: number; name: string; role: Role } | null;
}

export type LogLevel = "info" | "warning" | "error";

/** Entrée du journal d'activité (ActivityLog côté backend). */
export interface ActivityLog {
  id: number;
  user_id: number | null;
  level: LogLevel;
  category: string;
  action: string;
  description: string;
  method: string | null;
  path: string | null;
  status: number | null;
  ip: string | null;
  user_agent: string | null;
  meta: { email?: string; route?: Record<string, unknown> } | null;
  created_at: string;
  user?: { id: number; name: string; email: string; role: Role } | null;
}

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  user_id?: number;
  product_id?: number;
  user?: { id: number; name: string };
  product?: { id: number; name: string; shop_id: number | null; shop?: { id: number; name: string } | null } | null;
}

export type AuditEvent = "created" | "updated" | "deleted";

/** Entrée du journal d'audit (AuditLog côté backend). */
export interface AuditLog {
  id: number;
  user_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  event: AuditEvent;
  auditable_type: string;
  auditable_id: number;
  auditable_label: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  url: string | null;
  created_at: string;
}

export type FeedbackType = "suggestion" | "bug" | "plainte" | "compliment" | "autre";
export type FeedbackStatus = "new" | "in_progress" | "resolved";

/** Retour sur la plateforme (Feedback côté backend). */
export interface Feedback {
  id: number;
  user_id: number | null;
  name: string | null;
  email: string | null;
  type: FeedbackType;
  rating: number | null;
  message: string;
  page: string | null;
  status: FeedbackStatus;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  user?: { id: number; name: string; email: string; role: Role } | null;
}

export interface MonthlySales {
  mois: string;
  ca: number;
}

export interface MonthlyOrders {
  mois: string;
  commandes: number;
}

export interface PharmacyDashboard {
  produits: number;
  commandes: number;
  chiffre_affaires: number;
  ventes_mensuelles: MonthlySales[];
  commandes_mensuelles: MonthlyOrders[];
  top_produits: { product_id: number; nom: string | null; quantite_vendue: number }[];
}

export interface AdminDashboard {
  clients: number;
  vendeurs: number;
  admins: number;
  produits: number;
  commandes: number;
  chiffre_affaires: number;
  ventes_mensuelles: MonthlySales[];
  commandes_mensuelles: MonthlyOrders[];
}

/** Une période de garde publiée (GET /duty). */
export interface DutyShift {
  id: number;
  starts_at: string;
  ends_at: string;
  note: string | null;
  current: boolean;
  shop: Pick<Pharmacy, "id" | "name" | "description" | "latitude" | "longitude" | "certified_at"> | null;
}
