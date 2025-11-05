import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Store, ShoppingCart, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "../cart/CartContext";
import { motion, AnimatePresence } from "framer-motion";

export default function ProductCardMultiVendor({ productName, variants }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { addToCart, cartItems } = useCart();

  const nextVariant = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % variants.length);
  };

  const prevVariant = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + variants.length) % variants.length);
  };

  const currentProduct = variants[currentIndex];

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

  const inventoryQty = currentProduct.inventory_quantity || 0;
  const isLowStock = inventoryQty > 0 && inventoryQty <= 5;
  const isOutOfStock = inventoryQty === 0;
  
  const cartItem = cartItems.find(item => item.id === currentProduct.id);
  const currentCartQuantity = cartItem ? cartItem.quantity : 0;
  const canAddMore = currentCartQuantity < inventoryQty;

  return (
    <Card className="group overflow-hidden hover:shadow-lg transition-all duration-300 border-gray-200 rounded-xl md:rounded-2xl h-full flex flex-col">
      <div className="relative aspect-[16/9] md:aspect-[4/3] overflow-hidden bg-gradient-to-br from-amber-50 to-green-50">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full h-full"
          >
            {currentProduct.image_url ? (
              <img
                src={currentProduct.image_url}
                alt={currentProduct.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Store className="w-16 h-16 text-green-600 opacity-20" />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Arrows */}
        {variants.length > 1 && (
          <>
            <button
              onClick={prevVariant}
              className="absolute left-1.5 md:left-3 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10"
              aria-label="Previous vendor"
            >
              <ChevronLeft className="w-3.5 h-3.5 md:w-5 md:h-5 text-gray-800" />
            </button>
            <button
              onClick={nextVariant}
              className="absolute right-1.5 md:right-3 top-1/2 -translate-y-1/2 w-7 h-7 md:w-10 md:h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10"
              aria-label="Next vendor"
            >
              <ChevronRight className="w-3.5 h-3.5 md:w-5 md:h-5 text-gray-800" />
            </button>
          </>
        )}

        {/* Variant Counter Dots */}
        {variants.length > 1 && (
          <div className="absolute bottom-1.5 md:bottom-3 left-1/2 -translate-x-1/2 flex gap-1 md:gap-1.5 z-10">
            {variants.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCurrentIndex(idx);
                }}
                className={`w-1 h-1 md:w-2 md:h-2 rounded-full transition-all ${
                  idx === currentIndex
                    ? "bg-white w-3 md:w-6"
                    : "bg-white/60 hover:bg-white/80"
                }`}
                aria-label={`View vendor ${idx + 1}`}
              />
            ))}
          </div>
        )}

        {/* Vendor Count Badge */}
        {variants.length > 1 && (
          <div className="absolute top-1.5 md:top-3 left-1.5 md:left-3 z-10">
            <Badge className="bg-green-600 text-white font-medium px-1.5 py-0.5 md:px-3 md:py-1 shadow-lg text-[10px] md:text-xs">
              {variants.length} Vendors
            </Badge>
          </div>
        )}

        {/* Stock Status */}
        {isOutOfStock && (
          <div className={`absolute ${variants.length > 1 ? 'top-8 md:top-14' : 'top-1.5 md:top-3'} left-1.5 md:left-3 z-10`}>
            <Badge variant="secondary" className="bg-red-100 text-red-700 border-red-200 text-[10px] md:text-xs px-1.5 py-0.5 md:px-2 md:py-0.5">
              Out of Stock
            </Badge>
          </div>
        )}
        {isLowStock && (
          <div className={`absolute ${variants.length > 1 ? 'top-8 md:top-14' : 'top-1.5 md:top-3'} left-1.5 md:left-3 z-10`}>
            <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] md:text-xs px-1.5 py-0.5 md:px-2 md:py-0.5">
              Only {inventoryQty} left
            </Badge>
          </div>
        )}

        {/* Price Badge */}
        <div className="absolute top-1.5 md:top-3 right-1.5 md:right-3 z-10">
          <Badge className="bg-white text-gray-900 font-bold px-1.5 py-0.5 md:px-3 md:py-1.5 shadow-lg text-[10px] md:text-sm">
            ${currentProduct.price.toFixed(2)}
            {currentProduct.unit && <span className="text-[9px] md:text-xs font-normal text-gray-600 ml-0.5 md:ml-1">/ {currentProduct.unit}</span>}
          </Badge>
        </div>
      </div>

      <CardContent className="p-2 md:p-4 flex-1 flex flex-col">
        <h3 className="text-xs md:text-base font-semibold text-gray-900 mb-0.5 md:mb-1 line-clamp-1 group-hover:text-green-700 transition-colors">
          {productName}
        </h3>
        
        {/* Vendor and Rating */}
        <div className="flex items-center justify-between mb-1 md:mb-2">
          <Link 
            to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(currentProduct.vendor_name)}`}
            className="text-[10px] md:text-sm text-gray-500 hover:text-green-600 hover:underline truncate flex-1"
            onClick={(e) => e.stopPropagation()}
          >
            {currentProduct.vendor_name}
          </Link>
          {currentProduct.rating && (
            <div className="flex items-center gap-0.5 md:gap-1 text-[10px] md:text-xs text-gray-600 ml-2">
              <Star className="w-2.5 h-2.5 md:w-3 md:h-3 fill-yellow-400 text-yellow-400" />
              <span className="font-medium">{currentProduct.rating.toFixed(1)}</span>
              {currentProduct.reviews && (
                <span className="text-gray-400">({currentProduct.reviews})</span>
              )}
            </div>
          )}
        </div>

        {/* Dietary Badges */}
        {currentProduct.badges && currentProduct.badges.length > 0 && (
          <div className="flex flex-wrap gap-0.5 md:gap-1 mb-1.5 md:mb-3">
            {currentProduct.badges.slice(0, 3).map((badge, idx) => (
              <Badge 
                key={idx} 
                variant="outline" 
                className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0 bg-neutral-50 border-neutral-200 text-neutral-700"
              >
                {badge}
              </Badge>
            ))}
            {currentProduct.badges.length > 3 && (
              <Badge variant="outline" className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0 bg-neutral-50 border-neutral-200 text-neutral-700">
                +{currentProduct.badges.length - 3}
              </Badge>
            )}
          </div>
        )}

        {/* Storage Info */}
        {currentProduct.storage && (
          <div className="mb-1.5 md:mb-3">
            <Badge variant="outline" className="text-[9px] md:text-xs bg-blue-50 border-blue-200 text-blue-700 px-1 py-0 md:px-2 md:py-0.5">
              {currentProduct.storage}
            </Badge>
          </div>
        )}

        {/* Cart Status */}
        {currentCartQuantity > 0 && (
          <div className="mb-1.5 md:mb-3 bg-green-50 border border-green-200 rounded-md md:rounded-lg p-1 md:p-2">
            <p className="text-[9px] md:text-xs text-green-800 font-medium">
              {currentCartQuantity} in cart {!canAddMore && '(Max reached)'}
            </p>
          </div>
        )}

        <Button
          onClick={handleAddToCart}
          disabled={isOutOfStock || !canAddMore}
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 h-7 md:h-9 text-[10px] md:text-sm px-2 md:px-4 mt-auto"
        >
          <ShoppingCart className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
          {isOutOfStock 
            ? 'Out of Stock' 
            : !canAddMore 
            ? `Max Qty (${inventoryQty})` 
            : isLowStock 
            ? `Add (${inventoryQty} left)` 
            : 'Add to Cart'}
        </Button>
      </CardContent>
    </Card>
  );
}