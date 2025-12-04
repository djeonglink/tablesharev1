
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Search, User, Store, MapPin } from "lucide-react";
import { createPageUrl } from "@/utils";
import LocationPermissionModal from "./components/LocationPermissionModal";
import CartDrawer from "./components/cart/CartDrawer";
import { CartProvider } from "./components/cart/CartContext";
import { base44 } from "@/api/base44Client";

// Helper function to check if product has valid pickup availability
function hasValidPickupAvailability(product) {
  const schedule = product.availability_schedule || [];
  
  if (schedule.length === 0) {
    return false;
  }
  
  // Check if any date is today or in the future
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize today's date to start of day
  
  const hasValidDates = schedule.some(slot => {
    if (!slot.date) return false;
    // Append 'T00:00:00' to ensure consistent parsing as start of day in local timezone
    // for comparison with `today` which is also local start of day.
    const slotDate = new Date(slot.date + 'T00:00:00'); 
    return !isNaN(slotDate.getTime()) && slotDate >= today;
  });
  
  return hasValidDates;
}

function LayoutContent({ children, currentPageName }) {
  const location = useLocation();

  const navItems = [
    { name: "Home", path: createPageUrl("Home"), icon: Home },
    { name: "Products", path: createPageUrl("Products"), icon: Search },
    { name: "Profile", path: createPageUrl("Profile"), icon: User },
  ];

  const [showVendorLink, setShowVendorLink] = React.useState(false);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [openOrderCount, setOpenOrderCount] = React.useState(0);
  const [availabilityIssueCount, setAvailabilityIssueCount] = React.useState(0);

  React.useEffect(() => {
    checkUserStatus();
  }, []);

  const checkUserStatus = async () => {
    try {
      const user = await base44.auth.me();
      const vendors = await base44.entities.Vendor.list();
      
      const userVendor = vendors.find(v => v.owner_email === user.email);
      setShowVendorLink(!!userVendor);
      setIsAdmin(user.role === 'admin');

      // Get total open orders count for vendor
      if (userVendor) {
        const orders = await base44.entities.Order.list();
        const vendorOpenOrders = orders.filter(order => 
          order.status !== 'completed' && 
          order.status !== 'cancelled' &&
          order.items.some(item => item.vendor_name === userVendor.name)
        );
        
        setOpenOrderCount(vendorOpenOrders.length);
        
        // Check for products with availability issues
        const products = await base44.entities.Product.list();
        const vendorProducts = products.filter(p => p.vendor_name === userVendor.name);
        const productsWithIssues = vendorProducts.filter(p => {
          const inventoryQty = p.inventory_quantity || 0;
          const isInStock = inventoryQty > 0;
          return isInStock && !hasValidPickupAvailability(p);
        });
        
        setAvailabilityIssueCount(productsWithIssues.length);
      } else {
        setOpenOrderCount(0);
        setAvailabilityIssueCount(0);
      }
    } catch (error) {
      console.log("Not logged in or error checking status:", error);
      setShowVendorLink(false);
      setIsAdmin(false);
      setOpenOrderCount(0);
      setAvailabilityIssueCount(0);
    }
  };

  // Poll for new orders every 30 seconds when vendor link is visible
  React.useEffect(() => {
    if (showVendorLink) {
      const interval = setInterval(checkUserStatus, 30000);
      return () => clearInterval(interval);
    }
  }, [showVendorLink]);

  const hasVendorIssues = openOrderCount > 0 || availabilityIssueCount > 0;

  return (
    <CartProvider>
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-green-50 pb-20 md:pb-0 relative overflow-hidden">
        <style>{`
          :root {
            --primary: #16a34a;
            --primary-hover: #15803d;
          }
          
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
            left: 15%;
            animation-duration: 18s, 3.5s;
            animation-delay: 2s, 0s;
            filter: hue-rotate(30deg);
          }
          
          .falling-leaf:nth-child(3) {
            left: 25%;
            animation-duration: 20s, 4s;
            animation-delay: 4s, 0s;
            filter: hue-rotate(10deg);
          }
          
          .falling-leaf:nth-child(4) {
            left: 35%;
            animation-duration: 16s, 3.2s;
            animation-delay: 6s, 0s;
            filter: hue-rotate(-20deg);
          }
          
          .falling-leaf:nth-child(5) {
            left: 45%;
            animation-duration: 19s, 3.8s;
            animation-delay: 1s, 0s;
            filter: hue-rotate(15deg);
          }
          
          .falling-leaf:nth-child(6) {
            left: 55%;
            animation-duration: 17s, 3.3s;
            animation-delay: 3s, 0s;
            filter: hue-rotate(-10deg);
          }
          
          .falling-leaf:nth-child(7) {
            left: 65%;
            animation-duration: 21s, 4.2s;
            animation-delay: 5s, 0s;
            filter: hue-rotate(25deg);
          }
          
          .falling-leaf:nth-child(8) {
            left: 75%;
            animation-duration: 18s, 3.6s;
            animation-delay: 7s, 0s;
            filter: hue-rotate(-15deg);
          }
          
          .falling-leaf:nth-child(9) {
            left: 85%;
            animation-duration: 16s, 3.4s;
            animation-delay: 2s, 0s;
            filter: hue-rotate(20deg);
          }
          
          .falling-leaf:nth-child(10) {
            left: 95%;
            animation-duration: 19s, 3.9s;
            animation-delay: 4s, 0s;
            filter: hue-rotate(-5deg);
          }
        `}</style>

        {/* Falling Leaves */}
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23d97706'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23dc2626'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ea580c'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%239a3412'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23b91c1c'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ca8a04'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23f59e0b'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23c2410c'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23991b1b'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>
        <div className="falling-leaf" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23d97706'%3E%3Cpath d='M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'/%3E%3C/svg%3E')" }}></div>

        <LocationPermissionModal />

        <header className="hidden md:block bg-white/80 backdrop-blur-md border-b border-green-100 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <Link to={createPageUrl("Home")} className="flex items-center gap-3 group">
                <div className="w-10 h-10 bg-gradient-to-br from-green-600 to-green-700 rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform p-2">
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                    alt="TableShare"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-xl font-semibold bg-gradient-to-r from-green-700 to-green-600 bg-clip-text text-transparent">
                  TableShare
                </span>
              </Link>

              <div className="flex items-center gap-4">
                <nav className="flex gap-2">
                  {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.name}
                        to={item.path}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                          isActive
                            ? "bg-green-100 text-green-700 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <item.icon className="w-4 h-4" />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                  {showVendorLink && (
                    <Link
                      to={createPageUrl("VendorDashboard")}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 relative ${
                        location.pathname === createPageUrl("VendorDashboard")
                          ? "bg-green-100 text-green-700 font-medium"
                          : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      <Store className="w-4 h-4" />
                      <span>My Store</span>
                      {hasVendorIssues && (
                        <div className="absolute -top-1 -right-1 flex gap-1">
                          {openOrderCount > 0 && (
                            <span className="bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-md">
                              {openOrderCount}
                            </span>
                          )}
                          {availabilityIssueCount > 0 && (
                            <span className="bg-amber-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-md">
                              !
                            </span>
                          )}
                        </div>
                      )}
                    </Link>
                  )}
                  {isAdmin && (
                    <>
                      <Link
                        to={createPageUrl("AdminVendorGeocode")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                          location.pathname === createPageUrl("AdminVendorGeocode")
                            ? "bg-green-100 text-green-700 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <MapPin className="w-4 h-4" />
                        <span>Geocode</span>
                      </Link>
                      <Link
                        to={createPageUrl("AdminDataDiagnostic")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
                          location.pathname === createPageUrl("AdminDataDiagnostic")
                            ? "bg-green-100 text-green-700 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Search className="w-4 h-4" />
                        <span>Data</span>
                      </Link>
                    </>
                  )}
                </nav>
                <CartDrawer />
              </div>
            </div>
          </div>
        </header>

        <header className="md:hidden bg-white/80 backdrop-blur-md border-b border-green-100 sticky top-0 z-50 hidden">
          <div className="px-4 py-3">
            <Link to={createPageUrl("Home")} className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-green-600 to-green-700 rounded-xl flex items-center justify-center shadow-lg p-1.5">
                <img 
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                  alt="TableShare"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-lg font-semibold bg-gradient-to-r from-green-700 to-green-600 bg-clip-text text-transparent">
                TableShare
              </span>
            </Link>
          </div>
        </header>

        <main className="md:py-0 relative z-10">{children}</main>

        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-green-100 z-50">
          <div className="flex justify-around items-center h-14 px-2">
            {/* Home button with TableShare logo */}
            <Link
              to={createPageUrl("Home")}
              className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all duration-200 ${
                location.pathname === createPageUrl("Home") ? "text-green-700" : "text-gray-500"
              }`}
            >
              <div className={`w-6 h-6 bg-gradient-to-br from-green-600 to-green-700 rounded-lg flex items-center justify-center shadow-lg p-1 ${
                location.pathname === createPageUrl("Home") ? "scale-110" : ""
              }`}>
                <img 
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                  alt="TableShare"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[10px] font-medium">Home</span>
            </Link>
            
            {/* Products button */}
            <Link
              to={createPageUrl("Products")}
              className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all duration-200 ${
                location.pathname === createPageUrl("Products") ? "text-green-700" : "text-gray-500"
              }`}
            >
              <Search className={`w-4 h-4 ${location.pathname === createPageUrl("Products") ? "scale-110" : ""}`} />
              <span className="text-[10px] font-medium">Products</span>
            </Link>
            
            {/* My Store button with notification badges for mobile */}
            {showVendorLink && (
              <Link
                to={createPageUrl("VendorDashboard")}
                className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all duration-200 relative ${
                  location.pathname === createPageUrl("VendorDashboard") ? "text-green-700" : "text-gray-500"
                }`}
              >
                <Store className={`w-4 h-4 ${location.pathname === createPageUrl("VendorDashboard") ? "scale-110" : ""}`} />
                <span className="text-[10px] font-medium">Store</span>
                {hasVendorIssues && (
                  <div className="absolute -top-1 -right-1 flex gap-0.5">
                    {openOrderCount > 0 && (
                      <span className="bg-red-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-md">
                        {openOrderCount}
                      </span>
                    )}
                    {availabilityIssueCount > 0 && (
                      <span className="bg-amber-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-md">
                        !
                      </span>
                    )}
                  </div>
                )}
              </Link>
            )}

            {/* Profile button */}
            <Link
              to={createPageUrl("Profile")}
              className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all duration-200 ${
                location.pathname === createPageUrl("Profile") ? "text-green-700" : "text-gray-500"
              }`}
            >
              <User className={`w-4 h-4 ${location.pathname === createPageUrl("Profile") ? "scale-110" : ""}`} />
              <span className="text-[10px] font-medium">Profile</span>
            </Link>
            
            {/* Cart drawer */}
            <div className="relative">
              <CartDrawer />
            </div>
          </div>
        </nav>

        <footer className="hidden md:block bg-white/50 border-t border-green-100 mt-16 relative z-10">
          <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-green-600 to-green-700 rounded-xl flex items-center justify-center shadow-lg p-1.5">
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                    alt="TableShare"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-lg font-semibold bg-gradient-to-r from-green-700 to-green-600 bg-clip-text text-transparent">
                  TableShare
                </span>
              </div>
              <p className="text-sm text-gray-600">
                Supporting local farmers and sustainable agriculture
              </p>
            </div>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}

export default function Layout({ children, currentPageName }) {
  return <LayoutContent children={children} currentPageName={currentPageName} />;
}
