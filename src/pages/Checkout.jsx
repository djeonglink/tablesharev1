
import React, { useState, useEffect } from "react";
import { useCart } from "../components/cart/CartContext";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { ArrowLeft, CreditCard, Smartphone, Lock, CheckCircle, Loader2, Truck, Store, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import PickupTimeSelector from "../components/checkout/PickupTimeSelector";
import { Badge } from "@/components/ui/badge"; // Import Badge component

export default function Checkout() {
  const { cartItems, getCartTotal, clearCart } = useCart();
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [deliveryMethod, setDeliveryMethod] = useState("pickup");
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [refreshedCartItems, setRefreshedCartItems] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [formData, setFormData] = useState({
    email: "",
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    cardNumber: "",
    cardExpiry: "",
    cardCvc: "",
  });
  const [pickupTimes, setPickupTimes] = useState({});

  // Refresh cart items with latest product data (including availability_schedule)
  useEffect(() => {
    refreshCartProducts();
  }, [cartItems]);

  const refreshCartProducts = async () => {
    if (cartItems.length === 0) {
      setRefreshedCartItems([]);
      setLoadingProducts(false);
      return;
    }

    setLoadingProducts(true);
    try {
      const allProducts = await base44.entities.Product.list();
      
      // Match cart items with fresh product data
      const refreshed = cartItems.map(cartItem => {
        const freshProduct = allProducts.find(p => p.id === cartItem.id);
        if (freshProduct) {
          // Merge cart quantity with fresh product data
          return {
            ...freshProduct,
            quantity: cartItem.quantity
          };
        }
        // If product not found, return cart item as-is
        return cartItem;
      });
      
      setRefreshedCartItems(refreshed);
    } catch (error) {
      console.error("Error refreshing cart products:", error);
      // Fallback to original cart items if refresh fails
      setRefreshedCartItems(cartItems);
    } finally {
      setLoadingProducts(false);
    }
  };

  const subtotal = getCartTotal();
  const tax = subtotal * 0.08;
  const total = subtotal + tax;

  // Check if all pickup times are selected
  const allPickupTimesSelected = deliveryMethod === "pickup" 
    ? refreshedCartItems.every((item, idx) => pickupTimes[idx])
    : true;

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handlePickupTimeChange = (itemIndex, value) => {
    setPickupTimes({
      ...pickupTimes,
      [itemIndex]: value
    });
  };

  const handleApplePay = async () => {
    // Validate pickup times if pickup method is selected
    if (deliveryMethod === "pickup" && !allPickupTimesSelected) {
      alert("Please select pickup times for all items before proceeding.");
      return;
    }

    setIsProcessing(true);
    
    setTimeout(async () => {
      await processOrder("apple_pay");
    }, 2000);
  };

  const handleCardPayment = async (e) => {
    e.preventDefault();
    
    // Validate pickup times if pickup method is selected
    if (deliveryMethod === "pickup" && !allPickupTimesSelected) {
      alert("Please select pickup times for all items before proceeding.");
      return;
    }

    setIsProcessing(true);

    setTimeout(async () => {
      await processOrder("credit_card");
    }, 2000);
  };

  const processOrder = async (paymentType) => {
    try {
      const user = await base44.auth.me();
      
      // Double-check pickup times validation
      if (deliveryMethod === "pickup") {
        const missingPickupTimes = refreshedCartItems.filter((item, idx) => !pickupTimes[idx]);
        if (missingPickupTimes.length > 0) {
          alert("Please select pickup times for all items before proceeding.");
          setIsProcessing(false);
          return;
        }
      }
      
      const deliveryInfo = deliveryMethod === "pickup" 
        ? "Pickup at vendor location" 
        : `${formData.address}, ${formData.city}, ${formData.state} ${formData.zipCode}`;

      // Create order record
      const orderData = {
        customer_email: formData.email || user.email,
        customer_name: formData.fullName || user.full_name,
        customer_phone: formData.phone,
        items: refreshedCartItems.map((item, idx) => ({
          product_id: item.id,
          product_name: item.name,
          vendor_name: item.vendor_name,
          quantity: item.quantity,
          price: item.price,
          image_url: item.image_url,
          selected_pickup_time: deliveryMethod === "pickup" ? pickupTimes[idx] : null
        })),
        subtotal: subtotal,
        tax: tax,
        total: total,
        delivery_method: deliveryMethod,
        delivery_info: deliveryInfo,
        payment_method: paymentType,
        status: "pending"
      };

      await base44.entities.Order.create(orderData);

      // Deduct inventory for each product
      for (const item of refreshedCartItems) {
        const products = await base44.entities.Product.list();
        const currentProduct = products.find(p => p.id === item.id);
        
        if (currentProduct) {
          const newInventory = (currentProduct.inventory_quantity || 0) - item.quantity;
          await base44.entities.Product.update(item.id, {
            inventory_quantity: Math.max(0, newInventory),
            in_stock: newInventory > 0
          });
        }
      }

      // Get all vendors to get their full address information
      const vendors = await base44.entities.Vendor.list();

      // Group cart items by vendor
      const itemsByVendor = refreshedCartItems.reduce((acc, item, idx) => {
        if (!acc[item.vendor_name]) {
          acc[item.vendor_name] = [];
        }
        acc[item.vendor_name].push({
          ...item,
          pickupTime: pickupTimes[idx]
        });
        return acc;
      }, {});

      // Send email to each vendor
      for (const [vendorName, items] of Object.entries(itemsByVendor)) {
        const vendor = vendors.find(v => v.name === vendorName);
        
        if (vendor && vendor.owner_email) {
          const vendorTotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
          
          await base44.integrations.Core.SendEmail({
            to: vendor.owner_email,
            subject: `New Order from ${formData.fullName || user.full_name} - TableShare`,
            body: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #16a34a;">🎉 You have a new order!</h2>
                
                <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 15px; margin: 20px 0;">
                  <h3 style="margin-top: 0; color: #15803d;">Customer Information</h3>
                  <p style="margin: 5px 0;"><strong>Name:</strong> ${formData.fullName || user.full_name}</p>
                  <p style="margin: 5px 0;"><strong>Email:</strong> ${formData.email || user.email}</p>
                  <p style="margin: 5px 0;"><strong>Phone:</strong> ${formData.phone}</p>
                </div>
                
                <div style="background-color: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0;">
                  <h3 style="margin-top: 0; color: #1e40af;">📅 Pickup Schedule</h3>
                  ${items.map((item) => `
                    <div style="background-color: white; padding: 10px; margin: 10px 0; border-radius: 5px;">
                      <p style="margin: 5px 0; font-weight: bold;">${item.name} (Qty: ${item.quantity})</p>
                      <p style="margin: 5px 0; color: #1e40af;">
                        <strong>📍 Pickup Time:</strong> ${item.pickupTime || 'Not specified'}
                      </p>
                      <p style="margin: 5px 0;"><strong>Price:</strong> $${(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  `).join('')}
                </div>
                
                <div style="background-color: #f3f4f6; padding: 15px; margin: 20px 0; border-radius: 5px;">
                  <h3 style="margin-top: 0;">Order Summary</h3>
                  <p style="margin: 5px 0;"><strong>Your Earnings (before fees):</strong> <span style="color: #16a34a; font-size: 1.2em; font-weight: bold;">$${vendorTotal.toFixed(2)}</span></p>
                </div>
                
                <hr style="margin: 20px 0; border: none; border-top: 1px solid #e5e7eb;">
                
                <p style="color: #6b7280; font-size: 14px;">
                  Please prepare this order for pickup at the scheduled times above. 
                  Contact the customer at ${formData.phone || formData.email || user.email} if you have any questions.
                </p>
                
                <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
                  This is an automated email from TableShare.
                </p>
              </div>
            `
          });
        } else {
          console.warn(`Vendor ${vendorName} not found or has no owner_email for order notification.`);
        }
      }

      // Build detailed pickup information for customer email
      let pickupDetailsHtml = '';
      for (const [vendorName, items] of Object.entries(itemsByVendor)) {
        const vendor = vendors.find(v => v.name === vendorName);
        
        pickupDetailsHtml += `
          <div style="background-color: #f0fdf4; border: 2px solid #16a34a; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #15803d;">📍 ${vendorName}</h3>
            
            ${vendor ? `
              <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 15px 0;">
                <p style="margin: 5px 0; font-weight: bold; color: #15803d;">Pickup Address:</p>
                <p style="margin: 5px 0; font-size: 16px;">${vendor.address || ''}</p>
                <p style="margin: 5px 0; font-size: 16px;">${vendor.city || ''}, ${vendor.state || ''} ${vendor.zipcode || ''}</p>
                ${vendor.phone ? `<p style="margin: 10px 0 5px 0;"><strong>Phone:</strong> ${vendor.phone}</p>` : ''}
              </div>
            ` : ''}
            
            <h4 style="color: #15803d; margin-top: 15px;">Your Items & Pickup Times:</h4>
            ${items.map((item) => `
              <div style="background-color: white; padding: 12px; margin: 10px 0; border-left: 4px solid #3b82f6; border-radius: 5px;">
                <p style="margin: 5px 0; font-weight: bold; font-size: 15px;">${item.name}</p>
                <p style="margin: 5px 0; color: #1e40af; font-weight: bold;">
                  📅 Pickup: ${item.pickupTime || 'Time not selected'}
                </p>
                <p style="margin: 5px 0;">Quantity: ${item.quantity} - $${(item.price * item.quantity).toFixed(2)}</p>
              </div>
            `).join('')}
          </div>
        `;
      }

      // Send confirmation email to customer
      await base44.integrations.Core.SendEmail({
        to: formData.email || user.email,
        subject: "Order Confirmation - TableShare 🌱",
        body: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #16a34a;">🎉 Thank you for your order!</h2>
            
            <div style="background-color: #dbeafe; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #1e40af;">Order Summary</h3>
              <p style="margin: 5px 0;"><strong>Order Total:</strong> <span style="color: #16a34a; font-size: 1.3em; font-weight: bold;">$${total.toFixed(2)}</span></p>
              <p style="margin: 5px 0; font-size: 14px; color: #6b7280;">(Includes $${tax.toFixed(2)} tax)</p>
            </div>
            
            <h3 style="color: #15803d;">📍 Pickup Information</h3>
            <p style="font-size: 14px; color: #6b7280;">
              Please pick up your items at the locations and times listed below:
            </p>
            
            ${pickupDetailsHtml}
            
            <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
              <p style="margin: 5px 0; font-weight: bold; color: #92400e;">Important Reminders:</p>
              <ul style="margin: 10px 0; padding-left: 20px; color: #92400e;">
                <li>Bring this email or your order number with you</li>
                <li>Arrive during your selected pickup time window</li>
                <li>Contact the vendor if you need to reschedule</li>
              </ul>
            </div>
            
            <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <h3 style="margin-top: 0;">Contact Information</h3>
              <p style="margin: 5px 0;"><strong>Your Email:</strong> ${formData.email || user.email}</p>
              <p style="margin: 5px 0;"><strong>Your Phone:</strong> ${formData.phone}</p>
            </div>
            
            <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
              We'll notify you if there are any updates to your order. Thank you for supporting local farmers and vendors! 🌱
            </p>
            
            <p style="color: #9ca3af; font-size: 12px; margin-top: 20px; border-top: 1px solid #e5e7eb; padding-top: 15px;">
              This is an automated confirmation from TableShare. Please save this email for your records.
            </p>
          </div>
        `
      });

      setOrderComplete(true);
      clearCart();
    } catch (error) {
      console.error("Error processing order:", error);
      alert("There was an error processing your order. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loadingProducts) {
    return (
      <div className="flex items-center justify-center min-h-[calc(10vh-8rem)]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading checkout information...</p>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && !orderComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CreditCard className="w-10 h-10 text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Your cart is empty</h2>
          <p className="text-gray-600 mb-6">Add some products before checking out</p>
          <Link to={createPageUrl("Products")}>
            <Button className="bg-green-600 hover:bg-green-700">
              Browse Products
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (orderComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-md"
        >
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Order Complete!</h2>
          <p className="text-gray-600 mb-6">
            Thank you for your purchase. We've sent a confirmation email to {formData.email || base44.auth.currentUser?.email}.
          </p>
          <div className="space-y-3">
            <Link to={createPageUrl("Products")}>
              <Button className="w-full bg-green-600 hover:bg-green-700">
                Continue Shopping
              </Button>
            </Link>
            <Link to={createPageUrl("Home")}>
              <Button variant="outline" className="w-full">
                Back to Home
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <Link to={createPageUrl("Products")}>
          <Button variant="ghost" className="mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Shopping
          </Button>
        </Link>

        <h1 className="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Forms */}
          <div className="lg:col-span-2 space-y-6">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="your@email.com"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="(555) 123-4567"
                    required
                  />
                </div>
              </CardContent>
            </Card>

            {/* Delivery Method */}
            <Card>
              <CardHeader>
                <CardTitle>Delivery Method</CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup value={deliveryMethod} onValueChange={setDeliveryMethod}>
                  <div className="flex items-center space-x-3 p-4 border rounded-lg mb-3 cursor-pointer hover:bg-gray-50">
                    <RadioGroupItem value="pickup" id="pickup" />
                    <Label htmlFor="pickup" className="flex items-center gap-2 cursor-pointer flex-1">
                      <Store className="w-5 h-5 text-green-600" />
                      <div>
                        <div className="font-medium">Pickup</div>
                        <div className="text-sm text-gray-500">Pick up from vendor location</div>
                      </div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <RadioGroupItem value="delivery" id="delivery" />
                    <Label htmlFor="delivery" className="flex items-center gap-2 cursor-pointer flex-1">
                      <Truck className="w-5 h-5 text-green-600" />
                      <div>
                        <div className="font-medium">Delivery</div>
                        <div className="text-sm text-gray-500">Deliver to your address</div>
                      </div>
                    </Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Delivery Address - Only show if delivery is selected */}
            {deliveryMethod === "delivery" && (
              <Card>
                <CardHeader>
                  <CardTitle>Delivery Address</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="address">Street Address</Label>
                    <Input
                      id="address"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      placeholder="123 Main St"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="city">City</Label>
                      <Input
                        id="city"
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        placeholder="Athens"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="state">State</Label>
                      <Input
                        id="state"
                        name="state"
                        value={formData.state}
                        onChange={handleInputChange}
                        placeholder="GA"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="zipCode">ZIP Code</Label>
                    <Input
                      id="zipCode"
                      name="zipCode"
                      value={formData.zipCode}
                      onChange={handleInputChange}
                      placeholder="30601"
                      required
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Pickup Information */}
            {deliveryMethod === "pickup" && (
              <Card className="bg-green-50 border-green-200">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3 mb-4">
                    <Store className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="font-semibold text-green-900 mb-2">Pickup Locations & Times</h4>
                      <p className="text-sm text-gray-600 mb-4">
                        Select your preferred pickup time for each product
                      </p>
                      
                      {!allPickupTimesSelected && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                          <p className="text-sm font-medium text-red-800 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4" />
                            Please select pickup times for all items to continue
                          </p>
                        </div>
                      )}
                      
                      {/* Pickup Time Selection for Each Item */}
                      <div className="space-y-3">
                        {refreshedCartItems.map((item, index) => (
                          <div key={index} className="bg-white rounded-lg p-3 border border-green-200">
                            <div className="flex items-center gap-3 mb-3">
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.name}
                                  className="w-12 h-12 rounded object-cover"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center">
                                  <Store className="w-6 h-6 text-gray-400" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-gray-900 text-sm">{item.name}</p>
                                <p className="text-xs text-gray-600">{item.vendor_name}</p>
                                <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                              </div>
                              {!pickupTimes[index] && (
                                <Badge variant="destructive" className="bg-red-100 text-red-700 border-red-300">
                                  Required
                                </Badge>
                              )}
                            </div>
                            
                            <PickupTimeSelector
                              item={item}
                              selectedTime={pickupTimes[index]}
                              onSelectTime={(time) => handlePickupTimeChange(index, time)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Payment Method */}
            <Card>
              <CardHeader>
                <CardTitle>Payment Method</CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
                  <div className="flex items-center space-x-3 p-4 border rounded-lg mb-3 cursor-pointer hover:bg-gray-50">
                    <RadioGroupItem value="apple_pay" id="apple_pay" />
                    <Label htmlFor="apple_pay" className="flex items-center gap-2 cursor-pointer flex-1">
                      <Smartphone className="w-5 h-5" />
                      <span>Apple Pay</span>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <RadioGroupItem value="card" id="card" />
                    <Label htmlFor="card" className="flex items-center gap-2 cursor-pointer flex-1">
                      <CreditCard className="w-5 h-5" />
                      <span>Credit Card</span>
                    </Label>
                  </div>
                </RadioGroup>

                {paymentMethod === "apple_pay" && (
                  <div className="mt-6">
                    <Button
                      onClick={handleApplePay}
                      disabled={isProcessing || (deliveryMethod === "pickup" && !allPickupTimesSelected)}
                      className="w-full bg-black hover:bg-gray-800 text-white py-6 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <div className="w-5 h-5 bg-white rounded flex items-center justify-center mr-2 p-0.5">
                            <img 
                              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                              alt="TableShare"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          Pay with Apple Pay
                        </>
                      )}
                    </Button>
                    {deliveryMethod === "pickup" && !allPickupTimesSelected && (
                      <p className="text-xs text-red-600 mt-2 text-center">
                        Select all pickup times to continue
                      </p>
                    )}
                  </div>
                )}

                {paymentMethod === "card" && (
                  <form onSubmit={handleCardPayment} className="mt-6 space-y-4">
                    <div>
                      <Label htmlFor="cardNumber">Card Number</Label>
                      <Input
                        id="cardNumber"
                        name="cardNumber"
                        value={formData.cardNumber}
                        onChange={handleInputChange}
                        placeholder="1234 5678 9012 3456"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="cardExpiry">Expiry Date</Label>
                        <Input
                          id="cardExpiry"
                          name="cardExpiry"
                          value={formData.cardExpiry}
                          onChange={handleInputChange}
                          placeholder="MM/YY"
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="cardCvc">CVC</Label>
                        <Input
                          id="cardCvc"
                          name="cardCvc"
                          value={formData.cardCvc}
                          onChange={handleInputChange}
                          placeholder="123"
                          required
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={isProcessing || (deliveryMethod === "pickup" && !allPickupTimesSelected)}
                      className="w-full bg-green-600 hover:bg-green-700 py-6 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Processing Payment...
                        </>
                      ) : (
                        <>
                          <Lock className="w-5 h-5 mr-2" />
                          Pay ${total.toFixed(2)}
                        </>
                      )}
                    </Button>
                    {deliveryMethod === "pickup" && !allPickupTimesSelected && (
                      <p className="text-xs text-red-600 text-center">
                        Select all pickup times to continue
                      </p>
                    )}
                  </form>
                )}

                <p className="text-xs text-gray-500 mt-4 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  Your payment information is secure and encrypted
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Order Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {refreshedCartItems.map((item, index) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="text-gray-500">{item.vendor_name}</p>
                        <p className="text-gray-500">Qty: {item.quantity}</p>
                        {deliveryMethod === "pickup" && pickupTimes[index] && (
                          <p className="text-xs text-gray-500">Pickup: {pickupTimes[index]}</p>
                        )}
                      </div>
                      <p className="font-medium text-gray-900">
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-medium">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Tax (8%)</span>
                    <span className="font-medium">${tax.toFixed(2)}</span>
                  </div>
                </div>

                <Separator />

                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-green-700">${total.toFixed(2)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
