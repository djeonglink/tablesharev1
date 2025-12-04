import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Store, ShoppingCart, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "../cart/CartContext";

export default function ProductCard({ product, hideVendor = false }) {
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [modalImageIndex, setModalImageIndex] = useState(0);
  const { addToCart, cartItems, updateQuantity, removeFromCart } = useCart();

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const cartItem = cartItems.find(item => item.id === product.id);
    const currentCartQuantity = cartItem ? cartItem.quantity : 0;
    const availableInventory = product.inventory_quantity || 0;
    
    if (currentCartQuantity >= availableInventory) {
      alert(`Cannot add more. Only ${availableInventory} available in stock.`);
      return;
    }
    
    addToCart(product);
  };

  const inventoryQty = product.inventory_quantity || 0;
  const isLowStock = inventoryQty > 0 && inventoryQty <= 5;
  const isOutOfStock = inventoryQty === 0;
  
  const cartItem = cartItems.find(item => item.id === product.id);
  const currentCartQuantity = cartItem ? cartItem.quantity : 0;
  const canAddMore = currentCartQuantity < inventoryQty;

  const displayLocation = product.vendor_city || product.location;

  return (
    <>
    <Card className="group overflow-hidden hover:shadow-lg transition-all duration-300 border-gray-200 rounded-xl md:rounded-2xl h-full flex flex-col">
      <div className="relative aspect-[16/9] md:aspect-[4/3] overflow-hidden bg-gradient-to-br from-amber-50 to-green-50">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Store className="w-16 h-16 text-green-600 opacity-20" />
          </div>
        )}
        
        {isOutOfStock && (
          <div className="absolute top-1.5 md:top-3 left-1.5 md:left-3">
            <Badge variant="secondary" className="bg-red-100 text-red-700 border-red-200 text-[10px] md:text-xs px-1.5 py-0.5 md:px-2 md:py-0.5">
              Out of Stock
            </Badge>
          </div>
        )}
        {isLowStock && (
          <div className="absolute top-1.5 md:top-3 left-1.5 md:left-3">
            <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-amber-200 text-[10px] md:text-xs px-1.5 py-0.5 md:px-2 md:py-0.5">
              Only {inventoryQty} left
            </Badge>
          </div>
        )}
      </div>

      <CardContent className="p-2 md:p-4 flex-1 flex flex-col">
        <h3 
          className="text-xs md:text-base font-semibold text-gray-900 mb-0.5 md:mb-1 line-clamp-1 group-hover:text-green-700 transition-colors cursor-pointer hover:underline"
          onClick={() => setShowDetailModal(true)}
        >
          {product.name}
        </h3>
        
        {/* Vendor and Rating */}
        <div className="flex items-center justify-between mb-1 md:mb-2">
          {!hideVendor && product.vendor_name && (
            <Link 
              to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(product.vendor_name)}`}
              className="text-[10px] md:text-sm text-gray-500 hover:text-green-600 hover:underline truncate flex-1"
              onClick={(e) => e.stopPropagation()}
            >
              {product.vendor_name}
            </Link>
          )}
          {product.rating && (
            <div className="flex items-center gap-0.5 md:gap-1 text-[10px] md:text-xs text-gray-600 ml-2">
              <Star className="w-2.5 h-2.5 md:w-3 md:h-3 fill-yellow-400 text-yellow-400" />
              <span className="font-medium">{product.rating.toFixed(1)}</span>
              {product.reviews && (
                <span className="text-gray-400">({product.reviews})</span>
              )}
            </div>
          )}
        </div>

        {/* Dietary Badges */}
        {product.badges && product.badges.length > 0 && (
          <div className="flex flex-wrap gap-0.5 md:gap-1 mb-1.5 md:mb-3">
            {product.badges.slice(0, 3).map((badge, idx) => (
              <Badge 
                key={idx} 
                variant="outline" 
                className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0 bg-neutral-50 border-neutral-200 text-neutral-700"
              >
                {badge}
              </Badge>
            ))}
            {product.badges.length > 3 && (
              <Badge variant="outline" className="text-[9px] md:text-xs px-1 py-0 md:px-2 md:py-0 bg-neutral-50 border-neutral-200 text-neutral-700">
                +{product.badges.length - 3}
              </Badge>
            )}
          </div>
        )}

        {/* Price and Storage */}
        <div className="flex items-center justify-between mb-1.5 md:mb-3 mt-auto">
          <div>
            <span className="text-sm md:text-lg font-bold text-gray-900">
              ${product.price.toFixed(2)}
            </span>
            {product.unit && (
              <span className="text-[10px] md:text-sm text-gray-500 ml-0.5 md:ml-1">/ {product.unit}</span>
            )}
          </div>
          {product.storage && (
            <Badge variant="outline" className="text-[9px] md:text-xs bg-blue-50 border-blue-200 text-blue-700 px-1 py-0 md:px-2 md:py-0.5">
              {product.storage}
            </Badge>
          )}
        </div>

        {currentCartQuantity > 0 ? (
          <div className="flex items-center justify-between gap-2">
            <Button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (currentCartQuantity > 1) {
                  updateQuantity(product.id, currentCartQuantity - 1);
                } else {
                  removeFromCart(product.id);
                }
              }}
              variant="outline"
              className="h-7 md:h-9 w-7 md:w-9 p-0 flex-shrink-0"
            >
              <span className="text-lg font-bold">−</span>
            </Button>
            <span className="text-sm md:text-base font-semibold text-gray-900 min-w-[2rem] text-center">
              {currentCartQuantity}
            </span>
            <Button
              onClick={handleAddToCart}
              disabled={!canAddMore}
              className="h-7 md:h-9 w-7 md:w-9 p-0 bg-green-600 hover:bg-green-700 disabled:opacity-50 flex-shrink-0"
            >
              <span className="text-lg font-bold">+</span>
            </Button>
          </div>
        ) : (
          <Button
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 h-7 md:h-9 text-[10px] md:text-sm px-2 md:px-4"
          >
            <ShoppingCart className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
            {isOutOfStock 
              ? 'Out of Stock' 
              : isLowStock 
              ? `Add to Cart (${inventoryQty} left)` 
              : 'Add to Cart'}
          </Button>
        )}
      </CardContent>
    </Card>

    {/* Product Detail Modal */}
    <Dialog open={showDetailModal} onOpenChange={(open) => {
      setShowDetailModal(open);
      if (!open) setModalImageIndex(0);
    }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-gray-900">
            {product.name}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 mt-2">
          {(() => {
            const allImages = [
              product.image_url,
              ...(product.image_urls || [])
            ].filter(Boolean);
            
            if (allImages.length === 0) return null;
            
            return (
              <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100">
                <img
                  src={allImages[modalImageIndex]}
                  alt={`${product.name} - Image ${modalImageIndex + 1}`}
                  className="w-full h-full object-cover"
                />
                
                {allImages.length > 1 && (
                  <>
                    <button
                      onClick={() => setModalImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg"
                    >
                      <ChevronLeft className="w-5 h-5 text-gray-800" />
                    </button>
                    <button
                      onClick={() => setModalImageIndex((prev) => (prev + 1) % allImages.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg"
                    >
                      <ChevronRight className="w-5 h-5 text-gray-800" />
                    </button>
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                      {allImages.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => setModalImageIndex(idx)}
                          className={`w-2 h-2 rounded-full transition-all ${
                            idx === modalImageIndex ? "bg-white w-4" : "bg-white/60 hover:bg-white/80"
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          <div className="flex items-center justify-between">
            {!hideVendor && product.vendor_name && (
              <Link 
                to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(product.vendor_name)}`}
                className="text-sm text-green-600 hover:text-green-700 hover:underline font-medium"
                onClick={() => setShowDetailModal(false)}
              >
                {product.vendor_name}
              </Link>
            )}
            <span className="text-lg font-bold text-green-700">
              ${product.price.toFixed(2)}
              {product.unit && <span className="text-sm font-normal text-gray-600 ml-1">/ {product.unit}</span>}
            </span>
          </div>

          {product.description && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Description</h4>
              <p className="text-sm text-gray-700 leading-relaxed">
                {product.description}
              </p>
            </div>
          )}

          {product.badges && product.badges.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {product.badges.map((badge, idx) => (
                <Badge 
                  key={idx} 
                  variant="outline" 
                  className="text-xs bg-neutral-50 border-neutral-200 text-neutral-700"
                >
                  {badge}
                </Badge>
              ))}
            </div>
          )}

          {product.storage && (
            <Badge variant="outline" className="text-xs bg-blue-50 border-blue-200 text-blue-700">
              Storage: {product.storage}
            </Badge>
          )}

          <div className={`p-3 rounded-lg ${
            isOutOfStock ? 'bg-red-50 border border-red-200' : 
            isLowStock ? 'bg-amber-50 border border-amber-200' : 
            'bg-green-50 border border-green-200'
          }`}>
            <p className={`text-sm font-medium ${
              isOutOfStock ? 'text-red-700' : 
              isLowStock ? 'text-amber-700' : 
              'text-green-700'
            }`}>
              {isOutOfStock ? '❌ Out of Stock' : 
               isLowStock ? `⚠️ Only ${inventoryQty} left in stock` : 
               `✓ ${inventoryQty} available`}
            </p>
          </div>

          <Button
            onClick={(e) => {
              handleAddToCart(e);
              if (!isOutOfStock && canAddMore) {
                setShowDetailModal(false);
              }
            }}
            disabled={isOutOfStock || !canAddMore}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {isOutOfStock 
              ? 'Out of Stock' 
              : !canAddMore 
              ? `Max Qty Reached (${inventoryQty})` 
              : 'Add to Cart'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}