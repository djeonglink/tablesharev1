import React from "react";
import { useCart } from "./CartContext";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import { useQuery } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Plus, Minus, Trash2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Helper to check if user is 18+
function isUserOver18(birthday) {
  if (!birthday) return false;
  const birthDate = new Date(birthday + 'T00:00:00');
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 18;
}

export default function CartDrawer() {
  const { cartItems, removeFromCart, updateQuantity, getCartTotal, getCartCount, clearCart } = useCart();
  const [open, setOpen] = React.useState(false);
  const [user, setUser] = React.useState(null);
  const [userLoaded, setUserLoaded] = React.useState(false);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const userData = await base44.auth.me();
        setUser(userData);
      } catch (error) {
        console.log("User not logged in");
      } finally {
        setUserLoaded(true);
      }
    };
    loadUser();
  }, []);

  const cartCount = getCartCount();
  const cartTotal = getCartTotal();
  const isOver18 = isUserOver18(user?.birthday);

  // Fetch current product inventory to validate cart quantities
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
    initialData: [],
  });

  const handleUpdateQuantity = (item, newQuantity) => {
    // Find the current product inventory
    const currentProduct = products.find(p => p.id === item.id);
    const availableInventory = currentProduct?.inventory_quantity || 0;
    
    // Check if new quantity exceeds available inventory
    if (newQuantity > availableInventory) {
      alert(`Cannot add more. Only ${availableInventory} available in stock.`);
      return;
    }
    
    updateQuantity(item.id, newQuantity);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="relative">
          <ShoppingCart className="w-5 h-5" />
          {cartCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 bg-green-600">
              {cartCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Shopping Cart ({cartCount} {cartCount === 1 ? 'item' : 'items'})
          </SheetTitle>
          <SheetDescription>
            Review your items and proceed to checkout
          </SheetDescription>
        </SheetHeader>

        <div className="mt-8 space-y-4">
          {cartItems.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-600">Your cart is empty</p>
              <Button
                onClick={() => setOpen(false)}
                className="mt-4 bg-green-600 hover:bg-green-700"
              >
                Continue Shopping
              </Button>
            </div>
          ) : (
            <>
              {cartItems.map((item) => {
                const currentProduct = products.find(p => p.id === item.id);
                const availableInventory = currentProduct?.inventory_quantity || 0;
                const canAddMore = item.quantity < availableInventory;
                
                return (
                  <div key={item.id} className="flex gap-4 p-4 border border-gray-200 rounded-lg">
                    <div className="w-20 h-20 bg-gray-100 rounded-lg flex-shrink-0 overflow-hidden">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ShoppingCart className="w-8 h-8 text-gray-400" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 mb-1 truncate">{item.name}</h4>
                      <p className="text-sm text-gray-600 mb-2">{item.vendor_name}</p>
                      
                      {availableInventory < item.quantity && (
                        <p className="text-xs text-red-600 mb-2">
                          ⚠️ Only {availableInventory} left in stock
                        </p>
                      )}
                      
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleUpdateQuantity(item, item.quantity - 1)}
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="text-sm font-medium w-8 text-center">{item.quantity}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleUpdateQuantity(item, item.quantity + 1)}
                            disabled={!canAddMore}
                            title={!canAddMore ? `Max quantity: ${availableInventory}` : ''}
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                        <span className="text-sm font-semibold text-green-700">
                          ${(item.price * item.quantity).toFixed(2)}
                        </span>
                      </div>
                      
                      {!canAddMore && (
                        <p className="text-xs text-amber-600 mt-1">
                          Max quantity reached
                        </p>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => removeFromCart(item.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                );
              })}

              <SheetFooter className="flex-col gap-4 mt-6">
                <div className="w-full space-y-2">
                  <div className="flex justify-between text-lg font-semibold">
                    <span>Total:</span>
                    <span className="text-green-700">${cartTotal.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-gray-500 text-center">
                    Taxes and fees calculated at checkout
                  </p>
                </div>

                <div className="w-full space-y-2">
                  {!isOver18 && userLoaded && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-2">
                      <p className="text-sm text-red-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        {!user?.birthday 
                          ? "Please add your birthday in your profile to checkout. You must be 18+ to purchase."
                          : "You must be 18 years or older to make purchases."
                        }
                      </p>
                    </div>
                  )}
                  <Link to={isOver18 ? createPageUrl("Checkout") : createPageUrl("Profile")} className="block w-full">
                    <Button 
                      className={`w-full py-6 text-base ${isOver18 ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-400 hover:bg-gray-500'}`} 
                      onClick={() => setOpen(false)}
                    >
                      {isOver18 ? 'Proceed to Checkout' : 'Update Profile'}
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={clearCart}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Clear Cart
                  </Button>
                </div>
              </SheetFooter>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}