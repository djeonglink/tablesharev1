import Layout from "./Layout.jsx";

import Home from "./Home";

import Products from "./Products";

import Profile from "./Profile";

import Vendor from "./Vendor";

import Checkout from "./Checkout";

import VendorSignup from "./VendorSignup";

import VendorDashboard from "./VendorDashboard";

import AdminVendorGeocode from "./AdminVendorGeocode";

import AdminDataDiagnostic from "./AdminDataDiagnostic";

import PastOrders from "./PastOrders";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    Home: Home,
    
    Products: Products,
    
    Profile: Profile,
    
    Vendor: Vendor,
    
    Checkout: Checkout,
    
    VendorSignup: VendorSignup,
    
    VendorDashboard: VendorDashboard,
    
    AdminVendorGeocode: AdminVendorGeocode,
    
    AdminDataDiagnostic: AdminDataDiagnostic,
    
    PastOrders: PastOrders,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Home />} />
                
                
                <Route path="/Home" element={<Home />} />
                
                <Route path="/Products" element={<Products />} />
                
                <Route path="/Profile" element={<Profile />} />
                
                <Route path="/Vendor" element={<Vendor />} />
                
                <Route path="/Checkout" element={<Checkout />} />
                
                <Route path="/VendorSignup" element={<VendorSignup />} />
                
                <Route path="/VendorDashboard" element={<VendorDashboard />} />
                
                <Route path="/AdminVendorGeocode" element={<AdminVendorGeocode />} />
                
                <Route path="/AdminDataDiagnostic" element={<AdminDataDiagnostic />} />
                
                <Route path="/PastOrders" element={<PastOrders />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}