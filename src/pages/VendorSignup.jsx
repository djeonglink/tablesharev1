import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Upload, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

// Helper to check if user is 18+
function isUserOver18(birthday) {
  if (!birthday) return false;
  const birthDate = new Date(birthday + 'T00:00:00');
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 18;
}

export default function VendorSignup() {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    address: "",
    city: "",
    state: "",
    county: "",
    zipcode: "",
    phone: "",
    logo_url: "",
    latitude: null,
    longitude: null
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [signupComplete, setSignupComplete] = useState(false);
  const [geolocating, setGeolocating] = useState(false);
  const [user, setUser] = useState(null);
  const [userLoaded, setUserLoaded] = useState(false);

  React.useEffect(() => {
    const loadUser = async () => {
      try {
        const userData = await base44.auth.me();
        setUser(userData);
      } catch (error) {
        console.log("User not logged in");
      } finally {
        setUserLoaded(true);
      }
    };
    loadUser();
  }, []);

  const isOver18 = isUserOver18(user?.birthday);

  const createVendorMutation = useMutation({
    mutationFn: async (data) => {
      const user = await base44.auth.me();
      
      let coordinates = { latitude: data.latitude, longitude: data.longitude };
      
      if (!coordinates.latitude || !coordinates.longitude) {
        setGeolocating(true);
        try {
          const locationQuery = `${data.address}, ${data.city}, ${data.state} ${data.zipcode}`;
          
          const geoResponse = await base44.integrations.Core.InvokeLLM({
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
          
          if (geoResponse.latitude && geoResponse.longitude) {
            coordinates = {
              latitude: geoResponse.latitude,
              longitude: geoResponse.longitude
            };
          }
        } catch (error) {
          console.error("Error geocoding address:", error);
        } finally {
          setGeolocating(false);
        }
      }
      
      const vendorData = {
        ...data,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        owner_email: user.email,
        approved: false
      };
      return base44.entities.Vendor.create(vendorData);
    },
    onSuccess: async () => {
      setSignupComplete(true);
    },
  });

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5MB");
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert("Please upload an image file");
      return;
    }

    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, logo_url: file_url });
    } catch (error) {
      console.error("Error uploading logo:", error);
      alert("Failed to upload logo. Please try again.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    createVendorMutation.mutate(formData);
  };

  if (signupComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-md"
        >
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Application Submitted!</h2>
          <p className="text-gray-600 mb-6">
            Thank you for signing up! Your vendor application is pending approval. We'll notify you via email once approved.
          </p>
          <div className="space-y-3">
            <Link to={createPageUrl("VendorDashboard")}>
              <Button className="w-full bg-green-600 hover:bg-green-700">
                Go to Dashboard
              </Button>
            </Link>
            <Link to={createPageUrl("Home")}>
              <Button variant="outline" className="w-full">
                Back to Home
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-green-600 to-green-700 rounded-2xl flex items-center justify-center mx-auto mb-4 p-3">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                alt="TableShare"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Become a Vendor</h1>
            <p className="text-lg text-gray-600">
              Join TableShare and start selling your products to the community
            </p>
          </div>

          {!isOver18 && userLoaded && (
            <Card className="border-red-200 bg-red-50 mb-6">
              <CardContent className="py-6">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-red-800 mb-1">Age Verification Required</h3>
                    <p className="text-sm text-red-700 mb-3">
                      {!user?.birthday 
                        ? "You must add your birthday to your profile to become a vendor. You must be 18 years or older."
                        : "You must be 18 years or older to become a vendor on TableShare."
                      }
                    </p>
                    <Link to={createPageUrl("Profile")}>
                      <Button className="bg-red-600 hover:bg-red-700">
                        Update Profile
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className={`border-green-100 ${!isOver18 && userLoaded ? 'opacity-50 pointer-events-none' : ''}`}>
            <CardHeader>
              <CardTitle>Vendor Application</CardTitle>
              <CardDescription>
                Fill out the form below to create your digital store
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Logo Upload */}
                <div className="space-y-2">
                  <Label>Store Logo</Label>
                  <div className="flex items-center gap-4">
                    {formData.logo_url ? (
                      <img
                        src={formData.logo_url}
                        alt="Logo preview"
                        className="w-24 h-24 rounded-lg object-cover border-2 border-green-200"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center">
                        <div className="w-8 h-8 bg-gradient-to-br from-green-600 to-green-700 rounded-lg flex items-center justify-center p-1.5">
                          <img 
                            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                            alt="TableShare"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </div>
                    )}
                    <label className="cursor-pointer">
                      <div className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors">
                        {uploadingLogo ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            <span>Upload Logo</span>
                          </>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                        disabled={uploadingLogo}
                      />
                    </label>
                  </div>
                </div>

                {/* Business Name */}
                <div className="space-y-2">
                  <Label htmlFor="name">Business Name *</Label>
                  <Input
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Sweet Meadows Apiary"
                    required
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description">Business Description *</Label>
                  <Textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Tell customers about your business, products, and what makes you special..."
                    className="min-h-[120px]"
                    required
                  />
                </div>
                
                {/* Address */}
                <div className="space-y-2">
                  <Label htmlFor="address">Full Street Address *</Label>
                  <Input
                    id="address"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="123 Farm Road"
                    required
                  />
                  <p className="text-xs text-gray-500">
                    Required for accurate location mapping. Street address will not be publicly visible.
                  </p>
                </div>

                {/* Location Info - City & State */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">City *</Label>
                    <Input
                      id="city"
                      name="city"
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="Athens"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State *</Label>
                    <Input
                      id="state"
                      name="state"
                      value={formData.state}
                      onChange={handleInputChange}
                      placeholder="Georgia"
                      required
                    />
                  </div>
                </div>

                {/* Location Info - County & Zip Code */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="county">County</Label>
                    <Input
                      id="county"
                      name="county"
                      value={formData.county}
                      onChange={handleInputChange}
                      placeholder="Clarke County"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipcode">Zip Code *</Label>
                    <Input
                      id="zipcode"
                      name="zipcode"
                      value={formData.zipcode}
                      onChange={handleInputChange}
                      placeholder="30601"
                      required
                    />
                  </div>
                </div>

                {/* Contact Info - Phone only */}
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="(555) 123-4567"
                    required
                  />
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm text-amber-800">
                    <strong>Note:</strong> Your application will be reviewed by our team. You'll receive an email notification once approved.
                  </p>
                  {geolocating && (
                    <p className="mt-2 flex items-center text-sm text-amber-800">
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Determining location coordinates...
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={createVendorMutation.isPending || geolocating || !isOver18}
                  className="w-full bg-green-600 hover:bg-green-700 py-6 text-lg"
                >
                  {createVendorMutation.isPending || geolocating ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {geolocating ? "Geolocating & Submitting..." : "Submitting Application..."}
                    </>
                  ) : (
                    <>
                      <div className="w-5 h-5 bg-white rounded flex items-center justify-center mr-2 p-0.5">
                        <img 
                          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                          alt="TableShare"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      Submit Application
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}