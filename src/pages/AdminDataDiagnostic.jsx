
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertCircle, Search, CheckCircle, XCircle, Trash2, Loader2, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";

export default function AdminDataDiagnostic() {
  const [user, setUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingProducts, setDeletingProducts] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);
  const [syncingProducts, setSyncingProducts] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  
  const queryClient = useQueryClient();

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
      if (userData.role !== 'admin') {
        alert("Access denied. Admin only.");
      }
    } catch (error) {
      console.error("Error checking admin:", error);
    }
  };

  const { data: vendors, isLoading: loadingVendors } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: () => base44.entities.Vendor.list(),
    initialData: [],
  });

  const { data: products, isLoading: loadingProducts } = useQuery({
    queryKey: ['all-products'],
    queryFn: () => base44.entities.Product.list(),
    initialData: [],
  });

  const deleteProductMutation = useMutation({
    mutationFn: (productId) => base44.entities.Product.delete(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-products'] });
    },
  });

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
            <p className="text-gray-600">This page is only accessible to administrators.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Create a set of valid vendor names
  const validVendorNames = new Set(vendors.map(v => v.name));

  // Get unique vendor names from products
  const productVendorNames = [...new Set(products.map(p => p.vendor_name).filter(Boolean))];

  // Find orphaned products (products whose vendor doesn't exist)
  const orphanedProducts = products.filter(p => p.vendor_name && !validVendorNames.has(p.vendor_name));

  // Group orphaned products by vendor name
  const orphanedByVendor = orphanedProducts.reduce((acc, product) => {
    if (!acc[product.vendor_name]) {
      acc[product.vendor_name] = [];
    }
    acc[product.vendor_name].push(product);
    return acc;
  }, {});

  // Filter vendors by search query
  const filteredVendors = vendors.filter(v => 
    v.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter products by search query
  const filteredProducts = products.filter(p => 
    p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.vendor_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSyncAllProducts = async () => {
    if (!window.confirm(`Sync all ${products.length} products with their vendor information? This will update city, county, zipcode, and location for all products to match their vendors.`)) {
      return;
    }

    setSyncingProducts(true);
    setSyncProgress(0);

    const total = products.length;
    let synced = 0;
    let updated = 0;

    for (const product of products) {
      try {
        const vendor = vendors.find(v => v.name === product.vendor_name);
        
        if (vendor) {
          // Check if update is needed
          const needsUpdate = 
            product.vendor_logo_url !== vendor.logo_url ||
            product.vendor_city !== vendor.city ||
            product.vendor_county !== vendor.county ||
            product.vendor_zipcode !== vendor.zipcode ||
            product.location !== (vendor.city || vendor.address); // Note: location can be city or address
            // Changed this comparison: product.location !== vendor.city to product.location !== (vendor.city || vendor.address)
            // based on the update logic: location: vendor.city || vendor.address

          if (needsUpdate) {
            await base44.entities.Product.update(product.id, {
              vendor_logo_url: vendor.logo_url,
              vendor_city: vendor.city,
              vendor_county: vendor.county,
              vendor_zipcode: vendor.zipcode,
              location: vendor.city || vendor.address
            });
            updated++;
          }
        }
        
        synced++;
        setSyncProgress((synced / total) * 100);
      } catch (error) {
        console.error(`Error syncing product ${product.id}:`, error);
      }
    }

    setSyncingProducts(false);
    setSyncProgress(0);
    queryClient.invalidateQueries({ queryKey: ['all-products'] });
    alert(`Successfully synced ${synced} products. ${updated} products were updated with new vendor information.`);
  };

  const handleDeleteAllOrphaned = async () => {
    if (!window.confirm(`Are you sure you want to delete all ${orphanedProducts.length} orphaned products? This cannot be undone.`)) {
      return;
    }

    setDeletingProducts(true);
    setDeleteProgress(0);

    const total = orphanedProducts.length;
    let deleted = 0;

    for (const product of orphanedProducts) {
      try {
        await deleteProductMutation.mutateAsync(product.id);
        deleted++;
        setDeleteProgress((deleted / total) * 100);
      } catch (error) {
        console.error(`Error deleting product ${product.id}:`, error);
      }
    }

    setDeletingProducts(false);
    setDeleteProgress(0);
    alert(`Successfully deleted ${deleted} orphaned products.`);
  };

  const handleDeleteOrphanedByVendor = async (vendorName) => {
    const productsToDelete = orphanedByVendor[vendorName];
    
    if (!window.confirm(`Delete all ${productsToDelete.length} products for "${vendorName}"? This cannot be undone.`)) {
      return;
    }

    for (const product of productsToDelete) {
      try {
        await deleteProductMutation.mutateAsync(product.id);
      } catch (error) {
        console.error(`Error deleting product ${product.id}:`, error);
      }
    }

    alert(`Deleted ${productsToDelete.length} products for "${vendorName}".`);
  };

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Data Diagnostic Tool</h1>
            <p className="text-gray-600">
              View all vendors and products to diagnose data issues
            </p>
          </div>

          {/* Search */}
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <Input
                  placeholder="Search vendors or products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>

          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">{vendors.length}</p>
                  <p className="text-sm text-gray-600">Total Vendors</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">{products.length}</p>
                  <p className="text-sm text-gray-600">Total Products</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">{productVendorNames.length}</p>
                  <p className="text-sm text-gray-600">Unique Vendor Names in Products</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-red-600">{orphanedProducts.length}</p>
                  <p className="text-sm text-gray-600">Orphaned Products</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sync Products Button */}
          <Card className="border-blue-200 bg-blue-50 mb-6">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-blue-900 mb-1">Sync Product Data</h3>
                  <p className="text-sm text-blue-800">
                    Update all products with their vendor's current information (city, county, zipcode, logo)
                  </p>
                </div>
                <Button
                  onClick={handleSyncAllProducts}
                  disabled={syncingProducts || loadingProducts}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {syncingProducts ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Syncing... {Math.round(syncProgress)}%
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Sync All Products
                    </>
                  )}
                </Button>
              </div>
              
              {syncingProducts && (
                <div className="mt-4">
                  <div className="w-full bg-blue-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${syncProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Orphaned Products Warning */}
          {Object.keys(orphanedByVendor).length > 0 && (
            <Card className="border-red-200 bg-red-50 mb-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-red-900">
                    <AlertCircle className="w-5 h-5" />
                    Products with Missing Vendors
                  </CardTitle>
                  <Button
                    onClick={handleDeleteAllOrphaned}
                    disabled={deletingProducts}
                    variant="destructive"
                    size="sm"
                  >
                    {deletingProducts ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Deleting... {Math.round(deleteProgress)}%
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete All Orphaned
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-red-800 mb-4">
                  These products reference vendor names that don't exist in the Vendor entity:
                </p>
                
                {deletingProducts && (
                  <div className="mb-4">
                    <div className="w-full bg-red-200 rounded-full h-2">
                      <div 
                        className="bg-red-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${deleteProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {Object.entries(orphanedByVendor).map(([vendorName, prods]) => (
                    <div key={vendorName} className="bg-white rounded-lg p-4 border border-red-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">"{vendorName}"</p>
                          <Badge variant="destructive">{prods.length} products</Badge>
                        </div>
                        <Button
                          onClick={() => handleDeleteOrphanedByVendor(vendorName)}
                          disabled={deletingProducts}
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        {prods.slice(0, 5).map(p => (
                          <div key={p.id}>• {p.name}</div>
                        ))}
                        {prods.length > 5 && (
                          <div className="text-gray-500 italic">... and {prods.length - 5} more</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Vendors List */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>All Vendors ({filteredVendors.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingVendors ? (
                <p className="text-gray-600">Loading vendors...</p>
              ) : filteredVendors.length === 0 ? (
                <p className="text-gray-600">No vendors found</p>
              ) : (
                <div className="space-y-2">
                  {filteredVendors.map((vendor) => {
                    const productCount = products.filter(p => p.vendor_name === vendor.name).length;
                    return (
                      <div key={vendor.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">{vendor.name}</p>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {vendor.city && (
                              <span className="text-sm text-gray-600">📍 {vendor.city}</span>
                            )}
                            {vendor.zipcode && (
                              <span className="text-sm text-gray-600">• {vendor.zipcode}</span>
                            )}
                            {vendor.latitude && vendor.longitude && (
                              <Badge variant="outline" className="text-xs">
                                <CheckCircle className="w-3 h-3 mr-1 text-green-600" />
                                Has Coordinates
                              </Badge>
                            )}
                            {(!vendor.latitude || !vendor.longitude) && (
                              <Badge variant="outline" className="text-xs">
                                <XCircle className="w-3 h-3 mr-1 text-red-600" />
                                No Coordinates
                              </Badge>
                            )}
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-700">
                          {productCount} products
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Products List */}
          <Card>
            <CardHeader>
              <CardTitle>All Products ({filteredProducts.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingProducts ? (
                <p className="text-gray-600">Loading products...</p>
              ) : filteredProducts.length === 0 ? (
                <p className="text-gray-600">No products found</p>
              ) : (
                <div className="space-y-2">
                  {filteredProducts.map((product) => {
                    const vendorExists = validVendorNames.has(product.vendor_name);
                    return (
                      <div key={product.id} className={`flex items-center justify-between p-4 rounded-lg ${
                        vendorExists ? 'bg-gray-50' : 'bg-red-50 border border-red-200'
                      }`}>
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">{product.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-sm text-gray-600">
                              Vendor: <span className="font-medium">{product.vendor_name || 'None'}</span>
                            </span>
                            {!vendorExists && product.vendor_name && (
                              <Badge variant="destructive" className="text-xs">
                                <XCircle className="w-3 h-3 mr-1" />
                                Vendor Not Found
                              </Badge>
                            )}
                            {vendorExists && (
                              <Badge variant="outline" className="text-xs">
                                <CheckCircle className="w-3 h-3 mr-1 text-green-600" />
                                Vendor Exists
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-green-700">
                          ${product.price?.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
