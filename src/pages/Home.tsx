import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, addDoc, getDocFromServer, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Product, Order } from '../types';
import { 
  ShoppingCart, 
  Search, 
  Filter, 
  Star, 
  ShieldCheck, 
  Sparkles, 
  CreditCard, 
  X, 
  Loader2, 
  AlertCircle, 
  RefreshCw,
  Package as PackageIcon,
  LayoutGrid,
  User,
  Code,
  Zap,
  Gamepad2,
  MessageCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { PayPalButtons } from "@paypal/react-paypal-js";
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { paypalService } from '../services/paypalService';

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [purchasedAccountData, setPurchasedAccountData] = useState("");
  const [apiStatus, setApiStatus] = useState<{ healthy: boolean; checked: boolean }>({ healthy: false, checked: false });
  const [isCheckingApi, setIsCheckingApi] = useState(false);

  useEffect(() => {
    const checkApi = async () => {
      setIsCheckingApi(true);
      const healthy = await paypalService.checkHealth();
      setApiStatus({ healthy, checked: true });
      setIsCheckingApi(false);
    };
    checkApi();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setProducts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    });

    // Connection test
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error: any) {
        if (error.message?.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    return () => unsubscribe();
  }, []);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         p.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;
    const isAvailable = p.available !== false; // Default to true if field is missing
    return matchesSearch && matchesCategory && isAvailable;
  });

  const handleOrderComplete = async (product: Product, email: string, orderId: string, accountData: string) => {
    try {
      await addDoc(collection(db, 'orders'), {
        productId: product.id,
        productTitle: product.title,
        userEmail: email,
        amount: product.price,
        status: 'completed',
        paymentMethod: 'PayPal',
        paypalOrderId: orderId,
        accountData: accountData || '',
        createdAt: new Date().toISOString()
      });
      setPurchasedAccountData(accountData);
      setIsSuccess(true);
      toast.success("Payment Verified! Order Created.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    }
  };

  const closeCheckout = () => {
    setSelectedProduct(null);
    setBuyerEmail("");
    setIsSuccess(false);
    setPurchasedAccountData("");
  };

  const categories = [
    { name: "All", icon: LayoutGrid },
    { name: "Accounts", icon: User },
    { name: "Software", icon: Code },
    { name: "Subscriptions", icon: Zap },
    { name: "Games", icon: Gamepad2 }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Floating WhatsApp Button */}
      <motion.a
        href="https://wa.me/212674011101"
        target="_blank"
        rel="noopener noreferrer"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="fixed bottom-8 right-8 z-[100] bg-green-500 text-white p-4 rounded-full shadow-2xl shadow-green-200 flex items-center justify-center group"
      >
        <MessageCircle className="w-6 h-6" />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs group-hover:ml-2 transition-all duration-500 whitespace-nowrap font-bold text-sm">
          Contact Us
        </span>
      </motion.a>

      {/* Hero Section */}
      <div className="bg-indigo-900 text-white py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-6xl font-black mb-6"
          >
            Premium Digital Goods Marketplace
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl text-indigo-200 mb-10 max-w-2xl mx-auto"
          >
            Get instant access to accounts, software, and subscriptions at the best prices.
          </motion.p>
          
          <div className="flex flex-wrap justify-center gap-8 text-sm font-medium">
            <div className="flex items-center gap-2"><ShieldCheck className="text-green-400" /> Secure Payments</div>
            <div className="flex items-center gap-2"><Sparkles className="text-yellow-400" /> Instant Delivery</div>
            <div className="flex items-center gap-2"><Star className="text-orange-400" /> 24/7 Support</div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-12 -mt-10">
        {/* Search and Filter */}
        <div className="sticky top-20 z-40 mb-12">
          <div className="bg-white/80 backdrop-blur-xl p-6 rounded-3xl shadow-xl shadow-indigo-100/50 border border-white flex flex-col gap-6">
            <div className="relative w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder="Search for premium accounts, software, keys..." 
                className="w-full pl-12 pr-12 py-4 rounded-2xl border-2 border-gray-50 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all text-lg font-medium"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm("")}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X className="w-4 h-4 text-gray-400" />
                </button>
              )}
            </div>
            
            <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map(cat => (
                <button
                  key={cat.name}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-black whitespace-nowrap transition-all duration-300 ${
                    selectedCategory === cat.name 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-105' 
                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                  }`}
                >
                  <cat.icon className={`w-4 h-4 ${selectedCategory === cat.name ? 'text-white' : 'text-gray-400'}`} />
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProducts.map((product, idx) => (
              <motion.div 
                key={product.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-gray-100 flex flex-col"
              >
                <div className="relative h-48 overflow-hidden">
                  <img 
                    src={product.imageUrl} 
                    alt={product.title} 
                    className="w-full h-full object-cover transform hover:scale-110 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-3 right-3 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-indigo-600 shadow-sm">
                    {product.category}
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="text-xl font-bold mb-2 line-clamp-1">{product.title}</h3>
                  <p className="text-gray-500 text-sm mb-6 line-clamp-2 flex-1">
                    {product.description}
                  </p>
                  <div className="flex items-center justify-between mt-auto">
                    <div>
                      <span className="text-2xl font-black text-indigo-600">${product.price}</span>
                    </div>
                    <button 
                      onClick={() => setSelectedProduct(product)}
                      className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-md"
                    >
                      <ShoppingCart className="w-4 h-4" /> Buy Now
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {!loading && filteredProducts.length === 0 && (
          <div className="text-center py-20">
            <PackageIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-500">No products found</h3>
            <p className="text-gray-400">Try adjusting your search or category filters.</p>
          </div>
        )}
      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-[2.5rem] overflow-y-auto max-h-[90vh] shadow-2xl relative scrollbar-hide"
            >
              <button 
                onClick={closeCheckout}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors z-10"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>

              <div className="p-10">
                {!isSuccess ? (
                  <>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 bg-indigo-100 rounded-2xl flex items-center justify-center">
                        <CreditCard className="w-6 h-6 text-indigo-600" />
                      </div>
                      <h2 className="text-3xl font-black tracking-tight">Checkout</h2>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-2xl mb-8 border border-gray-100">
                      <p className="text-xs font-bold text-gray-400 uppercase mb-1">Product</p>
                      <p className="font-bold text-gray-800">{selectedProduct.title}</p>
                      <div className="flex justify-between items-center mt-2">
                        <span className="text-xs text-indigo-600 font-bold bg-indigo-50 px-2 py-1 rounded-md">{selectedProduct.category}</span>
                        <span className="text-xl font-black text-indigo-600">${selectedProduct.price}</span>
                      </div>
                    </div>

                    <div className="space-y-4 mb-8">
                      <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 ml-1">Delivery Email</label>
                        <input 
                          type="email" 
                          placeholder="Where should we send your item?"
                          className="w-full p-4 rounded-2xl border-2 border-gray-100 focus:border-indigo-500 focus:ring-0 outline-none transition-all"
                          value={buyerEmail}
                          onChange={(e) => setBuyerEmail(e.target.value)}
                        />
                        <p className="text-[10px] text-gray-400 ml-1 italic">Double check your email before paying.</p>
                      </div>
                    </div>

                    {buyerEmail && buyerEmail.includes('@') ? (
                      <div className="space-y-4">
                        {(!apiStatus.checked || isCheckingApi) ? (
                          <div className="flex items-center justify-center p-6 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                            <Loader2 className="w-5 h-5 text-indigo-600 animate-spin mr-2" />
                            <span className="text-sm font-bold text-gray-500">Checking payment system...</span>
                          </div>
                        ) : !apiStatus.healthy ? (
                          <div className="p-6 bg-red-50 rounded-2xl border-2 border-red-100">
                            <div className="flex items-start gap-3">
                              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                              <div>
                                <h4 className="text-sm font-bold text-red-800">Payment System Offline</h4>
                                <p className="text-xs text-red-700 mt-1">
                                  The payment gateway is currently unavailable. Please try again later.
                                </p>
                                <button 
                                  onClick={async () => {
                                    setIsCheckingApi(true);
                                    const healthy = await paypalService.checkHealth();
                                    setApiStatus({ healthy, checked: true });
                                    setIsCheckingApi(false);
                                  }}
                                  className="mt-3 text-xs font-black text-red-800 underline flex items-center gap-1"
                                >
                                  <RefreshCw className={`w-3 h-3 ${isCheckingApi ? 'animate-spin' : ''}`} />
                                  RETRY CONNECTION
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <PayPalButtons 
                            style={{ layout: "vertical", shape: "pill", label: "pay" }}
                            createOrder={async () => {
                              try {
                                return await paypalService.createOrder(
                                  selectedProduct.price,
                                  selectedProduct.title
                                );
                              } catch (err: any) {
                                console.error("Create Order Error:", err);
                                toast.error(`Payment System Error: ${err.message}`);
                                throw err;
                              }
                            }}
                            onApprove={async (data) => {
                              try {
                                const capture = await paypalService.captureOrder(data.orderID, selectedProduct.id);
                                if (capture.status === "COMPLETED") {
                                  handleOrderComplete(selectedProduct, buyerEmail, data.orderID, capture.accountData || "");
                                } else {
                                  toast.error("Payment verification failed");
                                }
                              } catch (err: any) {
                                console.error("Capture Order Error:", err);
                                toast.error(`Error verifying payment: ${err.message}`);
                              }
                            }}
                            onError={(err: any) => {
                              console.error("PayPal Error:", err);
                              if (err && err.message && !err.message.includes("cancel")) {
                                toast.error(`Payment System Error: ${err.message}`);
                              }
                            }}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="p-6 bg-gray-50 rounded-2xl text-center border-2 border-dashed border-gray-200">
                        <p className="text-gray-400 text-sm font-bold">Please enter a valid email to continue</p>
                      </div>
                    )}
                  </>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-10"
                  >
                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                      <ShieldCheck className="w-12 h-12 text-green-600" />
                    </div>
                    <h2 className="text-3xl font-black mb-2">Payment Success!</h2>
                    <p className="text-gray-500 mb-6 px-4">
                      Thank you for your purchase. We've sent the details to <span className="font-bold text-indigo-600">{buyerEmail}</span>.
                    </p>

                    {purchasedAccountData && (
                      <div className="bg-indigo-50 p-6 rounded-2xl mb-8 border-2 border-indigo-100 text-left">
                        <p className="text-xs font-bold text-indigo-400 uppercase mb-2 flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4" /> 
                          {selectedProduct.category === 'Software' ? 'Your Download Link' : 
                           selectedProduct.category === 'Subscriptions' ? 'Your Subscription Details' :
                           selectedProduct.category === 'Games' ? 'Your Game Key / Account' : 'Your Account Credentials'}
                        </p>
                        <div className="bg-white p-4 rounded-xl border border-indigo-100 font-mono text-sm break-all whitespace-pre-wrap select-all cursor-copy" onClick={() => {
                          navigator.clipboard.writeText(purchasedAccountData || '');
                          toast.success("Copied to clipboard!");
                        }}>
                          {purchasedAccountData}
                        </div>
                        <p className="text-[10px] text-indigo-400 mt-2 italic">
                          {selectedProduct.category === 'Software' ? 'Click the box to copy the link.' : 'Click the box to copy. Please save this information immediately.'}
                        </p>
                      </div>
                    )}
                    <button 
                      onClick={closeCheckout}
                      className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-colors shadow-xl"
                    >
                      Back to Store
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-12 mt-20">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm border border-gray-100 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-blue-500 via-red-500 to-yellow-500 opacity-10" />
              <span className="text-xl font-black bg-clip-text text-transparent bg-gradient-to-br from-blue-600 via-red-500 to-yellow-500">A</span>
            </div>
            <span className="text-xl font-black tracking-tighter text-gray-900 uppercase">AURA DIGITAL</span>
          </div>
          <p className="text-gray-500 text-sm mb-8">© 2026 Aura Digital. All rights reserved.</p>
          <div className="flex justify-center gap-6">
            <CreditCard className="w-8 h-8 text-gray-300" />
            <img src="https://upload.wikimedia.org/wikipedia/commons/b/b5/PayPal.svg" alt="PayPal" className="h-6 opacity-30" />
          </div>
        </div>
      </footer>
    </div>
  );
}

function Package({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}
