import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, User, LogOut, X, Lock, Loader2, Sparkles, Zap, Mail, Key, UserPlus, LogIn } from 'lucide-react';
import { auth, logout, loginWithGoogle } from '../firebase';
import { toast } from 'sonner';
import { User as FirebaseUser, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(true);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const isAdmin = (user?.email === "jdaailias@gmail.com" || user?.email === "admin@aura.digital");

  const handleGoogleLogin = async () => {
    try {
      setAuthActionLoading(true);
      await loginWithGoogle();
      toast.success("Logged in with Google successfully");
      setShowAuthModal(false);
    } catch (error: any) {
      console.error("Google login error:", error);
      toast.error(error.message || "Google login failed");
    } finally {
      setAuthActionLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthActionLoading(true);
    try {
      if (isRegistering) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName) {
          await updateProfile(userCredential.user, { displayName });
        }
        toast.success("Account created successfully");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success("Logged in successfully");
      }
      setShowAuthModal(false);
      setEmail('');
      setPassword('');
      setDisplayName('');
    } catch (error: any) {
      console.error("Auth error:", error);
      toast.error(error.message || "Authentication failed");
    } finally {
      setAuthActionLoading(false);
    }
  };

  return (
    <>
      <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <motion.div 
            onClick={() => navigate('/')}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-3 cursor-pointer select-none group"
          >
            <div className="relative">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-xl border border-gray-100 overflow-hidden group-hover:shadow-indigo-200/50 transition-all duration-500">
                <div className="absolute inset-0 bg-gradient-to-tr from-blue-600 via-red-500 to-yellow-500 opacity-[0.08] group-hover:opacity-20 transition-opacity" />
                <span className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-br from-blue-600 via-red-500 to-yellow-500 drop-shadow-sm">A</span>
              </div>
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                className="absolute -inset-1.5 border-2 border-dashed border-indigo-100/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              />
            </div>
            <div className="flex flex-col -space-y-1.5">
              <span className="text-2xl font-black tracking-tighter text-gray-900 group-hover:text-indigo-600 transition-colors">AURA</span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-black tracking-[0.3em] text-gray-400 uppercase group-hover:text-gray-600 transition-colors">Digital</span>
                <div className="w-1 h-1 rounded-full bg-red-500 animate-pulse" />
              </div>
            </div>
          </motion.div>

          <div className="flex items-center gap-2 md:gap-4">
            <Link 
              to="/" 
              className={`flex items-center gap-1 text-sm font-bold px-3 py-2 rounded-lg transition-all ${
                location.pathname === '/' ? 'text-indigo-600 bg-indigo-50 shadow-sm' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <ShoppingBag className="w-4 h-4" /> <span className="hidden sm:inline">Store</span>
            </Link>

            {isAdmin && (
              <Link 
                to="/admin" 
                className={`flex items-center gap-1 text-sm font-bold px-3 py-2 rounded-lg transition-all ${
                  location.pathname === '/admin' ? 'text-indigo-600 bg-indigo-50 shadow-sm' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" /> <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <div className="h-6 w-px bg-gray-100 mx-1" />

            {user ? (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs shadow-md">
                  {user?.displayName?.[0] || user?.email?.[0] || 'A'}
                </div>
                <button 
                  onClick={() => {
                    logout();
                    toast.success("Logged out successfully");
                    navigate('/');
                  }} 
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setShowAuthModal(true)}
                className="flex items-center gap-2 text-sm font-bold text-white bg-indigo-600 px-4 py-2 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
              >
                <User className="w-4 h-4" /> Login
              </button>
            )}
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {showAuthModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100"
            >
              <div className="p-8 border-b border-gray-50 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-purple-50">
                <div>
                  <h2 className="text-2xl font-black text-gray-900">
                    {isRegistering ? "Create Account" : "Welcome Back"}
                  </h2>
                  <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mt-1">
                    {isRegistering ? "Join Aura Digital" : "Login to your account"}
                  </p>
                </div>
                <button 
                  onClick={() => setShowAuthModal(false)}
                  className="p-2 hover:bg-white rounded-full transition-colors shadow-sm"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              <form onSubmit={handleAuth} className="p-8 space-y-5">
                <button 
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authActionLoading}
                  className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white border border-gray-200 rounded-2xl font-bold text-gray-700 hover:bg-gray-50 transition-all shadow-sm active:scale-95 disabled:opacity-50"
                >
                  <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
                  Continue with Google
                </button>

                <div className="flex items-center gap-4 py-2">
                  <div className="h-px bg-gray-100 flex-1" />
                  <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">OR</span>
                  <div className="h-px bg-gray-100 flex-1" />
                </div>

                {isRegistering && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input 
                        type="text" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all bg-gray-50/50"
                        placeholder="John Doe"
                        required={isRegistering}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all bg-gray-50/50"
                      placeholder="name@example.com"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Password</label>
                  <div className="relative">
                    <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input 
                      type="password" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border border-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all bg-gray-50/50"
                      placeholder="••••••••"
                      required
                      minLength={6}
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {authActionLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    isRegistering ? <UserPlus className="w-5 h-5" /> : <LogIn className="w-5 h-5" />
                  )}
                  {isRegistering ? "Create Account" : "Login Now"}
                </button>

                <div className="pt-4 text-center">
                  <button 
                    type="button"
                    onClick={() => setIsRegistering(!isRegistering)}
                    className="text-sm font-bold text-indigo-600 hover:underline"
                  >
                    {isRegistering ? "Already have an account? Login" : "Don't have an account? Register"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
