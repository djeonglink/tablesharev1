
import React, { useState, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, SlidersHorizontal, Star, Package, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import ProductCard from "../components/products/ProductCard";
import ProductCardMultiVendor from "../components/products/ProductCardMultiVendor";

// Haversine formula for distance calculation
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 3959;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

const DIETARY_OPTIONS = ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Nut-free", "Keto", "Paleo", "Organic"];

export default function Products() {
  const [searchQuery, setSearchQuery] = useState("");
  const [dept, setDept] = useState("All");
  const [type, setType] = useState(null);
  const [dietary, setDietary] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [userRadius, setUserRadius] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [dynamicDepartments, setDynamicDepartments] = useState(["All"]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [productCategoryMap, setProductCategoryMap] = useState({});

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list('-created_date'),
    initialData: [],
  });

  const { data: allVendors } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: () => base44.entities.Vendor.list(),
    initialData: [],
  });

  useEffect(() => {
    loadUserPreferences();
  }, []);

  const loadUserPreferences = async () => {
    try {
      const user = await base44.auth.me();
      if (user?.latitude && user?.longitude) {
        setUserLocation({
          lat: user.latitude,
          lon: user.longitude
        });
      }
      if (user?.search_radius_miles) {
        setUserRadius(user.search_radius_miles);
      }
    } catch (error) {
      console.log("User not logged in");
    }
  };

  // Get visible vendors based on location
  const visibleVendorNames = useMemo(() => {
    const vendorNames = new Set();
    const validVendorNames = new Set(allVendors.map(v => v.name));
    
    products.forEach(product => {
      if (!product.vendor_name || !validVendorNames.has(product.vendor_name)) {
        return;
      }
      
      const vendorInfo = allVendors.find(v => v.name === product.vendor_name);
      
      if (userLocation && vendorInfo?.latitude && vendorInfo?.longitude) {
        const distance = calculateDistance(
          userLocation.lat,
          userLocation.lon,
          vendorInfo.latitude,
          vendorInfo.longitude
        );
        
        if (distance <= (userRadius || 50)) {
          vendorNames.add(product.vendor_name);
        }
      } else if (!userLocation) {
        vendorNames.add(product.vendor_name);
      }
    });
    
    return vendorNames;
  }, [products, allVendors, userLocation, userRadius]);

  // Get visible products (filtered by location only)
  const visibleProducts = useMemo(() => {
    return products.filter(product => visibleVendorNames.has(product.vendor_name));
  }, [products, visibleVendorNames]);

  // Generate AI categories based on visible products
  useEffect(() => {
    if (visibleProducts.length > 0) {
      generateCategoriesForVisibleProducts();
    } else {
      setLoadingDepartments(false);
      setDynamicDepartments(["All"]);
      setProductCategoryMap({});
    }
  }, [visibleProducts]);

  const generateCategoriesForVisibleProducts = async () => {
    try {
      setLoadingDepartments(true);
      
      console.log(`Generating categories for ${visibleProducts.length} visible products`);
      
      const productList = visibleProducts.map(p => ({ 
        id: p.id, 
        name: p.name 
      }));

      // Generate categories and assign products in one AI call
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Analyze these ${visibleProducts.length} products and do TWO things:

1. Generate up to 10 broad department categories that best organize these products
2. Assign EACH product to exactly ONE category

Products:
${JSON.stringify(productList)}

Category examples: "Fruits", "Vegetables", "Baked Goods", "Beverages", "Dairy", "Eggs", "Condiments", "Ferments", "Nuts & Seeds", "Snacks", "Meat & Poultry", "Seafood"

CRITICAL RULES:
- Create a MAXIMUM of 10 categories
- Make categories broad and logical
- EVERY product must be assigned to one category
- Be smart with categorization:
  * "durian" → "Fruits"
  * "pistachios" → "Nuts & Seeds"
  * "sourdough bread" → "Baked Goods"
  * "kimchi" → "Ferments"
  * "honey" → "Condiments"
  * "kombucha" → "Beverages"

Return a JSON object with:
- "categories": array of category names (max 10)
- "assignments": object mapping product IDs to category names`,
        response_json_schema: {
          type: "object",
          properties: {
            categories: {
              type: "array",
              items: { type: "string" }
            },
            assignments: {
              type: "object",
              additionalProperties: { type: "string" }
            }
          }
        }
      });

      if (response.categories && response.assignments) {
        // Limit to 10 categories
        const limitedCategories = response.categories.slice(0, 10);
        
        console.log(`Generated ${limitedCategories.length} categories:`, limitedCategories);
        console.log(`Assigned ${Object.keys(response.assignments).length} products`);
        
        // Filter assignments to only include categories we're using
        const filteredAssignments = {};
        Object.entries(response.assignments).forEach(([productId, category]) => {
          if (limitedCategories.includes(category)) {
            filteredAssignments[productId] = category;
          }
        });
        
        setDynamicDepartments(["All", ...limitedCategories]);
        setProductCategoryMap(filteredAssignments);
        
        // Log any products that weren't assigned
        const unassignedProducts = visibleProducts.filter(p => !filteredAssignments[p.id]);
        if (unassignedProducts.length > 0) {
          console.warn(`${unassignedProducts.length} products were not assigned:`, unassignedProducts.map(p => p.name));
        }
      } else {
        throw new Error("Invalid response format from AI");
      }
    } catch (error) {
      console.error("Error generating categories:", error);
      
      // Fallback: create simple categories from product names
      const categoryMap = {};
      const categories = new Set();
      
      visibleProducts.forEach(p => {
        const name = p.name.toLowerCase();
        let category = "Other";
        
        if (name.includes('fruit') || name.includes('durian') || name.includes('apple') || name.includes('berry')) {
          category = "Fruits";
        } else if (name.includes('nut') || name.includes('pistachio') || name.includes('almond') || name.includes('pecan')) {
          category = "Nuts & Seeds";
        } else if (name.includes('bread') || name.includes('cookie') || name.includes('sourdough') || name.includes('baked')) {
          category = "Baked Goods";
        } else if (name.includes('vegetable') || name.includes('tomato') || name.includes('lettuce')) {
          category = "Vegetables";
        } else if (name.includes('kombucha') || name.includes('juice') || name.includes('beverage')) {
          category = "Beverages";
        } else if (name.includes('cheese') || name.includes('yogurt') || name.includes('dairy')) {
          category = "Dairy";
        } else if (name.includes('egg')) {
          category = "Eggs";
        } else if (name.includes('honey') || name.includes('jam') || name.includes('sauce')) {
          category = "Condiments";
        } else if (name.includes('kimchi') || name.includes('sauerkraut') || name.includes('ferment')) {
          category = "Ferments";
        }
        
        categoryMap[p.id] = category;
        categories.add(category);
      });
      
      const sortedCategories = Array.from(categories).sort();
      setDynamicDepartments(["All", ...sortedCategories.slice(0, 10)]);
      setProductCategoryMap(categoryMap);
    } finally {
      setLoadingDepartments(false);
    }
  };

  // Filter products based on all active filters (now using productCategoryMap)
  const filteredProducts = useMemo(() => {
    return visibleProducts.filter(product => {
      // Department filter
      if (dept !== "All") {
        const productCategory = productCategoryMap[product.id];
        if (productCategory !== dept) {
          return false;
        }
      }

      // Type filter
      if (type && product.type !== type) {
        return false;
      }

      // Dietary filter
      if (dietary.length > 0) {
        const productBadges = product.badges || [];
        if (!dietary.every(d => productBadges.includes(d))) {
          return false;
        }
      }

      // Search query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const searchFields = [
          product.name,
          product.type,
          product.vendor_name,
          productCategoryMap[product.id]
        ].filter(Boolean).join(" ").toLowerCase();
        
        if (!searchFields.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [visibleProducts, productCategoryMap, dept, type, dietary, searchQuery]);

  // Group products by name
  const groupedProducts = useMemo(() => {
    const grouped = {};
    filteredProducts.forEach(product => {
      const normalizedName = product.name.toLowerCase().trim();
      if (!grouped[normalizedName]) {
        grouped[normalizedName] = {
          displayName: product.name,
          variants: []
        };
      }
      grouped[normalizedName].variants.push(product);
    });
    return Object.values(grouped);
  }, [filteredProducts]);

  // Get available types from filtered products
  const availableTypes = useMemo(() => {
    const types = new Set();
    filteredProducts.forEach(p => {
      if (p.type) types.add(p.type);
    });
    return Array.from(types).sort();
  }, [filteredProducts]);

  // Handle department change
  const handleDeptChange = (newDept) => {
    setDept(newDept);
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchQuery("");
    setDept("All");
    setType(null);
    setDietary([]);
  };

  const hasActiveFilters = 
    searchQuery || 
    dept !== "All" || 
    type || 
    dietary.length > 0;

  // Filter controls component
  const FilterControls = () => (
    <div className="space-y-6">
      {/* Type Filter */}
      {availableTypes.length > 0 && (
        <div>
          <Label className="text-sm font-medium uppercase tracking-wide text-gray-700 mb-3 block">
            Type
          </Label>
          <select
            value={type || ""}
            onChange={(e) => setType(e.target.value || null)}
            className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-600"
          >
            <option value="">All Types</option>
            {availableTypes.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      )}

      {/* Dietary Filter */}
      <div>
        <Label className="text-sm font-medium uppercase tracking-wide text-gray-700 mb-3 block">
          Dietary
        </Label>
        <div className="flex flex-wrap gap-2">
          {DIETARY_OPTIONS.map(option => {
            const isSelected = dietary.includes(option);
            return (
              <button
                key={option}
                onClick={() => {
                  if (isSelected) {
                    setDietary(dietary.filter(d => d !== option));
                  } else {
                    setDietary([...dietary, option]);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isSelected
                    ? "bg-black text-white"
                    : "bg-neutral-50 text-neutral-700 border border-neutral-200 hover:bg-neutral-100"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  // Department Sidebar Component
  const DepartmentSidebar = () => (
    <div className="space-y-1">
      <h3 className="text-sm font-medium uppercase tracking-wide text-gray-700 mb-3 px-3">
        Departments
      </h3>
      {loadingDepartments ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-green-600" />
        </div>
      ) : (
        dynamicDepartments.map(department => {
          // Count products in this department
          const productCount = department === "All" 
            ? visibleProducts.length
            : visibleProducts.filter(p => productCategoryMap[p.id] === department).length;
          
          // Only show departments with products
          if (department !== "All" && productCount === 0) return null;
          
          return (
            <button
              key={department}
              onClick={() => handleDeptChange(department)}
              className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between ${
                dept === department
                  ? "bg-green-600 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
              aria-pressed={dept === department}
            >
              <span>{department}</span>
              <span className={`text-xs ${dept === department ? 'text-green-100' : 'text-gray-500'}`}>
                {productCount}
              </span>
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-green-50 relative overflow-hidden">
      {/* Falling Leaves CSS */}
      <style>{`
        @keyframes fall {
          0% {
            transform: translateY(-10vh) rotate(0deg);
            opacity: 0.8;
          }
          100% {
            transform: translateY(110vh) rotate(360deg);
            opacity: 0;
          }
        }
        
        @keyframes sway {
          0%, 100% {
            transform: translateX(0);
          }
          50% {
            transform: translateX(20px);
          }
        }
        
        .falling-leaf {
          position: fixed;
          width: 30px;
          height: 30px;
          background-size: contain;
          background-repeat: no-repeat;
          pointer-events: none;
          z-index: 1;
          animation: fall linear infinite, sway ease-in-out infinite;
        }
        
        .falling-leaf:nth-child(1) {
          left: 5%;
          animation-duration: 15s, 3s;
          animation-delay: 0s, 0s;
          filter: hue-rotate(0deg);
        }
        
        .falling-leaf:nth-child(2) {
          left: 25%;
          animation-duration: 18s, 3.5s;
          animation-delay: 2s, 0s;
          filter: hue-rotate(30deg);
        }
        
        .falling-leaf:nth-child(3) {
          left: 45%;
          animation-duration: 20s, 4s;
          animation-delay: 4s, 0s;
          filter: hue-rotate(10deg);
        }
        
        .falling-leaf:nth-child(4) {
          left: 65%;
          animation-duration: 16s, 3.2s;
          animation-delay: 6s, 0s;
          filter: hue-rotate(-20deg);
        }
        
        .falling-leaf:nth-child(5) {
          left: 85%;
          animation-duration: 19s, 3.8s;
          animation-delay: 1s, 0s;
          filter: hue-rotate(15deg);
        }
      `}</style>

      {/* Falling Leaves */}
      <div className="md:hidden">
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23d97706'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23dc2626'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ea580c'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%239a3412'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23b91c1c'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
      </div>

      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-[1800px] mx-auto px-4 py-4">
          <div className="flex flex-col gap-4">
            {/* Search Bar Only - No header */}
            <div className="md:max-w-xl relative">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-12 pr-10 py-3 rounded-xl border-gray-300 focus:border-green-600 focus:ring-green-600"
                  aria-label="Search products"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Categories - Horizontal Scroll */}
        <div className="lg:hidden border-t border-gray-200 px-4 py-3 overflow-x-auto scrollbar-hide bg-white/80 backdrop-blur-md">
          {loadingDepartments ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-green-600" />
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 pb-1">
              {dynamicDepartments.map(department => {
                const productCount = department === "All" 
                  ? visibleProducts.length
                  : visibleProducts.filter(p => productCategoryMap[p.id] === department).length;
                
                if (department !== "All" && productCount === 0) return null;
                
                return (
                  <button
                    key={department}
                    onClick={() => handleDeptChange(department)}
                    className={`flex-shrink-0 px-2.5 py-1.5 rounded-full text-[10px] font-medium transition-all whitespace-nowrap ${
                      dept === department
                        ? "bg-green-600 text-white shadow-md"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {department}
                    <span className={`ml-1 ${dept === department ? 'opacity-80' : 'opacity-60'}`}>
                      ({productCount})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Layout with Sidebar */}
      <div className="max-w-[1800px] mx-auto flex relative z-10">
        {/* Desktop Department Sidebar */}
        <aside className="hidden lg:block w-64 border-r border-gray-200 p-6 sticky top-[124px] lg:top-[80px] h-[calc(100vh-124px)] lg:h-[calc(100vh-80px)] overflow-y-auto bg-white/80 backdrop-blur-md">
          <DepartmentSidebar />
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0">
          {/* Filter Bar */}
          {/* Adjusted top position for mobile and desktop to account for sticky header height */}
          <div className="sticky top-[124px] lg:top-[80px] z-30 bg-white/80 backdrop-blur-md border-b border-gray-100 py-4">
            <div className="px-4 space-y-4">
              {/* Desktop Filters & Mobile Filter Button */}
              <div className="flex items-center gap-4">
                {/* Mobile Filters Button */}
                <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="lg:hidden h-7 px-2 text-[10px]">
                      <SlidersHorizontal className="w-3 h-3 mr-1" />
                      More Filters
                      {(dietary.length + (type ? 1 : 0)) > 0 && (
                        <span className="ml-1.5 px-1.5 py-0.5 bg-green-600 text-white text-[9px] rounded-full">
                          {dietary.length + (type ? 1 : 0)}
                        </span>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[300px] overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>Additional Filters</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6 space-y-6">
                      <FilterControls />
                    </div>
                  </SheetContent>
                </Sheet>

                {/* Desktop Filters */}
                <div className="hidden lg:flex items-center gap-4 flex-wrap flex-1">
                  <FilterControls />
                </div>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="px-4 py-8">
            {isLoading || loadingDepartments ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-96 bg-gray-100 rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : groupedProducts.length === 0 ? (
              <div className="text-center py-20">
                <Package className="w-20 h-20 text-gray-300 mx-auto mb-4" />
                <h3 className="text-2xl font-semibold text-gray-900 mb-2">No products match your filters</h3>
                <p className="text-gray-600 mb-6">Try adjusting your filters or search query</p>
                {hasActiveFilters && (
                  <Button onClick={clearAllFilters} variant="outline">
                    Clear all filters
                  </Button>
                )}
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                <motion.div
                  layout
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                >
                  {groupedProducts.map((group) => (
                    <motion.div
                      key={group.displayName}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ProductCardMultiVendor 
                        productName={group.displayName}
                        variants={group.variants}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
