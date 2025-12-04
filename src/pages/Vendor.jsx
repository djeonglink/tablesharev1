import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Store, Package, ArrowLeft, Star, ChevronDown, ChevronRight, MessageSquare, Mail, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import ProductCard from "../components/products/ProductCard";

export default function Vendor() {
  const urlParams = new URLSearchParams(window.location.search);
  const vendorName = urlParams.get('name');

  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [vendorName]);

  const { data: allVendors, isLoading: vendorsLoading } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: () => base44.entities.Vendor.list(),
    initialData: [],
  });

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['vendor-products', vendorName],
    queryFn: async () => {
      const allProducts = await base44.entities.Product.list();
      const vendorProducts = allProducts.filter(p => p.vendor_name === vendorName);
      
      // Filter to only products with valid future pickup availability
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      return vendorProducts.filter(product => {
        const schedule = product.availability_schedule || [];
        if (schedule.length === 0) return false;
        return schedule.some(slot => {
          if (!slot.date) return false;
          const slotDate = new Date(slot.date + 'T00:00:00');
          return !isNaN(slotDate.getTime()) && slotDate >= today;
        });
      });
    },
    enabled: !!vendorName,
    initialData: [],
  });

  // Fetch orders to get reviews for this vendor
  const { data: vendorReviews } = useQuery({
    queryKey: ['vendor-reviews', vendorName],
    queryFn: async () => {
      const allOrders = await base44.entities.Order.list('-created_date');
      // Filter orders that have items from this vendor and have a rating
      return allOrders.filter(order => 
        order.rating && 
        order.status === 'completed' &&
        order.items.some(item => item.vendor_name === vendorName)
      );
    },
    enabled: !!vendorName,
    initialData: [],
  });

  const [reviewsExpanded, setReviewsExpanded] = React.useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactMessage, setContactMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageSent, setMessageSent] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const user = await base44.auth.me();
        setUserEmail(user.email || "");
      } catch (e) {
        // Not logged in
      }
    };
    loadUser();
  }, []);

  const handleSendMessage = async () => {
    if (!contactMessage.trim() || !vendorInfo?.owner_email) return;
    
    setSendingMessage(true);
    try {
      await base44.integrations.Core.SendEmail({
        to: vendorInfo.owner_email,
        subject: `Customer Inquiry from TableShare`,
        body: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #16a34a;">New Message from a Customer</h2>
            <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>From:</strong> ${userEmail || 'A TableShare customer'}</p>
            </div>
            <div style="background-color: #fff; border: 1px solid #e5e7eb; padding: 15px; border-radius: 5px;">
              <p style="white-space: pre-wrap;">${contactMessage}</p>
            </div>
            <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
              This message was sent via TableShare. ${userEmail ? `You can reply directly to ${userEmail}` : ''}
            </p>
          </div>
        `
      });
      setMessageSent(true);
      setContactMessage("");
    } catch (error) {
      console.error("Error sending message:", error);
      alert("Failed to send message. Please try again.");
    } finally {
      setSendingMessage(false);
    }
  };

  // Calculate average rating
  const averageRating = vendorReviews.length > 0 
    ? vendorReviews.reduce((sum, order) => sum + order.rating, 0) / vendorReviews.length 
    : 0;

  const vendorInfo = allVendors.find(v => v.name === vendorName);
  const vendorLogo = vendorInfo?.logo_url || (products.length > 0 ? products[0].vendor_logo_url : null);

  if (!vendorName) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600">No vendor selected</p>
        </div>
      </div>
    );
  }

  const isLoading = vendorsLoading || productsLoading;

  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden py-16 px-4">
        <div className="absolute inset-0">
          {vendorLogo ? (
            <>
              <img 
                src={vendorLogo} 
                alt={vendorName}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-white/95 backdrop-blur-sm" />
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-green-600 to-green-700" />
          )}
        </div>

        <div className="relative max-w-7xl mx-auto">
          <Link to={createPageUrl("Home")}>
            <Button variant="ghost" className="text-gray-700 hover:bg-gray-100 mb-6">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-start gap-6"
          >
            {vendorLogo ? (
              <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center overflow-hidden shadow-xl border-2 border-green-200 flex-shrink-0">
                <img 
                  src={vendorLogo} 
                  alt={vendorName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-20 h-20 bg-green-100 rounded-2xl flex items-center justify-center shadow-xl flex-shrink-0">
                <Store className="w-10 h-10 text-green-600" />
              </div>
            )}
            
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
                {vendorName}
              </h1>
              
              {vendorInfo?.description && (
                <p className="text-base text-gray-600 mb-3 max-w-3xl leading-relaxed">
                  {vendorInfo.description}
                </p>
              )}
              
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                <p className="font-medium text-green-700">
                  {products.length} {products.length === 1 ? 'product' : 'products'} available
                </p>
                
                {vendorInfo?.city && (
                  <span className="flex items-center gap-1">
                    📍 {vendorInfo.city}{vendorInfo.state && `, ${vendorInfo.state}`}
                    {vendorInfo.zipcode && ` ${vendorInfo.zipcode}`}
                  </span>
                )}
                


                {vendorReviews.length > 0 && (
                  <span className="flex items-center gap-1 bg-amber-100 px-2 py-1 rounded-full">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="font-semibold text-amber-700">{averageRating.toFixed(1)}</span>
                    <span className="text-amber-600">({vendorReviews.length} {vendorReviews.length === 1 ? 'review' : 'reviews'})</span>
                  </span>
                )}

                <Button
                  onClick={() => setShowContactModal(true)}
                  variant="outline"
                  size="sm"
                  className="bg-white hover:bg-gray-50"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Contact Vendor
                </Button>
                </div>
                </div>
                </motion.div>
                </div>
                </section>

                {/* Contact Vendor Modal */}
                <Dialog open={showContactModal} onOpenChange={(open) => {
                setShowContactModal(open);
                if (!open) {
                setMessageSent(false);
                setContactMessage("");
                }
                }}>
                <DialogContent className="max-w-md">
                <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-green-600" />
                Contact {vendorName}
                </DialogTitle>
                </DialogHeader>

                {messageSent ? (
                <div className="py-8 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Mail className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Message Sent!</h3>
                <p className="text-gray-600">The vendor will receive your message and may respond via email.</p>
                <Button
                onClick={() => setShowContactModal(false)}
                className="mt-4 bg-green-600 hover:bg-green-700"
                >
                Close
                </Button>
                </div>
                ) : (
                <>
                <div className="py-4">
                <p className="text-sm text-gray-600 mb-4">
                  Send a message to {vendorName}. They will receive your message via email.
                </p>
                <Textarea
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Write your message here..."
                  className="min-h-[120px] resize-none"
                />
                {userEmail && (
                  <p className="text-xs text-gray-500 mt-2">
                    The vendor will be able to reply to: {userEmail}
                  </p>
                )}
                </div>
                <DialogFooter>
                <Button variant="outline" onClick={() => setShowContactModal(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSendMessage}
                  disabled={!contactMessage.trim() || sendingMessage}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {sendingMessage ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4 mr-2" />
                      Send Message
                    </>
                  )}
                </Button>
                </DialogFooter>
                </>
                )}
                </DialogContent>
                </Dialog>

      {/* Reviews Section */}
      {vendorReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-4">
          <Card className="border-amber-200">
            <CardHeader 
              className="cursor-pointer hover:bg-amber-50/50 transition-colors"
              onClick={() => setReviewsExpanded(!reviewsExpanded)}
            >
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquare className="w-5 h-5 text-amber-500" />
                  Reviews ({vendorReviews.length})
                  <div className="flex items-center gap-1 ml-2">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span className="text-amber-700 font-semibold">{averageRating.toFixed(1)}</span>
                  </div>
                </CardTitle>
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
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Products</h2>
          <p className="text-gray-600">Browse all products from {vendorName}</p>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-96 bg-gray-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20">
            <Package className="w-20 h-20 text-gray-300 mx-auto mb-4" />
            <h3 className="text-2xl font-semibold text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-600">This vendor doesn't have any products yet</p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
              >
                <ProductCard product={product} hideVendor={true} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>
    </div>
  );
}