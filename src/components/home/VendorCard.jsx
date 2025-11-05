import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Store, ChevronLeft, ChevronRight, MapPin, ShoppingBag, ShoppingCart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCart } from "../cart/CartContext";

export default function VendorCard({ vendor, index }) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { addToCart, cartItems } = useCart();
  const products = vendor.products || [];

  const nextImage = (e) => {
    e.preventDefault();
    setCurrentImageIndex((prev) => (prev + 1) % products.length);
  };

  const prevImage = (e) => {
    e.preventDefault();
    setCurrentImageIndex((prev) => (prev - 1 + products.length) % products.length);
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const cartItem = cartItems.find(item => item.id === currentProduct.id);
    const currentCartQuantity = cartItem ? cartItem.quantity : 0;
    const availableInventory = currentProduct.inventory_quantity || 0;
    
    if (currentCartQuantity >= availableInventory) {
      alert(`Cannot add more. Only ${availableInventory} available in stock.`);
      return;
    }
    
    addToCart(currentProduct);
  };

  const currentProduct = products[currentImageIndex];
  
  // Cart quantity check for current product
  const cartItem = cartItems.find(item => item.id === currentProduct?.id);
  const currentCartQuantity = cartItem ? cartItem.quantity : 0;
  const availableInventory = currentProduct?.inventory_quantity || 0;
  const canAddMore = currentCartQuantity < availableInventory;
  const isOutOfStock = availableInventory === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <div className="bg-white rounded-xl md:rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 group">
        {/* Image Carousel */}
        <Link 
          to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(vendor.name)}`}
          className="block"
        >
          <div className="relative aspect-[16/9] md:aspect-[16/10] overflow-hidden bg-gradient-to-br from-amber-50 to-green-50">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentImageIndex}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="w-full h-full"
              >
                {currentProduct?.image_url ? (
                  <img
                    src={currentProduct.image_url}
                    alt={currentProduct.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Store className="w-16 md:w-24 h-16 md:h-24 text-green-600 opacity-20" />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Navigation Arrows */}
            {products.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  className="absolute left-1.5 md:left-3 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  aria-label="Previous product"
                >
                  <ChevronLeft className="w-3.5 h-3.5 md:w-5 md:h-5 text-gray-800" />
                </button>
                <button
                  onClick={nextImage}
                  className="absolute right-1.5 md:right-3 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  aria-label="Next product"
                >
                  <ChevronRight className="w-3.5 h-3.5 md:w-5 md:h-5 text-gray-800" />
                </button>
              </>
            )}

            {/* Image Counter Dots */}
            {products.length > 1 && (
              <div className="absolute bottom-1.5 md:bottom-3 left-1/2 -translate-x-1/2 flex gap-1 md:gap-1.5 z-10">
                {products.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentImageIndex(idx);
                    }}
                    className={`w-1 h-1 md:w-2 md:h-2 rounded-full transition-all ${
                      idx === currentImageIndex
                        ? "bg-white w-3 md:w-6"
                        : "bg-white/60 hover:bg-white/80"
                    }`}
                    aria-label={`View product ${idx + 1}`}
                  />
                ))}
              </div>
            )}

            {/* Product Badge */}
            <div className="absolute top-1.5 md:top-3 left-1.5 md:left-3 z-10">
              <Badge className="bg-green-600 text-white font-medium px-1.5 py-0.5 md:px-3 md:py-1 shadow-lg text-[10px] md:text-xs">
                {products.length} {products.length === 1 ? 'Product' : 'Products'}
              </Badge>
            </div>

            {/* Current Product Price */}
            {currentProduct && (
              <div className="absolute top-1.5 md:top-3 right-1.5 md:right-3 z-10">
                <Badge className="bg-white text-gray-900 font-bold px-1.5 py-0.5 md:px-3 md:py-1.5 shadow-lg text-[10px] md:text-sm">
                  ${currentProduct.price.toFixed(2)}
                  {currentProduct.unit && <span className="text-[9px] md:text-xs font-normal text-gray-600 ml-0.5 md:ml-1">/ {currentProduct.unit}</span>}
                </Badge>
              </div>
            )}

            {/* Out of Stock Badge */}
            {currentProduct && isOutOfStock && (
              <div className="absolute top-8 md:top-14 left-1.5 md:left-3 z-10">
                <Badge className="bg-red-100 text-red-700 border border-red-200 font-medium px-1.5 py-0.5 md:px-3 md:py-1 shadow-lg text-[10px] md:text-xs">
                  Out of Stock
                </Badge>
              </div>
            )}
          </div>
        </Link>

        {/* Vendor Info */}
        <div className="p-2 md:p-5">
          {/* Vendor Header */}
          <Link 
            to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(vendor.name)}`}
            className="block"
          >
            <div className="flex items-start gap-1.5 md:gap-3 mb-1.5 md:mb-3">
              {vendor.logo ? (
                <img 
                  src={vendor.logo} 
                  alt={vendor.name}
                  className="w-8 h-8 md:w-14 md:h-14 rounded-md md:rounded-xl object-cover border border-green-200 md:border-2 flex-shrink-0"
                />
              ) : (
                <div className="w-8 h-8 md:w-14 md:h-14 bg-green-100 rounded-md md:rounded-xl flex items-center justify-center flex-shrink-0">
                  <Store className="w-4 h-4 md:w-7 md:h-7 text-green-600" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h3 className="text-sm md:text-xl font-bold text-gray-900 group-hover:text-green-700 transition-colors mb-0 md:mb-1 truncate">
                  {vendor.name}
                </h3>
                {vendor.location && (
                  <p className="text-[10px] md:text-sm text-gray-600 flex items-center gap-0.5 md:gap-1">
                    <MapPin className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 flex-shrink-0" />
                    <span className="truncate">{vendor.location}</span>
                  </p>
                )}
              </div>
            </div>
          </Link>

          {/* Current Product Info */}
          {currentProduct && (
            <div className="border-t border-gray-100 pt-1.5 md:pt-3">
              <h4 className="font-semibold text-gray-900 mb-1 md:mb-2 line-clamp-2 text-xs md:text-base">
                {currentProduct.name}
              </h4>
              
              {/* Product Badges */}
              {currentProduct.badges && currentProduct.badges.length > 0 && (
                <div className="flex flex-wrap gap-0.5 md:gap-1.5 mb-1.5 md:mb-3">
                  {currentProduct.badges.slice(0, 4).map((badge, idx) => (
                    <Badge 
                      key={idx} 
                      variant="outline" 
                      className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0.5 bg-neutral-50 border-neutral-200 text-neutral-700"
                    >
                      {badge}
                    </Badge>
                  ))}
                  {currentProduct.badges.length > 4 && (
                    <Badge variant="outline" className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0.5 bg-neutral-50 border-neutral-200 text-neutral-700">
                      +{currentProduct.badges.length - 4}
                    </Badge>
                  )}
                </div>
              )}

              {/* Storage & Stock Info */}
              <div className="flex items-center justify-between text-xs md:text-sm mb-1.5 md:mb-3">
                {currentProduct.storage && (
                  <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700 text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0.5">
                    {currentProduct.storage}
                  </Badge>
                )}
                {currentProduct.inventory_quantity !== undefined && (
                  <span className={`text-[9px] md:text-xs font-medium ${
                    currentProduct.inventory_quantity === 0 
                      ? 'text-red-600' 
                      : currentProduct.inventory_quantity <= 5 
                      ? 'text-amber-600' 
                      : 'text-green-600'
                  }`}>
                    {currentProduct.inventory_quantity === 0 
                      ? 'Out of Stock' 
                      : currentProduct.inventory_quantity <= 5 
                      ? `Only ${currentProduct.inventory_quantity} left` 
                      : 'In Stock'}
                  </span>
                )}
              </div>

              {/* Cart Status */}
              {currentCartQuantity > 0 && (
                <div className="mb-1.5 md:mb-3 bg-green-50 border border-green-200 rounded-md md:rounded-lg p-1 md:p-2">
                  <p className="text-[9px] md:text-xs text-green-800 font-medium">
                    {currentCartQuantity} in cart {!canAddMore && '(Max reached)'}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-1 md:gap-2">
                <Button
                  onClick={handleAddToCart}
                  disabled={isOutOfStock || !canAddMore}
                  className="bg-green-600 hover:bg-green-700 disabled:opacity-50 h-7 md:h-10 text-[10px] md:text-sm px-1.5 md:px-4"
                >
                  <ShoppingCart className="w-3 h-3 md:w-4 md:h-4 mr-0.5 md:mr-2" />
                  <span className="hidden sm:inline">
                    {isOutOfStock 
                      ? 'Out of Stock' 
                      : !canAddMore 
                      ? 'Max Qty' 
                      : 'Add to Cart'}
                  </span>
                  <span className="sm:hidden">
                    {isOutOfStock 
                      ? 'Out' 
                      : !canAddMore 
                      ? 'Max' 
                      : 'Add'}
                  </span>
                </Button>
                <Link to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(vendor.name)}`}>
                  <Button 
                    variant="outline"
                    className="w-full h-7 md:h-10 text-[10px] md:text-sm px-1.5 md:px-4"
                  >
                    <ShoppingBag className="w-3 h-3 md:w-4 md:h-4 mr-0.5 md:mr-2" />
                    <span className="hidden sm:inline">View Store</span>
                    <span className="sm:hidden">View</span>
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}