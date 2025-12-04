import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Store, Package, Plus, Edit, Trash2, Loader2, AlertCircle, Camera, Save, X, ShoppingBag, CheckCircle, ChevronDown, ChevronRight, DollarSign, TrendingUp, Star, MessageSquare, Printer } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import ProductFormModal from "../components/vendor/ProductFormModal";
import ProductLabelModal from "../components/vendor/ProductLabelModal";

// Helper function to check if product has valid pickup availability
function hasValidPickupAvailability(product) {
  const schedule = product.availability_schedule || [];
  
  if (schedule.length === 0) {
    return false;
  }
  
  // Check if any date is today or in the future
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const hasValidDates = schedule.some(slot => {
    if (!slot.date) return false;
    const slotDate = new Date(slot.date + 'T00:00:00'); // Ensure date is parsed in local timezone context or as UTC
    return !isNaN(slotDate.getTime()) && slotDate >= today;
  });
  
  return hasValidDates;
}

export default function VendorDashboard() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [editingStore, setEditingStore] = useState(false);
  const [editedVendor, setEditedVendor] = useState(null);
  const [activeOrderTab, setActiveOrderTab] = useState("open");
  const [ordersExpanded, setOrdersExpanded] = useState(false);
  const [productsExpanded, setProductsExpanded] = useState(true);
  const [reviewsExpanded, setReviewsExpanded] = useState(false);
  const [labelProduct, setLabelProduct] = useState(null);
  
  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
    } catch (error) {
      console.error("Error loading user:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const { data: vendors } = useQuery({
    queryKey: ['my-vendor', user?.email],
    queryFn: async () => {
      const allVendors = await base44.entities.Vendor.list();
      return allVendors.filter(v => v.owner_email === user.email);
    },
    enabled: !!user,
    initialData: [],
  });

  const myVendor = vendors.length > 0 ? vendors[0] : null;

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['vendor-products', myVendor?.name],
    queryFn: async () => {
      const allProducts = await base44.entities.Product.list();
      const vendorProducts = allProducts.filter(p => p.vendor_name === myVendor.name);
      console.log('✅ Found', vendorProducts.length, 'products for', myVendor.name);
      return vendorProducts;
    },
    enabled: !!myVendor,
    initialData: [],
  });

  const { data: allOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ['vendor-orders', myVendor?.name],
    queryFn: async () => {
      const orders = await base44.entities.Order.list('-created_date');
      // Filter orders that have items from this vendor
      return orders.filter(order => 
        order.items.some(item => item.vendor_name === myVendor.name)
      );
    },
    enabled: !!myVendor,
    initialData: [],
  });

  // Split orders into open and fulfilled (cancelled orders go to fulfilled)
  const openOrders = allOrders ? allOrders.filter(order => order.status !== 'completed' && order.status !== 'cancelled') : [];
  const fulfilledOrders = allOrders ? allOrders.filter(order => order.status === 'completed' || order.status === 'cancelled') : [];

  // Get reviews (orders with ratings)
  const vendorReviews = allOrders ? allOrders.filter(order => 
    order.rating && order.status === 'completed'
  ) : [];

  const averageRating = vendorReviews.length > 0 
    ? vendorReviews.reduce((sum, order) => sum + order.rating, 0) / vendorReviews.length 
    : 0;

  // Mark orders as viewed when expanded
  useEffect(() => {
    if (ordersExpanded && myVendor) {
      localStorage.setItem(`vendor_orders_last_viewed_${myVendor.name}`, Date.now().toString());
    }
  }, [ordersExpanded, myVendor]);

  const updateVendorMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Vendor.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-vendor'] });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: (productId) => base44.entities.Product.delete(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-products'] });
    },
  });

  const markOrderCompleteMutation = useMutation({
    mutationFn: (orderId) => base44.entities.Order.update(orderId, { status: 'completed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-orders'] });
    },
  });

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5MB");
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert("Please upload an image file");
      return;
    }

    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      await updateVendorMutation.mutateAsync({
        id: myVendor.id,
        data: { logo_url: file_url }
      });

      for (const product of products) {
        await base44.entities.Product.update(product.id, {
          vendor_logo_url: file_url
        });
      }

      queryClient.invalidateQueries({ queryKey: ['my-vendor'] });
      queryClient.invalidateQueries({ queryKey: ['vendor-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });

      alert("Vendor logo updated successfully!");
    } catch (error) {
      console.error("Error uploading logo:", error);
      alert("Failed to upload logo. Please try again.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
      deleteProductMutation.mutate(product.id);
    }
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setShowProductModal(true);
  };

  const handleAddProduct = () => {
    setEditingProduct(null);
    setShowProductModal(true);
  };

  const handleEditStore = () => {
    setEditedVendor(myVendor);
    setEditingStore(true);
  };

  const handleSaveStore = async () => {
    const addressChanged = 
      editedVendor.address !== myVendor.address ||
      editedVendor.city !== myVendor.city ||
      editedVendor.state !== myVendor.state ||
      editedVendor.zipcode !== myVendor.zipcode;

    let updateData = {
      name: editedVendor.name,
      description: editedVendor.description,
      address: editedVendor.address,
      city: editedVendor.city,
      state: editedVendor.state,
      county: editedVendor.county,
      zipcode: editedVendor.zipcode,
      phone: editedVendor.phone
    };

    if (addressChanged) {
      try {
        const locationQuery = `${editedVendor.address}, ${editedVendor.city}, ${editedVendor.state} ${editedVendor.zipcode}`;
        
        const geoResponse = await base44.integrations.Core.InvokeLLM({
          prompt: `Get the latitude and longitude coordinates for this address: "${locationQuery}". Return ONLY a JSON object with latitude and longitude as numbers.`,
          add_context_from_internet: true,
          response_json_schema: {
            type: "object",
            properties: {
              latitude: { type: "number" },
              longitude: { type: "number" }
            }
          }
        });
        
        if (geoResponse.latitude && geoResponse.longitude) {
          updateData.latitude = geoResponse.latitude;
          updateData.longitude = geoResponse.longitude;
        }
      } catch (error) {
        console.error("Error geocoding address:", error);
        alert("Warning: Could not update location coordinates. Your store information will be saved but location might be inaccurate.");
      }
    }

    await updateVendorMutation.mutateAsync({
      id: myVendor.id,
      data: updateData
    });

    for (const product of products) {
      await base44.entities.Product.update(product.id, {
        vendor_name: editedVendor.name,
        vendor_logo_url: myVendor.logo_url,
        vendor_city: editedVendor.city,
        vendor_county: editedVendor.county,
        vendor_zipcode: editedVendor.zipcode,
        location: editedVendor.city || editedVendor.address
      });
    }

    queryClient.invalidateQueries({ queryKey: ['my-vendor'] });
    queryClient.invalidateQueries({ queryKey: ['vendor-products'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    
    setEditingStore(false);
  };

  const handleCancelEdit = () => {
    setEditingStore(false);
    setEditedVendor(null);
  };

  const handleMarkAsPickedUp = async (order) => {
    if (window.confirm(`Mark this order as picked up and fulfilled?`)) {
      markOrderCompleteMutation.mutate(order.id);
    }
  };

  // Count products with availability issues
  const productsWithIssues = products.filter(p => {
    const inventoryQty = p.inventory_quantity || 0;
    const isInStock = inventoryQty > 0;
    return isInStock && !hasValidPickupAvailability(p);
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(10vh-8rem)]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  if (!myVendor) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md border-green-100">
          <CardContent className="pt-6 text-center">
            <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">No Vendor Account</h2>
            <p className="text-gray-600 mb-6">
              You don't have a vendor account yet. Sign up to start selling your products!
            </p>
            <Link to={createPageUrl("VendorSignup")}>
              <Button className="bg-green-600 hover:bg-green-700">
                <Store className="w-4 h-4 mr-2" />
                Become a Vendor
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  console.log('🎯 Vendor:', myVendor?.name, '| Products:', products?.length, '| Loading:', productsLoading);

  const renderOrderCard = (order, showMarkComplete = false) => {
    // Filter items for this vendor only
    const vendorItems = order.items.filter(item => item.vendor_name === myVendor.name);
    const vendorTotal = vendorItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    return (
      <Card key={order.id} className="border-green-100">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-lg">Order #{order.id.slice(0, 8)}</CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                {new Date(order.created_date).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit'
                })}
              </p>
            </div>
            <Badge className={
              order.status === 'completed' ? 'bg-green-100 text-green-700' : 
              order.status === 'cancelled' ? 'bg-red-100 text-red-700' : 
              'bg-blue-100 text-blue-700'
            }>
              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Customer Info */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-sm font-medium text-gray-900 mb-1">Customer Information</p>
              <p className="text-sm text-gray-600">{order.customer_name}</p>
              <p className="text-sm text-gray-600">{order.customer_email}</p>
              <p className="text-sm text-gray-600">{order.customer_phone}</p>
            </div>

            {/* Items for this vendor */}
            <div>
              <p className="text-sm font-medium text-gray-900 mb-2">Items to Fulfill</p>
              <div className="space-y-2">
                {vendorItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-2 bg-white border rounded-lg">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.product_name}
                        className="w-12 h-12 rounded object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center">
                        <Package className="w-6 h-6 text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-sm">{item.product_name}</p>
                      <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                      {item.selected_pickup_time && (
                        <p className="text-xs text-blue-600 font-medium mt-1">
                          📅 Pickup: {item.selected_pickup_time}
                        </p>
                      )}
                    </div>
                    <p className="font-semibold text-green-700">${(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Vendor Total */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <div className="flex justify-between items-center">
                <span className="font-medium text-gray-900">Your Earnings</span>
                <span className="text-xl font-bold text-green-700">${vendorTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Mark as Complete Button */}
            {showMarkComplete && (
              <Button
                onClick={() => handleMarkAsPickedUp(order)}
                disabled={markOrderCompleteMutation.isPending}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                {markOrderCompleteMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Marking as Picked Up...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Mark as Picked Up
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card className="border-green-100 mb-6">
            <CardContent className="pt-6">
              {editingStore ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold text-gray-900">Edit Store Information</h3>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={handleCancelEdit}
                        disabled={updateVendorMutation.isPending}
                      >
                        <X className="w-4 h-4 mr-2" />
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSaveStore}
                        disabled={updateVendorMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {updateVendorMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 mr-2" />
                            Save Changes
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Store Name *</Label>
                        <Input
                          id="name"
                          value={editedVendor?.name || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, name: e.target.value })}
                          placeholder="Your Store Name"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="description">Description *</Label>
                        <Textarea
                          id="description"
                          value={editedVendor?.description || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, description: e.target.value })}
                          placeholder="Tell customers about your store..."
                          className="min-h-[120px]"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          value={editedVendor?.phone || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, phone: e.target.value })}
                          placeholder="(555) 123-4567"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="address">Street Address *</Label>
                        <Input
                          id="address"
                          value={editedVendor?.address || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, address: e.target.value })}
                          placeholder="123 Main St"
                        />
                        <p className="text-xs text-gray-500">
                          Street address will not be publicly visible
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="city">City *</Label>
                        <Input
                          id="city"
                          value={editedVendor?.city || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, city: e.target.value })}
                          placeholder="Athens"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="state">State *</Label>
                        <Input
                          id="state"
                          value={editedVendor?.state || ""}
                          onChange={(e) => setEditedVendor({ ...editedVendor, state: e.target.value })}
                          placeholder="GA"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="county">County</Label>
                          <Input
                            id="county"
                            value={editedVendor?.county || ""}
                            onChange={(e) => setEditedVendor({ ...editedVendor, county: e.target.value })}
                            placeholder="Clarke County"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="zipcode">Zip Code *</Label>
                          <Input
                            id="zipcode"
                            value={editedVendor?.zipcode || ""}
                            onChange={(e) => setEditedVendor({ ...editedVendor, zipcode: e.target.value })}
                            placeholder="30601"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                  <div className="relative group">
                    {myVendor.logo_url ? (
                      <img
                        src={myVendor.logo_url}
                        alt={myVendor.name}
                        className="w-24 h-24 rounded-2xl object-cover border-2 border-green-200"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-gradient-to-br from-green-100 to-green-200 rounded-2xl flex items-center justify-center">
                        <Store className="w-12 h-12 text-green-600" />
                      </div>
                    )}
                    
                    <label className="absolute bottom-0 right-0 w-10 h-10 bg-green-600 hover:bg-green-700 rounded-full flex items-center justify-center cursor-pointer shadow-lg transition-all duration-200 hover:scale-110">
                      {uploadingLogo ? (
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      ) : (
                        <Camera className="w-5 h-5 text-white" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                        disabled={uploadingLogo}
                      />
                    </label>
                    
                    <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity text-xs text-gray-500 bg-white px-2 py-1 rounded shadow-sm">
                      Click camera to change logo
                    </div>
                  </div>
                  
                  <div className="flex-1 mt-8 md:mt-0">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                <h1 className="text-3xl font-bold text-gray-900">{myVendor.name}</h1>
                                                <Badge className={myVendor.approved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>
                                                  {myVendor.approved ? "Approved" : "Pending Approval"}
                                                </Badge>
                                                {vendorReviews.length > 0 && (
                                                  <Badge className="bg-amber-100 text-amber-700 flex items-center gap-1">
                                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                                    {averageRating.toFixed(1)} ({vendorReviews.length})
                                                  </Badge>
                                                )}
                                              </div>
                    <p className="text-gray-600 mb-2">{myVendor.description}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                      <span>📍 {myVendor.city}, {myVendor.state} {myVendor.zipcode}</span>
                      {myVendor.phone && <span>📞 {myVendor.phone}</span>}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={handleEditStore}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Store
                    </Button>
                    <Link to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(myVendor.name)}`}>
                      <Button variant="outline">
                        View Public Store
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {!myVendor.approved && !editingStore && (
                <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-amber-800 font-medium">Application Pending</p>
                    <p className="text-sm text-amber-700">
                      Your vendor application is being reviewed. You can add products now, but they won't be visible to customers until approved.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Orders Section - Collapsible */}
          <Card className="border-green-100 mb-6">
            <CardHeader 
              className="cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => setOrdersExpanded(!ordersExpanded)}
            >
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-green-600" />
                    Orders
                    {openOrders.length > 0 && (
                      <Badge className="bg-blue-100 text-blue-700 ml-2">
                        {openOrders.length} awaiting pickup
                      </Badge>
                    )}
                  </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">
                    Manage customer orders and pickups
                  </p>
                </div>
                <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  {ordersExpanded ? (
                    <ChevronDown className="w-5 h-5 text-gray-600" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  )}
                </button>
              </div>
            </CardHeader>
            
            {ordersExpanded && (
              <CardContent>
                {/* Order Tabs */}
                <div className="flex gap-2 mb-6 border-b">
                  <button
                    onClick={() => setActiveOrderTab("open")}
                    className={`px-4 py-2 font-medium transition-colors border-b-2 ${
                      activeOrderTab === "open"
                        ? "border-green-600 text-green-700"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Open Orders ({openOrders.length})
                  </button>
                  <button
                    onClick={() => setActiveOrderTab("fulfilled")}
                    className={`px-4 py-2 font-medium transition-colors border-b-2 ${
                      activeOrderTab === "fulfilled"
                        ? "border-green-600 text-green-700"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Fulfilled Orders ({fulfilledOrders.length})
                  </button>
                  <button
                    onClick={() => setActiveOrderTab("earnings")}
                    className={`px-4 py-2 font-medium transition-colors border-b-2 ${
                      activeOrderTab === "earnings"
                        ? "border-green-600 text-green-700"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <DollarSign className="w-4 h-4" />
                      Earnings
                    </span>
                  </button>
                </div>

                {/* Orders List */}
                {ordersLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-green-600" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeOrderTab === "open" ? (
                      openOrders.length === 0 ? (
                        <div className="text-center py-12">
                          <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Open Orders</h3>
                          <p className="text-gray-600">You don't have any orders awaiting pickup</p>
                        </div>
                      ) : (
                        openOrders.map(order => renderOrderCard(order, true))
                      )
                    ) : activeOrderTab === "fulfilled" ? (
                      fulfilledOrders.length === 0 ? (
                        <div className="text-center py-12">
                          <CheckCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Fulfilled Orders</h3>
                          <p className="text-gray-600">You haven't fulfilled any orders yet</p>
                        </div>
                      ) : (
                        fulfilledOrders.map(order => renderOrderCard(order, false))
                      )
                    ) : (
                      // Earnings Tab
                      (() => {
                        const completedOrders = allOrders.filter(o => o.status === 'completed');
                        const lifetimeEarnings = completedOrders.reduce((total, order) => {
                          const vendorItems = order.items.filter(item => item.vendor_name === myVendor.name);
                          return total + vendorItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                        }, 0);
                        
                        const ordersByMonth = completedOrders.reduce((acc, order) => {
                          const date = new Date(order.created_date);
                          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                          const monthLabel = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                          
                          if (!acc[monthKey]) {
                            acc[monthKey] = { label: monthLabel, orders: [], total: 0 };
                          }
                          
                          const vendorItems = order.items.filter(item => item.vendor_name === myVendor.name);
                          const orderTotal = vendorItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                          
                          acc[monthKey].orders.push({ ...order, vendorTotal: orderTotal });
                          acc[monthKey].total += orderTotal;
                          
                          return acc;
                        }, {});
                        
                        const sortedMonths = Object.keys(ordersByMonth).sort().reverse();
                        
                        return (
                          <div className="space-y-6">
                            {/* Lifetime Earnings Summary */}
                            <div className="bg-gradient-to-r from-green-600 to-green-700 rounded-xl p-6 text-white">
                              <div className="flex items-center gap-3 mb-2">
                                <TrendingUp className="w-8 h-8" />
                                <span className="text-lg font-medium opacity-90">Lifetime Earnings</span>
                              </div>
                              <p className="text-4xl font-bold">${lifetimeEarnings.toFixed(2)}</p>
                              <p className="text-sm opacity-80 mt-1">
                                From {completedOrders.length} completed order{completedOrders.length !== 1 ? 's' : ''}
                              </p>
                            </div>
                            
                            {/* Monthly Breakdown */}
                            {sortedMonths.length === 0 ? (
                              <div className="text-center py-12">
                                <DollarSign className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Earnings Yet</h3>
                                <p className="text-gray-600">Complete orders to start earning</p>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <h3 className="font-semibold text-gray-900">Monthly Breakdown</h3>
                                {sortedMonths.map(monthKey => {
                                  const monthData = ordersByMonth[monthKey];
                                  return (
                                    <div key={monthKey} className="border rounded-lg overflow-hidden">
                                      <div className="bg-gray-50 px-4 py-3 flex items-center justify-between">
                                        <span className="font-medium text-gray-900">{monthData.label}</span>
                                        <span className="font-bold text-green-700">${monthData.total.toFixed(2)}</span>
                                      </div>
                                      <div className="divide-y">
                                        {monthData.orders.map(order => (
                                          <div key={order.id} className="px-4 py-3 flex items-center justify-between text-sm">
                                            <div>
                                              <p className="font-medium text-gray-900">Order #{order.id.slice(0, 8)}</p>
                                              <p className="text-gray-500">
                                                {new Date(order.created_date).toLocaleDateString('en-US', {
                                                  month: 'short',
                                                  day: 'numeric'
                                                })}
                                              </p>
                                            </div>
                                            <span className="font-semibold text-green-700">${order.vendorTotal.toFixed(2)}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                )}
                                </CardContent>
                              )}
                            </Card>

                            {/* Reviews Section */}
                            {vendorReviews.length > 0 && (
                              <Card className="border-amber-200 mb-6">
                                <CardHeader 
                                  className="cursor-pointer hover:bg-amber-50/50 transition-colors"
                                  onClick={() => setReviewsExpanded(!reviewsExpanded)}
                                >
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <CardTitle className="flex items-center gap-2">
                                        <MessageSquare className="w-5 h-5 text-amber-500" />
                                        Customer Reviews ({vendorReviews.length})
                                        <div className="flex items-center gap-1 ml-2">
                                          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                                          <span className="text-amber-700 font-semibold">{averageRating.toFixed(1)}</span>
                                        </div>
                                      </CardTitle>
                                      <p className="text-sm text-gray-600 mt-1">
                                        See what customers are saying about your products
                                      </p>
                                    </div>
                                    <button className="p-2 hover:bg-amber-100 rounded-lg transition-colors">
                                      {reviewsExpanded ? (
                                        <ChevronDown className="w-5 h-5 text-gray-600" />
                                      ) : (
                                        <ChevronRight className="w-5 h-5 text-gray-600" />
                                      )}
                                    </button>
                                  </div>
                                </CardHeader>
                                {reviewsExpanded && (
                                  <CardContent>
                                    <div className="space-y-4">
                                      {vendorReviews.map((review) => (
                                        <div key={review.id} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
                                          <div className="flex items-center gap-2 mb-2">
                                            <div className="flex items-center gap-0.5">
                                              {[1, 2, 3, 4, 5].map((star) => (
                                                <Star
                                                  key={star}
                                                  className={`w-4 h-4 ${star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                                                />
                                              ))}
                                            </div>
                                            <span className="text-sm text-gray-500">
                                              {new Date(review.created_date).toLocaleDateString('en-US', {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric'
                                              })}
                                            </span>
                                          </div>
                                          {review.rating_comment && (
                                            <p className="text-gray-700 text-sm italic">"{review.rating_comment}"</p>
                                          )}
                                          <p className="text-xs text-gray-500 mt-1">
                                            By {review.customer_name || 'Customer'}
                                          </p>
                                        </div>
                                      ))}
                                    </div>
                                  </CardContent>
                                )}
                              </Card>
                            )}

                            <Card className="border-green-100">
                              <CardHeader 
                                className="cursor-pointer hover:bg-gray-50 transition-colors"
                                onClick={() => setProductsExpanded(!productsExpanded)}
                            >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <CardTitle className="flex items-center gap-2 flex-wrap">
                                      <Package className="w-5 h-5 text-green-600 flex-shrink-0" />
                                      <span>My Products ({products.length})</span>
                                      {productsWithIssues.length > 0 && (
                                        <Badge className="bg-amber-100 text-amber-700 border-amber-300">
                                          <AlertCircle className="w-3 h-3 mr-1" />
                                          {productsWithIssues.length} need attention
                                        </Badge>
                                      )}
                                    </CardTitle>
                                    <p className="text-sm text-gray-600 mt-1 hidden sm:block">
                                      Manage your product listings and inventory
                                    </p>
                                    {productsWithIssues.length > 0 && (
                                      <p className="text-xs text-amber-700 mt-1 hidden sm:block">
                                        ⚠️ Some products are in stock but have no valid pickup times set
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <Button 
                                      onClick={(e) => { e.stopPropagation(); handleAddProduct(); }} 
                                      className="bg-green-600 hover:bg-green-700"
                                      size="sm"
                                    >
                                      <Plus className="w-4 h-4 sm:mr-2" />
                                      <span className="hidden sm:inline">Add Product</span>
                                    </Button>
                                    <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                                      {productsExpanded ? (
                                        <ChevronDown className="w-5 h-5 text-gray-600" />
                                      ) : (
                                        <ChevronRight className="w-5 h-5 text-gray-600" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </CardHeader>
            {productsExpanded && <CardContent>
              {productsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-green-600" />
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Products Yet</h3>
                  <p className="text-gray-600 mb-4">Start adding products to your store</p>
                  <Button onClick={handleAddProduct} className="bg-green-600 hover:bg-green-700">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Your First Product
                  </Button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map((product) => {
                    const inventoryQty = product.inventory_quantity || 0;
                    const isLowStock = inventoryQty > 0 && inventoryQty <= 5;
                    const isOutOfStock = inventoryQty === 0;
                    const isInStock = inventoryQty > 0;
                    const hasAvailabilityIssue = isInStock && !hasValidPickupAvailability(product);
                    
                    return (
                      <Card key={product.id} className="overflow-hidden border-gray-200 hover:shadow-md transition-shadow">
                        <div className="relative h-48 bg-gray-100">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-12 h-12 text-gray-400" />
                            </div>
                          )}
                          <div className="absolute top-3 right-3 flex flex-col gap-2">
                            {hasAvailabilityIssue && (
                              <Badge className="bg-amber-500 text-white border-amber-600 shadow-lg">
                                <AlertCircle className="w-4 h-4" />
                              </Badge>
                            )}
                            {isOutOfStock ? (
                              <Badge className="bg-red-100 text-red-700">
                                Out of Stock
                              </Badge>
                            ) : isLowStock ? (
                              <Badge className="bg-amber-100 text-amber-700">
                                Low Stock: {inventoryQty}
                              </Badge>
                            ) : (
                              <Badge className="bg-green-100 text-green-700">
                                In Stock: {inventoryQty}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <CardContent className="p-4">
                          <h4 className="font-semibold text-gray-900 mb-1">{product.name}</h4>
                          <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                            {product.description}
                          </p>
                          
                          {hasAvailabilityIssue && (
                            <div className="mb-3 bg-amber-50 border border-amber-200 rounded-lg p-2">
                              <p className="text-xs text-amber-800 font-medium flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" />
                                No pickup times available
                              </p>
                              <p className="text-xs text-amber-700 mt-0.5">
                                Set availability to allow orders
                              </p>
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-lg font-bold text-green-700">
                              ${product.price.toFixed(2)}
                            </span>
                            {product.unit && (
                              <span className="text-sm text-gray-500">/ {product.unit}</span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => handleEditProduct(product)}
                            >
                              <Edit className="w-4 h-4 mr-1" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => setLabelProduct(product)}
                              title="Print Label"
                            >
                              <Printer className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleDeleteProduct(product)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>}
          </Card>
        </motion.div>
      </div>

      {showProductModal && (
        <ProductFormModal
          vendor={myVendor}
          product={editingProduct}
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
          }}
        />
      )}

      {labelProduct && (
        <ProductLabelModal
          product={labelProduct}
          vendor={myVendor}
          onClose={() => setLabelProduct(null)}
        />
      )}
    </div>
  );
}