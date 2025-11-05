
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Package, Calendar, DollarSign, ShoppingBag, Loader2, Clock } from "lucide-react";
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

  const { data: allOrders } = useQuery({
    queryKey: ['my-orders', user?.email],
    queryFn: async () => {
      const orders = await base44.entities.Order.list('-created_date');
      return orders.filter(o => o.customer_email === user.email);
    },
    enabled: !!user,
    initialData: [],
  });

  const openOrders = allOrders.filter(o => o.status !== 'completed');
  const completedOrders = allOrders.filter(o => o.status === 'completed');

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
        </CardContent>
      </Card>
    </motion.div>
  );

  return (
    <div className="min-h-screen py-8 px-4">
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
