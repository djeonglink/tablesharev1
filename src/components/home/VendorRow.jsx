import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Store, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import VendorProductItem from "./VendorProductItem";

export default function VendorRow({ vendor, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      className="mb-8"
    >
      {/* Vendor Header */}
      <div className="flex items-center justify-between mb-4">
        <Link 
          to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(vendor.name)}`}
          className="flex items-center gap-3 group"
        >
          {vendor.logo ? (
            <img 
              src={vendor.logo} 
              alt={vendor.name}
              className="w-12 h-12 rounded-xl object-cover border-2 border-green-200 group-hover:border-green-400 transition-colors"
            />
          ) : (
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:bg-green-200 transition-colors">
              <Store className="w-6 h-6 text-green-600" />
            </div>
          )}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 group-hover:text-green-700 transition-colors">
              {vendor.name}
            </h3>
            <p className="text-sm text-gray-600">
              {vendor.count} {vendor.count === 1 ? 'product' : 'products'}
              {vendor.location && ` • ${vendor.location}`}
            </p>
          </div>
        </Link>
        
        <Link 
          to={`${createPageUrl("Vendor")}?name=${encodeURIComponent(vendor.name)}`}
          className="text-sm text-green-600 hover:text-green-700 font-medium flex items-center gap-1"
        >
          View All
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Scrollable Products */}
      <div className="overflow-x-auto scrollbar-hide -mx-4 px-4">
        <div className="flex gap-4 pb-2">
          {vendor.products.map((product) => (
            <VendorProductItem key={product.id} product={product} />
          ))}
        </div>
      </div>

      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </motion.div>
  );
}