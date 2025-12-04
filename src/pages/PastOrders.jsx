import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Package, Calendar, DollarSign, ShoppingBag, Loader2, Clock, Edit, XCircle, AlertTriangle, Star, Flag } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";

const statusColors = {
  pending: "bg-yellow-100 text-yellow-700",
  confirmed: "bg-blue-100 text-blue-700",
  ready: "bg-green-100 text-green-700",
  completed: "bg-gray-100 text-gray-700",
  cancelled: "bg-red-100 text-red-700"
};

export default function PastOrders() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("open");
  const [editingOrder, setEditingOrder] = useState(null);
  const [editingPickupTimes, setEditingPickupTimes] = useState({});
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [products, setProducts] = useState([]);
  const [ratingOrder, setRatingOrder] = useState(null);
  const [selectedRating, setSelectedRating] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [showReportSection, setShowReportSection] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [otherReportReason, setOtherReportReason] = useState("");

  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const allProducts = await base44.entities.Product.list();
      setProducts(allProducts);
    } catch (error) {
      console.error("Error loading products:", error);
    }
  };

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

  const { data: allOrders } = useQuery({
    queryKey: ['my-orders', user?.email],
    queryFn: async () => {
      const orders = await base44.entities.Order.list('-created_date');
      return orders.filter(o => o.customer_email === user.email);
    },
    enabled: !!user,
    initialData: [],
  });

  const openOrders = allOrders.filter(o => o.status !== 'completed' && o.status !== 'cancelled');
  const completedOrders = allOrders.filter(o => o.status === 'completed' || o.status === 'cancelled');

  const updateOrderMutation = useMutation({
    mutationFn: ({ orderId, data }) => base44.entities.Order.update(orderId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      setEditingOrder(null);
      setEditingPickupTimes({});
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: (orderId) => base44.entities.Order.update(orderId, { status: 'cancelled' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      setCancellingOrder(null);
    },
  });

  const getAvailablePickupTimes = (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product?.availability_schedule) return [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return product.availability_schedule.filter(slot => {
      if (!slot.date) return false;
      const slotDate = new Date(slot.date + 'T00:00:00');
      return !isNaN(slotDate.getTime()) && slotDate >= today;
    });
  };

  const handleEditOrder = (order) => {
    const times = {};
    order.items.forEach((item, idx) => {
      times[idx] = item.selected_pickup_time || "";
    });
    setEditingPickupTimes(times);
    setEditingOrder(order);
  };

  const handleSavePickupTimes = () => {
    const updatedItems = editingOrder.items.map((item, idx) => ({
      ...item,
      selected_pickup_time: editingPickupTimes[idx] || item.selected_pickup_time
    }));
    updateOrderMutation.mutate({
      orderId: editingOrder.id,
      data: { items: updatedItems }
    });
  };

  const handleCancelOrder = () => {
    cancelOrderMutation.mutate(cancellingOrder.id);
  };

  const handleOpenRating = (order) => {
    setRatingOrder(order);
    setSelectedRating(order.rating || 0);
    setRatingComment(order.rating_comment || "");
    setShowReportSection(false);
    setReportReason("");
    setOtherReportReason("");
  };

  const handleSubmitRating = async () => {
    // Get vendor info to send email
    const vendorNames = [...new Set(ratingOrder.items.map(item => item.vendor_name))];
    
    try {
      const allVendors = await base44.entities.Vendor.list();
      
      for (const vendorName of vendorNames) {
        const vendor = allVendors.find(v => v.name === vendorName);
        if (vendor?.owner_email) {
          await base44.integrations.Core.SendEmail({
            to: vendor.owner_email,
            subject: `New ${selectedRating}-Star Review on TableShare! ⭐`,
            body: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #f59e0b;">⭐ You received a new review!</h2>
                
                <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                  <p style="margin: 5px 0; font-size: 18px;">
                    ${'⭐'.repeat(selectedRating)}${'☆'.repeat(5 - selectedRating)}
                  </p>
                  ${ratingComment ? `<p style="margin: 10px 0; font-style: italic; color: #374151;">"${ratingComment}"</p>` : ''}
                  <p style="margin: 5px 0; color: #6b7280; font-size: 14px;">
                    - ${ratingOrder.customer_name || 'Customer'}
                  </p>
                </div>
                
                <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
                  <p style="margin: 5px 0;"><strong>Order:</strong> #${ratingOrder.id.slice(0, 8)}</p>
                </div>
                
                <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
                  This is an automated email from TableShare.
                </p>
              </div>
            `
          });
        }
      }
    } catch (error) {
      console.error("Error sending review notification:", error);
    }

    updateOrderMutation.mutate({
      orderId: ratingOrder.id,
      data: { rating: selectedRating, rating_comment: ratingComment }
    });
    setRatingOrder(null);
    setSelectedRating(0);
    setRatingComment("");
    setShowReportSection(false);
    setReportReason("");
    setOtherReportReason("");
  };

  const REPORT_REASONS = [
    "Labeling not accurate",
    "Product not available",
    "Food Safety Concerns",
    "Seller Behavior",
    "Seller Fraud",
    "Other"
  ];

  const handleSubmitReport = async () => {
    const vendorNames = [...new Set(ratingOrder.items.map(item => item.vendor_name))];
    const finalReason = reportReason === "Other" ? otherReportReason : reportReason;
    
    try {
      // Send report email to admin
      await base44.integrations.Core.SendEmail({
        to: "admin@tableshare.com", // Replace with actual admin email
        subject: `🚩 Vendor Report: ${vendorNames.join(", ")}`,
        body: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #dc2626;">🚩 Vendor Report Submitted</h2>
            
            <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>Reason:</strong> ${finalReason}</p>
              <p style="margin: 5px 0;"><strong>Vendor(s):</strong> ${vendorNames.join(", ")}</p>
              <p style="margin: 5px 0;"><strong>Order ID:</strong> #${ratingOrder.id.slice(0, 8)}</p>
              <p style="margin: 5px 0;"><strong>Reporter:</strong> ${ratingOrder.customer_name || ratingOrder.customer_email}</p>
            </div>
            
            <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
              This is an automated report from TableShare.
            </p>
          </div>
        `
      });
      
      alert("Report submitted successfully. Our team will review it.");
      setShowReportSection(false);
      setReportReason("");
      setOtherReportReason("");
    } catch (error) {
      console.error("Error submitting report:", error);
      alert("Failed to submit report. Please try again.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-8rem)]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  const renderOrderCard = (order) => (
    <motion.div
      key={order.id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="border-green-100 hover:shadow-lg transition-shadow">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 mb-2">
                <Package className="w-5 h-5 text-green-600" />
                Order #{order.id.slice(0, 8)}
              </CardTitle>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(order.created_date), 'MMM d, yyyy')}
                </span>
                <span className="flex items-center gap-1">
                  <DollarSign className="w-4 h-4" />
                  ${order.total.toFixed(2)}
                </span>
              </div>
            </div>
            <Badge className={statusColors[order.status]}>
              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {/* Order Items */}
          <div className="space-y-3 mb-4">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.product_name}
                    className="w-16 h-16 rounded-lg object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center">
                    <Package className="w-8 h-8 text-gray-400" />
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{item.product_name}</p>
                  <p className="text-sm text-gray-600">{item.vendor_name}</p>
                  <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                  {item.selected_pickup_time && (
                    <p className="text-xs text-blue-600 font-medium mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Pickup: {item.selected_pickup_time}
                    </p>
                  )}
                </div>
                <p className="font-semibold text-green-700">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <div className="border-t pt-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium">${order.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Tax</span>
              <span className="font-medium">${order.tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t pt-2">
              <span>Total</span>
              <span className="text-green-700">${order.total.toFixed(2)}</span>
            </div>
          </div>

          {/* Pickup Status Info */}
          {order.delivery_method === "pickup" && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              {order.status === 'completed' ? (
                <>
                  <p className="text-sm font-medium text-blue-900 mb-1">
                    📍 Pickup Status: Picked Up
                  </p>
                  <p className="text-sm text-blue-700">Order has been completed</p>
                </>
              ) : order.status === 'cancelled' ? (
                <>
                  <p className="text-sm font-medium text-red-900 mb-1">
                    ❌ Order Cancelled
                  </p>
                  <p className="text-sm text-red-700">This order has been cancelled</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-blue-900 mb-1">📍 Scheduled Pickup Times:</p>
                  <div className="space-y-1 mt-2">
                    {order.items.map((item, idx) => (
                      item.selected_pickup_time && (
                        <p key={idx} className="text-sm text-blue-700">
                          • {item.vendor_name}: {item.selected_pickup_time}
                        </p>
                      )
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Rating Section - Only for completed orders */}
          {order.status === 'completed' && (
            <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-200">
              {order.rating ? (
                <div>
                  <p className="text-sm font-medium text-amber-900 mb-2">Your Rating</p>
                  <div className="flex items-center gap-1 mb-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-5 h-5 ${star <= order.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                      />
                    ))}
                  </div>
                  {order.rating_comment && (
                    <p className="text-sm text-gray-700 italic">"{order.rating_comment}"</p>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenRating(order)}
                    className="mt-2 text-amber-700 hover:text-amber-800"
                  >
                    <Edit className="w-3 h-3 mr-1" />
                    Edit Rating
                  </Button>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-amber-900 mb-2">Rate Your Order</p>
                  <Button
                    size="sm"
                    onClick={() => handleOpenRating(order)}
                    className="bg-amber-500 hover:bg-amber-600 text-white"
                  >
                    <Star className="w-4 h-4 mr-2" />
                    Leave a Review
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Manage Order Buttons - Only for open orders */}
          {order.status !== 'completed' && order.status !== 'cancelled' && (
            <div className="mt-4 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleEditOrder(order)}
                className="flex-1"
              >
                <Edit className="w-4 h-4 mr-2" />
                Change Pickup Time
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancellingOrder(order)}
                className="flex-1 text-red-600 border-red-200 hover:bg-red-50"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Cancel Order
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );

  return (
    <div className="min-h-screen py-8 px-4">
      {/* Edit Pickup Time Dialog */}
      <Dialog open={!!editingOrder} onOpenChange={() => setEditingOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Change Pickup Times</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            {editingOrder?.items.map((item, idx) => {
              const availableTimes = getAvailablePickupTimes(item.product_id);
              return (
                <div key={idx} className="border rounded-lg p-3">
                  <p className="font-medium text-gray-900 mb-1">{item.product_name}</p>
                  <p className="text-sm text-gray-600 mb-2">{item.vendor_name}</p>
                  {availableTimes.length > 0 ? (
                    <Select
                      value={editingPickupTimes[idx] || ""}
                      onValueChange={(value) => setEditingPickupTimes({ ...editingPickupTimes, [idx]: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select pickup time" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableTimes.map((slot, slotIdx) => (
                          <SelectItem key={slotIdx} value={`${slot.date} (${slot.day}) ${slot.time_range}`}>
                            {slot.date} ({slot.day}) - {slot.time_range}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm text-amber-600">No available pickup times for this product</p>
                  )}
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingOrder(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSavePickupTimes}
              disabled={updateOrderMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {updateOrderMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rating Dialog */}
      <Dialog open={!!ratingOrder} onOpenChange={() => setRatingOrder(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500" />
              Rate Your Order
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-gray-600 mb-4">
              Order #{ratingOrder?.id.slice(0, 8)}
            </p>
            
            {/* Star Rating */}
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-900 mb-2">How was your experience?</p>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setSelectedRating(star)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-8 h-8 ${star <= selectedRating ? 'fill-amber-400 text-amber-400' : 'text-gray-300 hover:text-amber-200'}`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Comment */}
            <div>
              <p className="text-sm font-medium text-gray-900 mb-2">Add a comment (optional)</p>
              <Textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="Tell us about your experience..."
                className="resize-none"
                rows={3}
              />
            </div>

            {/* Report Vendor Section */}
            <div className="border-t pt-4 mt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowReportSection(!showReportSection)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 p-0"
              >
                <Flag className="w-4 h-4 mr-2" />
                Report Vendor
              </Button>

              {showReportSection && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg space-y-3">
                  <p className="text-sm font-medium text-red-900">Select a reason for reporting:</p>
                  <Select
                    value={reportReason}
                    onValueChange={(value) => {
                      setReportReason(value);
                      if (value !== "Other") setOtherReportReason("");
                    }}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder="Select reason..." />
                    </SelectTrigger>
                    <SelectContent>
                      {REPORT_REASONS.map((reason) => (
                        <SelectItem key={reason} value={reason}>
                          {reason}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {reportReason === "Other" && (
                    <Textarea
                      value={otherReportReason}
                      onChange={(e) => setOtherReportReason(e.target.value)}
                      placeholder="Please describe the issue..."
                      className="resize-none bg-white"
                      rows={2}
                    />
                  )}

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSubmitReport}
                    disabled={!reportReason || (reportReason === "Other" && !otherReportReason.trim())}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    Submit Report
                  </Button>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRatingOrder(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmitRating}
              disabled={selectedRating === 0 || updateOrderMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600"
            >
              {updateOrderMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Submit Rating
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Dialog */}
      <Dialog open={!!cancellingOrder} onOpenChange={() => setCancellingOrder(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              Cancel Order
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-700 mb-4">
              Are you sure you want to cancel this order?
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-sm font-medium text-amber-900 mb-2">⚠️ Refund Policy</p>
              <p className="text-sm text-amber-800">
                By cancelling this order, you will only be refunded <strong>25%</strong> of the original payment amount.
              </p>
              {cancellingOrder && (
                <p className="text-sm text-amber-900 mt-2 font-semibold">
                  Original: ${cancellingOrder.total.toFixed(2)} → Refund: ${(cancellingOrder.total * 0.25).toFixed(2)}
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancellingOrder(null)}>
              Keep Order
            </Button>
            <Button
              onClick={handleCancelOrder}
              disabled={cancelOrderMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {cancelOrderMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Cancel Order & Accept 25% Refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Link to={createPageUrl("Profile")}>
            <Button variant="ghost" className="mb-6">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Profile
            </Button>
          </Link>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Orders</h1>
            <p className="text-gray-600">Track your orders and pickup status</p>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-6 border-b">
            <button
              onClick={() => setActiveTab("open")}
              className={`px-4 py-2 font-medium transition-colors border-b-2 ${
                activeTab === "open"
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              Open Orders ({openOrders.length})
            </button>
            <button
              onClick={() => setActiveTab("past")}
              className={`px-4 py-2 font-medium transition-colors border-b-2 ${
                activeTab === "past"
                  ? "border-green-600 text-green-700"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              Past Orders ({completedOrders.length})
            </button>
          </div>

          {/* Orders List */}
          {activeTab === "open" ? (
            openOrders.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center py-12">
                  <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No Open Orders</h3>
                  <p className="text-gray-600 mb-6">
                    You don't have any orders waiting for pickup
                  </p>
                  <Link to={createPageUrl("Products")}>
                    <Button className="bg-green-600 hover:bg-green-700">
                      Browse Products
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {openOrders.map(renderOrderCard)}
              </div>
            )
          ) : (
            completedOrders.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center py-12">
                  <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No Past Orders</h3>
                  <p className="text-gray-600 mb-6">
                    Your completed orders will appear here
                  </p>
                  <Link to={createPageUrl("Products")}>
                    <Button className="bg-green-600 hover:bg-green-700">
                      Browse Products
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {completedOrders.map(renderOrderCard)}
              </div>
            )
          )}
        </motion.div>
      </div>
    </div>
  );
}