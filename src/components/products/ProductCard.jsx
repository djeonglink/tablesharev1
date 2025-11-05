import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Store, ShoppingCart, Star } from "lucide-react";
import { useCart } from "../cart/CartContext";

export default function ProductCard({ product, hideVendor = false }) {
  const { addToCart, cartItems } = useCart();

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
        <h3 className="text-xs md:text-base font-semibold text-gray-900 mb-0.5 md:mb-1 line-clamp-1 group-hover:text-green-700 transition-colors">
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
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 h-7 md:h-9 text-[10px] md:text-sm px-2 md:px-4"
        >
          <ShoppingCart className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
          {isOutOfStock 
            ? 'Out of Stock' 
            : !canAddMore 
            ? `Max Quantity (${inventoryQty})` 
            : isLowStock 
            ? `Add to Cart (${inventoryQty} left)` 
            : 'Add to Cart'}
        </Button>
      </CardContent>
    </Card>
  );
}