
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Loader2, CheckCircle, AlertCircle, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";

export default function AdminVendorGeocode() {
  const [user, setUser] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentVendor, setCurrentVendor] = useState(null);
  const [results, setResults] = useState([]);
  const [progress, setProgress] = useState(0);
  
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

  const { data: vendors, isLoading } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: () => base44.entities.Vendor.list(),
    initialData: [],
  });

  const vendorsNeedingGeocode = vendors.filter(v => !v.latitude || !v.longitude);

  const updateVendorMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Vendor.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-vendors'] });
    },
  });

  const geocodeVendor = async (vendor) => {
    try {
      const locationQuery = vendor.address 
        ? `${vendor.address}, ${vendor.city}, ${vendor.state || ''} ${vendor.zipcode}`
        : `${vendor.city}, ${vendor.state || ''} ${vendor.zipcode || ''} ${vendor.county || ''}`.trim();
      
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Get the latitude and longitude coordinates for this address: "${locationQuery}". Return ONLY a JSON object with latitude and longitude as numbers.`,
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
        await updateVendorMutation.mutateAsync({
          id: vendor.id,
          data: {
            latitude: response.latitude,
            longitude: response.longitude
          }
        });

        return {
          vendor: vendor.name,
          status: 'success',
          coordinates: `${response.latitude}, ${response.longitude}`
        };
      } else {
        return {
          vendor: vendor.name,
          status: 'failed',
          error: 'Could not find coordinates'
        };
      }
    } catch (error) {
      return {
        vendor: vendor.name,
        status: 'failed',
        error: error.message
      };
    }
  };

  const handleBulkGeocode = async () => {
    setIsProcessing(true);
    setResults([]);
    setProgress(0);

    const totalVendors = vendorsNeedingGeocode.length;
    const geocodeResults = [];

    for (let i = 0; i < vendorsNeedingGeocode.length; i++) {
      const vendor = vendorsNeedingGeocode[i];
      setCurrentVendor(vendor.name);
      
      const result = await geocodeVendor(vendor);
      geocodeResults.push(result);
      
      setProgress(((i + 1) / totalVendors) * 100);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    setResults(geocodeResults);
    setIsProcessing(false);
    setCurrentVendor(null);
  };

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

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Vendor Geolocation Tool</h1>
            <p className="text-gray-600">
              Bulk add GPS coordinates to vendors for accurate distance-based search
            </p>
          </div>

          <Card className="border-green-100 mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-green-600" />
                Vendors Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <p className="text-3xl font-bold text-gray-900">{vendors.length}</p>
                  <p className="text-sm text-gray-600">Total Vendors</p>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <p className="text-3xl font-bold text-green-700">
                    {vendors.filter(v => v.latitude && v.longitude).length}
                  </p>
                  <p className="text-sm text-gray-600">Have Coordinates</p>
                </div>
                <div className="text-center p-4 bg-amber-50 rounded-lg">
                  <p className="text-3xl font-bold text-amber-700">
                    {vendorsNeedingGeocode.length}
                  </p>
                  <p className="text-sm text-gray-600">Need Geocoding</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {vendorsNeedingGeocode.length > 0 && (
            <Card className="border-amber-100 mb-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Vendors Missing Coordinates</CardTitle>
                  <Button
                    onClick={handleBulkGeocode}
                    disabled={isProcessing || isLoading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <MapPin className="w-4 h-4 mr-2" />
                        Geocode All ({vendorsNeedingGeocode.length})
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isProcessing && (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-gray-700">
                        Processing: {currentVendor}
                      </p>
                      <span className="text-sm text-gray-600">{Math.round(progress)}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-green-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {vendorsNeedingGeocode.map((vendor) => (
                    <div
                      key={vendor.id}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{vendor.name}</p>
                        <p className="text-sm text-gray-600">
                          {vendor.city && `${vendor.city}, `}
                          {vendor.county && `${vendor.county}, `}
                          {vendor.zipcode}
                        </p>
                      </div>
                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                        No Coordinates
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {results.length > 0 && (
            <Card className="border-green-100">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  Geocoding Results
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {results.map((result, index) => (
                    <div
                      key={index}
                      className={`flex items-center justify-between p-4 rounded-lg ${
                        result.status === 'success' ? 'bg-green-50' : 'bg-red-50'
                      }`}
                    >
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{result.vendor}</p>
                        {result.status === 'success' ? (
                          <p className="text-sm text-green-700">
                            Coordinates: {result.coordinates}
                          </p>
                        ) : (
                          <p className="text-sm text-red-700">
                            Error: {result.error}
                          </p>
                        )}
                      </div>
                      {result.status === 'success' ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-red-600" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-900">
                    <strong>Success:</strong> {results.filter(r => r.status === 'success').length} / {results.length} vendors geocoded
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {vendorsNeedingGeocode.length === 0 && !isLoading && (
            <Card className="border-green-100">
              <CardContent className="pt-6 text-center">
                <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">All Set!</h2>
                <p className="text-gray-600 mb-4">
                  All vendors have GPS coordinates. Distance-based search is fully functional.
                </p>
                <Button
                  variant="outline"
                  onClick={() => queryClient.invalidateQueries({ queryKey: ['all-vendors'] })}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Refresh
                </Button>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>
    </div>
  );
}
