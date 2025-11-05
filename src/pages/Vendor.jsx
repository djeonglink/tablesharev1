import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Store, Package, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      console.log('🔍 Vendor Page - Loading products for:', vendorName);
      const allProducts = await base44.entities.Product.list();
      console.log('📦 Vendor Page - Total products:', allProducts.length);
      
      const vendorProducts = allProducts.filter(p => p.vendor_name === vendorName);
      console.log('✅ Vendor Page - Found', vendorProducts.length, 'products for', vendorName);
      console.log('📋 Products:', vendorProducts.map(p => p.name));
      
      return vendorProducts;
    },
    enabled: !!vendorName,
    initialData: [],
  });

  const vendorInfo = allVendors.find(v => v.name === vendorName);
  console.log('🏪 Vendor Info:', vendorInfo);
  console.log('🖼️ Vendor Logo URL:', vendorInfo?.logo_url);
  console.log('📦 Products array:', products);
  console.log('📊 Products count:', products?.length);

  const vendorLogo = vendorInfo?.logo_url || (products.length > 0 ? products[0].vendor_logo_url : null);
  console.log('🎯 Final vendorLogo:', vendorLogo);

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
                
                {vendorInfo?.phone && (
                  <span className="flex items-center gap-1">
                    📞 {vendorInfo.phone}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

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