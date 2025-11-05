import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Badge } from "@/components/ui/badge";
import { Star, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "../cart/CartContext";

export default function VendorProductItem({ product }) {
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
  const isOutOfStock = inventoryQty === 0;
  const cartItem = cartItems.find(item => item.id === product.id);
  const currentCartQuantity = cartItem ? cartItem.quantity : 0;
  const canAddMore = currentCartQuantity < inventoryQty;

  return (
    <div className="flex-shrink-0 w-48 bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-amber-50 to-green-50">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ShoppingCart className="w-12 h-12 text-green-600 opacity-20" />
          </div>
        )}
        
        {isOutOfStock && (
          <div className="absolute top-2 left-2">
            <Badge variant="secondary" className="bg-red-100 text-red-700 border-red-200 text-xs">
              Out of Stock
            </Badge>
          </div>
        )}
      </div>

      <div className="p-3">
        <h4 className="text-sm font-semibold text-gray-900 mb-1 line-clamp-2">
          {product.name}
        </h4>
        
        {product.rating && (
          <div className="flex items-center gap-1 text-xs text-gray-600 mb-2">
            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
            <span className="font-medium">{product.rating.toFixed(1)}</span>
          </div>
        )}

        {product.badges && product.badges.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {product.badges.slice(0, 2).map((badge, idx) => (
              <Badge 
                key={idx} 
                variant="outline" 
                className="text-xs px-1.5 py-0 bg-neutral-50 border-neutral-200 text-neutral-700"
              >
                {badge}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="text-base font-bold text-gray-900">
              ${product.price.toFixed(2)}
            </span>
            {product.unit && (
              <span className="text-xs text-gray-500 ml-1">/ {product.unit}</span>
            )}
          </div>
        </div>

        {currentCartQuantity > 0 && (
          <div className="mb-2 bg-green-50 border border-green-200 rounded px-2 py-1">
            <p className="text-xs text-green-800 font-medium">
              {currentCartQuantity} in cart
            </p>
          </div>
        )}

        <Button
          onClick={handleAddToCart}
          disabled={isOutOfStock || !canAddMore}
          size="sm"
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-xs"
        >
          <ShoppingCart className="w-3 h-3 mr-1" />
          {isOutOfStock ? 'Out of Stock' : !canAddMore ? 'Max Qty' : 'Add to Cart'}
        </Button>
      </div>
    </div>
  );
}