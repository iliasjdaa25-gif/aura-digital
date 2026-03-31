import React from 'react';
import { Phone, Mail, MessageCircle, MapPin, Sparkles } from 'lucide-react';

export default function Footer() {
  const phoneNumber = "+212674011101";
  const whatsappUrl = `https://wa.me/${phoneNumber.replace('+', '')}`;

  return (
    <footer className="bg-white border-t border-gray-100 pt-16 pb-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
          {/* Brand Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
                <Sparkles className="w-6 h-6 text-white fill-white" />
              </div>
              <span className="text-2xl font-black tracking-tighter text-gray-900">AURA</span>
            </div>
            <p className="text-gray-500 text-sm leading-relaxed">
              Premium digital goods marketplace. Get instant access to accounts, software, and subscriptions at the best prices.
            </p>
          </div>

          {/* Contact Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Contact Us</h3>
            <div className="space-y-3">
              <a 
                href={`tel:${phoneNumber}`}
                className="flex items-center gap-3 text-gray-600 hover:text-indigo-600 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center group-hover:bg-indigo-50 transition-colors">
                  <Phone className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium">{phoneNumber}</span>
              </a>
              <a 
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-gray-600 hover:text-green-600 transition-colors group"
              >
                <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center group-hover:bg-green-50 transition-colors">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium">WhatsApp Support</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Quick Links</h3>
            <ul className="space-y-2 text-sm font-medium text-gray-500">
              <li><a href="/" className="hover:text-indigo-600 transition-colors">Store</a></li>
              <li><a href="/admin" className="hover:text-indigo-600 transition-colors">Admin Dashboard</a></li>
              <li><a href="#" className="hover:text-indigo-600 transition-colors">Terms of Service</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-gray-50 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-gray-400 font-medium">
            © {new Date().getFullYear()} Aura Digital. All rights reserved.
          </p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Systems Online</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
