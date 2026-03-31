import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  setDoc,
  updateDoc, 
  deleteDoc, 
  doc, 
  getDocFromServer
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, auth, storage, loginWithGoogle, logout } from '../firebase';
import { Product, Order } from '../types';
import { Plus, Trash2, Edit2, LogIn, Package, ShoppingCart, LayoutDashboard, Upload, Loader2, ShieldCheck, X, AlertTriangle, Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function Admin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [user, setUser] = useState(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All");
  const [productAvailabilityFilter, setProductAvailabilityFilter] = useState("All");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [paypalStatus, setPaypalStatus] = useState<{ clientId: string; hasSecret: boolean; mode: string } | null>(null);
  const [apiHealth, setApiHealth] = useState<{ status: string; env: string } | null>(null);

  const isAdmin = (user?.email === "jdaailias@gmail.com" || user?.email === "admin@aura.digital");

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.title.toLowerCase().includes(productSearch.toLowerCase()) || 
                         p.category.toLowerCase().includes(productSearch.toLowerCase());
    const matchesCategory = productCategoryFilter === "All" || p.category === productCategoryFilter;
    const matchesAvailability = productAvailabilityFilter === "All" || 
                               (productAvailabilityFilter === "Available" ? p.available === true : p.available === false);
    return matchesSearch && matchesCategory && matchesAvailability;
  });

  const filteredOrders = orders.filter(o => 
    o.productTitle.toLowerCase().includes(orderSearch.toLowerCase()) || 
    o.userEmail.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.id?.toLowerCase().includes(orderSearch.toLowerCase())
  );

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<Product>();
  const selectedCategory = watch('category');

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      toast.error("Please fill in all required fields correctly");
      console.log("Form errors:", errors);
    }
  }, [errors]);

  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged((u) => {
      setUser(u);
      setAuthLoading(false);
    });
    
    if (isAdmin) {
      const qProducts = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
      const unsubscribeProducts = onSnapshot(qProducts, (snapshot) => {
        setProducts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'products');
      });

      const qOrders = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
      const unsubscribeOrders = onSnapshot(qOrders, (snapshot) => {
        setOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      });

      // Connection test
      const testConnection = async () => {
        try {
          await getDocFromServer(doc(db, 'test', 'connection'));
          
          // Also check PayPal status
          const response = await fetch("/api/paypal/status");
          if (response.ok) {
            const data = await response.json();
            setPaypalStatus(data);
          }

          // Check API Health
          const healthResponse = await fetch("/api/health");
          if (healthResponse.ok) {
            const healthData = await healthResponse.json();
            setApiHealth(healthData);
          }
        } catch (error: any) {
          if (error.message?.includes('the client is offline')) {
            toast.error("Please check your Firebase configuration. The app appears to be offline.");
          }
        }
      };
      testConnection();

      return () => {
        unsubscribeProducts();
        unsubscribeOrders();
      };
    }
    return () => unsubscribeAuth();
  }, [isAdmin]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image size is too large (Max 5MB)");
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const onSubmit = async (data: Product) => {
    if (!isAdmin) {
      toast.error("You must be an admin to access this dashboard");
      return;
    }

    // Explicit check for Google Login before any database operation
    if (user?.email !== "jdaailias@gmail.com" && user?.email !== "admin@aura.digital") {
      toast.error("Permission Denied: You must be logged in with the admin Google account (jdaailias@gmail.com) to publish products.");
      return;
    }

    const toastId = toast.loading("Processing product...");
    
    // Timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      toast.error("The operation took too long. Please check your internet connection and try again.", { id: toastId });
      setUploading(false);
    }, 45000); // 45 seconds timeout

    try {
      setUploading(true);
      let imageUrl = data.imageUrl || '';

      if (selectedFile) {
        try {
          const storageRef = ref(storage, `products/${Date.now()}_${selectedFile.name}`);
          const uploadTask = uploadBytesResumable(storageRef, selectedFile);
          
          const uploadPromise = new Promise<string>((resolve, reject) => {
            uploadTask.on('state_changed', 
              (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                toast.loading(`Uploading image: ${Math.round(progress)}%`, { id: toastId });
              }, 
              (error) => reject(error), 
              async () => {
                try {
                  const url = await getDownloadURL(uploadTask.snapshot.ref);
                  resolve(url);
                } catch (e) {
                  reject(e);
                }
              }
            );
          });
          
          imageUrl = await uploadPromise;
        } catch (uploadError: any) {
          clearTimeout(timeoutId);
          console.error("Upload error:", uploadError);
          let msg = "Failed to upload image. Check storage settings or use a direct link.";
          if (uploadError.code === 'storage/unauthorized') {
            msg = "You do not have permission to upload images. Please make sure you are the admin.";
          }
          toast.error(msg, { id: toastId });
          setUploading(false);
          return;
        }
      }

      if (!imageUrl) {
        clearTimeout(timeoutId);
        toast.error("Please select an image or provide an image URL", { id: toastId });
        setUploading(false);
        return;
      }

      if (imageUrl.length > 1000) {
        clearTimeout(timeoutId);
        toast.error("Image URL is too long", { id: toastId });
        setUploading(false);
        return;
      }

      const price = Number(data.price);
      if (isNaN(price)) {
        clearTimeout(timeoutId);
        toast.error("Please enter a valid price", { id: toastId });
        setUploading(false);
        return;
      }

      if (data.title.length > 100) {
        clearTimeout(timeoutId);
        toast.error("Title is too long (Max 100 characters)", { id: toastId });
        setUploading(false);
        return;
      }

      if (data.description.length > 5000) {
        clearTimeout(timeoutId);
        toast.error("Description is too long (Max 5000 characters)", { id: toastId });
        setUploading(false);
        return;
      }

      if (data.accountData && data.accountData.length > 2000) {
        clearTimeout(timeoutId);
        toast.error("Account data is too long (Max 2000 characters)", { id: toastId });
        setUploading(false);
        return;
      }

      try {
        // Prepare public product data (NO accountData here)
        const productData = {
          title: data.title,
          description: data.description,
          price: price,
          imageUrl: imageUrl,
          category: data.category,
          available: data.available ?? true,
          createdAt: isEditing ? (products.find(p => p.id === isEditing)?.createdAt || new Date().toISOString()) : new Date().toISOString()
        };

        console.log("Saving product data:", productData);

        if (isEditing) {
          await updateDoc(doc(db, 'products', isEditing), productData);
          // Save private account data separately
          await setDoc(doc(db, 'product_secrets', isEditing), { accountData: data.accountData || '' }, { merge: true });
          toast.success("Product updated successfully", { id: toastId });
        } else {
          const docRef = await addDoc(collection(db, 'products'), productData);
          // Save private account data separately using the same ID
          await setDoc(doc(db, 'product_secrets', docRef.id), { accountData: data.accountData || '' });
          toast.success("Product published successfully", { id: toastId });
        }
        
        console.log("Product saved successfully");
        clearTimeout(timeoutId);
        reset();
        setIsEditing(null);
        setShowForm(false);
        setSelectedFile(null);
        setPreviewUrl(null);
      } catch (dbError: any) {
        clearTimeout(timeoutId);
        console.error("Database error details:", dbError);
        
        let errorMessage = "Failed to save to database.";
        const errorMsg = dbError?.message || String(dbError);
        
        if (errorMsg.includes('permission-denied') || errorMsg.includes('Missing or insufficient permissions')) {
          errorMessage = "Permission denied. You must be logged in with the admin Google account (jdaailias@gmail.com) to publish.";
        } else {
          try {
            const parsed = JSON.parse(errorMsg);
            if (parsed.error && (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions'))) {
              errorMessage = "Permission denied. Please ensure you are logged in as jdaailias@gmail.com.";
            }
          } catch (e) {
            // Not JSON, use default
          }
        }
        
        toast.error(errorMessage, { id: toastId });
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      const errorMsg = error?.message || String(error);
      // Only show unexpected error if it wasn't a Firestore error we already handled
      if (!errorMsg.includes('permission-denied') && !errorMsg.includes('Missing or insufficient permissions')) {
        toast.error("An unexpected error occurred", { id: toastId });
      }
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = async (product: Product) => {
    setIsEditing(product.id!);
    setValue('title', product.title);
    setValue('description', product.description);
    setValue('price', product.price);
    setValue('imageUrl', product.imageUrl);
    setValue('category', product.category);
    setValue('available', product.available ?? true);
    
    // Fetch private account data
    try {
      const secretDoc = await getDocFromServer(doc(db, 'product_secrets', product.id!));
      if (secretDoc.exists()) {
        setValue('accountData', secretDoc.data().accountData || '');
      } else {
        setValue('accountData', '');
      }
    } catch (error) {
      console.error("Error fetching account data:", error);
      setValue('accountData', '');
    }

    setPreviewUrl(product.imageUrl);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      // Also delete the secret
      try {
        await deleteDoc(doc(db, 'product_secrets', id));
      } catch (e) {
        console.error("Error deleting product secret:", e);
      }
      toast.success("Product deleted");
      setDeleteConfirm(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { status: newStatus });
      toast.success(`Order status updated to ${newStatus}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const formatDate = (date: any) => {
    if (!date) return "N/A";
    if (typeof date === 'string') return new Date(date).toLocaleDateString();
    if (date.toDate) return date.toDate().toLocaleDateString();
    return "Invalid Date";
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
        <p className="text-gray-500 font-medium animate-pulse">Verifying access...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <ShieldCheck className="w-16 h-16 text-indigo-600 mb-4" />
        <h1 className="text-3xl font-bold mb-2">Admin Access Restricted</h1>
        <p className="text-gray-600 mb-6">This area is reserved for administrators only.</p>
        <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 text-indigo-700 text-sm font-medium">
          Please login with an authorized admin account to enter the dashboard.
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <h1 className="text-3xl font-bold text-red-600 mb-2">Access Denied</h1>
        <p className="text-gray-600 mb-6">Only the owner can access this dashboard.</p>
        <button onClick={logout} className="text-indigo-600 font-medium hover:underline">Logout</button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
              <Sparkles className="w-6 h-6 text-white fill-white" />
            </div>
            Aura Admin
          </h1>
          <p className="text-gray-500">Manage your digital products and orders</p>
          {user?.email === "jdaailias@gmail.com" && (
            <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700 font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Verified Admin: {user.email}</span>
            </div>
          )}
        </div>
        <div className="flex gap-4">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 text-center min-w-[120px]">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Revenue</p>
            <p className="text-xl font-black text-green-600">${orders.reduce((acc, o) => acc + o.amount, 0).toFixed(2)}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 text-center min-w-[120px]">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Orders</p>
            <p className="text-xl font-black text-indigo-600">{orders.length}</p>
          </div>
          {paypalStatus && (
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 text-center min-w-[120px]">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">PayPal</p>
              <p className={`text-sm font-black uppercase ${paypalStatus.hasSecret ? 'text-green-600' : 'text-red-600'}`}>
                {paypalStatus.hasSecret ? 'Ready' : 'Missing'}
              </p>
              <p className="text-[8px] text-gray-400 font-mono">{paypalStatus.mode}</p>
            </div>
          )}
          {apiHealth && (
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 text-center min-w-[120px]">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">API</p>
              <p className="text-sm font-black text-blue-600 uppercase">{apiHealth.status}</p>
              <p className="text-[8px] text-gray-400 font-mono">{apiHealth.env}</p>
            </div>
          )}
        </div>
        <button 
          onClick={() => { setShowForm(!showForm); setIsEditing(null); reset(); setPreviewUrl(null); setSelectedFile(null); }}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-5 h-5" /> {showForm ? "Close Form" : "Add Product"}
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white p-6 rounded-2xl shadow-xl border border-gray-100 mb-8"
          >
            <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Product Title</label>
                  <input {...register('title', { required: true })} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="e.g. Netflix Premium 1 Month" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Category</label>
                  <select {...register('category', { required: true })} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none">
                    <option value="Accounts">Accounts</option>
                    <option value="Software">Software</option>
                    <option value="Subscriptions">Subscriptions</option>
                    <option value="Games">Games</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Price (USD)</label>
                  <input type="number" step="0.01" {...register('price', { required: true })} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="9.99" />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input type="checkbox" id="available" {...register('available')} className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" defaultChecked={true} />
                  <label htmlFor="available" className="text-sm font-medium text-gray-700">Product Available for Sale</label>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Product Image (Upload or URL)</label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors overflow-hidden relative">
                      {previewUrl ? (
                        <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <Upload className="w-8 h-8 mb-4 text-gray-500" />
                          <p className="mb-2 text-sm text-gray-500 font-semibold">Click to upload image</p>
                          <p className="text-xs text-gray-400">PNG, JPG or WEBP</p>
                        </div>
                      )}
                      <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                    </label>
                  </div>
                  <div className="mt-2">
                    <p className="text-[10px] text-gray-400 mb-1">Or paste image URL directly:</p>
                    <input 
                      {...register('imageUrl')} 
                      className="w-full p-2 text-xs border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" 
                      placeholder="https://example.com/image.jpg"
                      onChange={(e) => {
                        if (e.target.value) {
                          setPreviewUrl(e.target.value);
                          setSelectedFile(null);
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium text-gray-700">Description</label>
                <textarea {...register('description', { required: true })} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none h-24" placeholder="Describe the product features..." />
              </div>

              <div className="space-y-2 md:col-span-2 bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                <label className="text-sm font-bold text-indigo-700 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" /> 
                  {selectedCategory === 'Software' ? 'Download Link' : 
                   selectedCategory === 'Subscriptions' ? 'Subscription Details' :
                   selectedCategory === 'Games' ? 'Game Key / Account' : 'Account Credentials'}
                </label>
                <textarea 
                  {...register('accountData')} 
                  className="w-full p-2 border-2 border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none h-24 bg-white" 
                  placeholder={
                    selectedCategory === 'Software' ? "Enter the direct download URL..." :
                    selectedCategory === 'Subscriptions' ? "Enter activation code or login info..." :
                    selectedCategory === 'Games' ? "Enter game key or account login..." :
                    "Enter account details (e.g. Username: user123, Password: pass456)..."
                  }
                />
                <p className="text-[10px] text-indigo-400 italic mt-1">
                  This information is private and only visible to the buyer after a successful transaction.
                </p>
              </div>

              <div className="md:col-span-2 pt-4 flex gap-4">
                <button 
                  type="submit" 
                  disabled={uploading || user?.email !== "jdaailias@gmail.com"}
                  className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-bold hover:bg-indigo-700 transition-colors shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed relative group"
                >
                  {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isEditing ? "Update Product" : "Create Product")}
                  {user?.email !== "jdaailias@gmail.com" && (
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                      Login with jdaailias@gmail.com to publish
                    </div>
                  )}
                </button>
                {uploading && (
                  <button 
                    type="button"
                    onClick={() => {
                      setUploading(false);
                      toast.dismiss();
                      toast.info("Operation cancelled manually");
                    }}
                    className="px-4 py-3 bg-red-50 text-red-600 rounded-lg font-bold hover:bg-red-100 transition-colors text-xs"
                  >
                    Cancel
                  </button>
                )}
                <button 
                  type="button"
                  onClick={() => { reset(); setIsEditing(null); setPreviewUrl(null); setSelectedFile(null); }}
                  className="px-6 py-3 border-2 border-gray-100 text-gray-400 rounded-lg font-bold hover:bg-gray-50 transition-colors"
                >
                  Clear
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5" /> Products ({filteredProducts.length})
          </h2>
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <div className="flex-1">
              <input 
                type="text" 
                placeholder="Search products..." 
                className="w-full p-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <select 
                className="p-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                <option value="Accounts">Accounts</option>
                <option value="Software">Software</option>
                <option value="Subscriptions">Subscriptions</option>
                <option value="Games">Games</option>
              </select>
              <select 
                className="p-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                value={productAvailabilityFilter}
                onChange={(e) => setProductAvailabilityFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Available">Available</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>
          </div>
          <div className="space-y-4">
            {filteredProducts.map(product => (
              <div key={product.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
                <img src={product.imageUrl} alt={product.title} className="w-16 h-16 object-cover rounded-lg" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{product.title}</h3>
                    {!product.available && (
                      <span className="text-[10px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">Out of Stock</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">${product.price} • {product.category}</p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      const { id, ...rest } = product;
                      setShowForm(true);
                      setIsEditing(null);
                      reset(rest);
                      setPreviewUrl(product.imageUrl);
                      toast.info("Product data copied. You can edit and publish now.");
                    }} 
                    className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                    title="Duplicate Product"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(product.imageUrl);
                      toast.success("Image URL copied!");
                    }} 
                    className="p-2 text-gray-400 hover:bg-gray-50 rounded-lg transition-colors"
                    title="Copy Image URL"
                  >
                    <Upload className="w-5 h-5" />
                  </button>
                  <button onClick={() => handleEdit(product)} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                    <Edit2 className="w-5 h-5" />
                  </button>
                  <button onClick={() => setDeleteConfirm(product.id!)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" /> Recent Orders ({filteredOrders.length})
          </h2>
          <div className="mb-4">
            <input 
              type="text" 
              placeholder="Search orders..." 
              className="w-full p-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
            />
          </div>
          <div className="space-y-4">
            {filteredOrders.map(order => (
              <div key={order.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <div className="flex justify-between items-start mb-2">
                  <select 
                    value={order.status}
                    onChange={(e) => updateOrderStatus(order.id!, e.target.value)}
                    className={`text-[10px] px-2 py-1 rounded-full uppercase font-bold outline-none border-none cursor-pointer ${
                      order.status === 'completed' ? 'bg-green-100 text-green-700' : 
                      order.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </select>
                  <button onClick={() => {
                    navigator.clipboard.writeText(order.id || '');
                    toast.success("Order ID copied!");
                  }} className="text-[10px] text-gray-400 hover:text-indigo-600 transition-colors">#{order.id?.slice(-6)}</button>
                  <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
                </div>
                <h3 className="font-bold text-sm truncate">{order.productTitle}</h3>
                <p className="text-xs text-gray-500 mb-2 flex items-center justify-between">
                  {order.userEmail}
                  <button onClick={() => {
                    navigator.clipboard.writeText(order.userEmail);
                    toast.success("Email copied!");
                  }} className="text-indigo-600 hover:underline">Copy</button>
                </p>
                {order.accountData && (
                  <div className="mt-2 p-2 bg-gray-50 rounded border border-gray-100 text-[10px] font-mono break-all relative group">
                    <span className="font-bold text-indigo-600 block mb-1 uppercase">Account Data:</span>
                    {order.accountData}
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(order.accountData || '');
                        toast.success("Account data copied!");
                      }}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-indigo-600 font-bold"
                    >
                      COPY
                    </button>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-gray-50 mt-2">
                  <span className="font-bold text-indigo-600">${order.amount}</span>
                  <span className="text-[10px] text-gray-400">{order.paymentMethod}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white max-w-sm w-full rounded-3xl p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="text-xl font-black mb-2">Delete Product?</h3>
              <p className="text-gray-500 mb-8">This action cannot be undone. All product data will be permanently removed.</p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-6 py-3 border-2 border-gray-100 rounded-2xl font-bold hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 px-6 py-3 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
