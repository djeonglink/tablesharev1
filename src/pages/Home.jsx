
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Store, Loader2, Navigation } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import VendorCard from "../components/home/VendorCard";

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [searchCoordinates, setSearchCoordinates] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [userRadius, setUserRadius] = useState(50);
  const [loadingUserLocation, setLoadingUserLocation] = useState(true);

  useEffect(() => {
    loadUserLocation();
  }, []);

  const loadUserLocation = async () => {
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
      console.log("User not logged in or no location set");
    } finally {
      setLoadingUserLocation(false);
    }
  };

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
    initialData: [],
  });

  const { data: allVendors } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: () => base44.entities.Vendor.list(),
    initialData: [],
  });

  const handleSearch = async () => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return;

    setIsSearching(true);
    setActiveSearch(query);

    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Get the latitude and longitude coordinates for this location: "${searchQuery}". This could be a city name, county, or zip code. Return ONLY a JSON object with latitude and longitude as numbers.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            latitude: { type: "number" },
            longitude: { type: "number" }
          }
        }
      });

      if (response.latitude && response.longitude) {
        setSearchCoordinates({
          lat: response.latitude,
          lon: response.longitude
        });
      } else {
        setSearchCoordinates(null);
      }
    } catch (error) {
      console.error("Error geocoding location:", error);
      setSearchCoordinates(null);
    } finally {
      setIsSearching(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const vendors = React.useMemo(() => {
    const vendorMap = {};

    const validVendorNames = new Set(allVendors.map(v => v.name));

    products.forEach(product => {
      if (!product.vendor_name || !validVendorNames.has(product.vendor_name)) {
        return;
      }

      const vendorInfo = allVendors.find(v => v.name === product.vendor_name);

      let referenceCoords = null;

      if (activeSearch && searchCoordinates) {
        referenceCoords = searchCoordinates;
      } else if (userLocation) {
        referenceCoords = userLocation;
      }

      if (referenceCoords && vendorInfo?.latitude && vendorInfo?.longitude) {
        const distance = calculateDistance(
          referenceCoords.lat,
          referenceCoords.lon,
          vendorInfo.latitude,
          vendorInfo.longitude
        );

        if (distance > userRadius) {
          return;
        }
      } else if (activeSearch) {
        const vendorCity = (vendorInfo?.city || "").toLowerCase();
        const vendorCounty = (vendorInfo?.county || "").toLowerCase();
        const vendorZipcode = (vendorInfo?.zipcode || "").toLowerCase();
        const searchLower = activeSearch.toLowerCase();

        const matchesSearch =
          vendorCity.includes(searchLower) || searchLower.includes(vendorCity) ||
          vendorCounty.includes(searchLower) || searchLower.includes(vendorCounty) ||
          vendorZipcode.includes(searchLower) || searchLower.includes(vendorZipcode);

        if (!matchesSearch) {
          return;
        }
      }

      if (vendorMap[product.vendor_name]) {
        vendorMap[product.vendor_name].count++;
        vendorMap[product.vendor_name].products.push(product);
      } else {
        vendorMap[product.vendor_name] = {
          name: product.vendor_name,
          count: 1,
          products: [product],
          logo: product.vendor_logo_url || vendorInfo?.logo_url || null,
          location: vendorInfo?.city || product.vendor_city || product.location
        };
      }
    });

    return Object.values(vendorMap);
  }, [products, allVendors, activeSearch, searchCoordinates, userLocation, userRadius]);

  const clearSearch = () => {
    setSearchQuery("");
    setActiveSearch("");
    setSearchCoordinates(null);
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section - Desktop Only */}
      <section className="hidden md:block relative overflow-hidden py-20 px-4">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=1600&h=900&fit=crop"
            alt="Local Harvest"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-white/85 backdrop-blur-sm" />
        </div>

        <div className="relative max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight">
              Discover Fresh,{" "}
              <span className="bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent">
                Local Products
              </span>
            </h1>
            <p className="text-base text-gray-600 mb-8 leading-relaxed max-w-2xl mx-auto">
              Connect with your local community! Find fresh, homemade food close to home.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto bg-white rounded-2xl shadow-xl p-3 border border-green-100">
              <div className="flex-1 flex items-center gap-3 px-4 bg-gray-50 rounded-xl">
                <MapPin className="w-5 h-5 text-green-600 flex-shrink-0" />
                <Input
                  placeholder="Enter your city, county, or zip code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={handleKeyPress}
                  disabled={isSearching}
                  className="border-0 focus-visible:ring-0 text-base bg-transparent text-gray-900 placeholder:text-gray-500"
                />
              </div>
              <Button
                size="sm"
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
                className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 px-6 py-2 rounded-xl text-sm font-medium shadow-md"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    Search
                  </>
                )}
              </Button>
            </div>

            {activeSearch && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 flex items-center justify-center gap-2"
              >
                <p className="text-sm text-gray-600">
                  Showing vendors within {userRadius} miles of <span className="font-semibold text-green-700">{searchQuery}</span>
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSearch}
                  className="text-xs h-7"
                >
                  Clear
                </Button>
              </motion.div>
            )}

            {!activeSearch && !loadingUserLocation && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 md:mt-4"
              >
                {userLocation ? (
                  <p className="text-sm text-gray-600 flex items-center justify-center gap-2">
                    <Navigation className="w-4 h-4 text-green-600" />
                    Showing vendors within {userRadius} miles of your location
                  </p>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 inline-block">
                    <p className="text-sm text-amber-800">
                      Enable location in your profile to see nearby vendors
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        </div>

        <div className="absolute top-20 right-10 w-72 h-72 bg-green-200 rounded-full opacity-20 blur-3xl" />
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-amber-200 rounded-full opacity-20 blur-3xl" />
      </section>

      {/* Vendors Grid Section */}
      <section className="max-w-7xl mx-auto px-4 py-4 md:py-16">
        <div className="text-center mb-4 md:mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <div className="flex items-center justify-center gap-2 md:gap-3 mb-2 md:mb-4">
              <Store className="w-5 h-5 md:w-8 md:h-8 text-green-600" />
              <h2 className="text-xl md:text-3xl font-bold text-gray-900">
                Local Vendors
              </h2>
            </div>
            <p className="hidden md:block text-lg text-gray-600 max-w-2xl mx-auto">
              {activeSearch
                ? `Vendors within ${userRadius} miles of ${searchQuery}`
                : userLocation
                  ? `Vendors within ${userRadius} miles of you`
                  : "Discover local vendors in your area"}
            </p>
          </motion.div>
        </div>

        {isLoading || loadingUserLocation ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-[500px] bg-gray-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : vendors.length === 0 ? (
          <div className="text-center py-12">
            <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            {activeSearch ? (
              <>
                <p className="text-gray-600 text-lg mb-2">No vendors found within {userRadius} miles of "{searchQuery}"</p>
                <p className="text-gray-500 text-sm mb-4">Try searching for a different location or increase your search radius in your profile</p>
                <Button onClick={clearSearch} variant="outline">
                  Clear Search
                </Button>
              </>
            ) : userLocation ? (
              <>
                <p className="text-gray-600 text-lg mb-2">No vendors found within {userRadius} miles of your location</p>
                <p className="text-gray-500 text-sm">Try increasing your search radius in your profile or search for a specific area</p>
              </>
            ) : (
              <>
                <p className="text-gray-600 text-lg mb-2">Enable location to see nearby vendors</p>
                <p className="text-gray-500 text-sm">Or search for a specific location above</p>
              </>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {vendors.map((vendor, index) => (
              <VendorCard key={vendor.name} vendor={vendor} index={index} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
