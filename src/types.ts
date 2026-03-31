export interface Product {
  id?: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
  available: boolean;
  createdAt: any;
  accountData?: string; // Information delivered to the buyer
}

export interface Order {
  id?: string;
  productId: string;
  productTitle: string;
  userEmail: string;
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  paymentMethod: string;
  createdAt: any;
  accountData?: string; // Snapshot of account data at time of purchase
}
