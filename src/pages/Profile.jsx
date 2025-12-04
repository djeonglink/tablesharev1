import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { MapPin, Phone, Mail, User, Save, Loader2, LogOut, Navigation, RefreshCw, ShoppingBag, Calendar, Store } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const foodCategories = [
  "Pecans", "Honey", "Peanut Butter", "Kombucha",
  "Sauerkraut", "Produce", "Preserves", "Baked Goods",
  "Dairy", "Eggs"
];

export default function Profile() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editedUser, setEditedUser] = useState(null);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [editingRadius, setEditingRadius] = useState(false);
  const [tempRadius, setTempRadius] = useState(25);

  const [manualAddress, setManualAddress] = useState("");
  const [geocodingAddress, setGeocodingAddress] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
      setEditedUser(userData);
      setTempRadius(userData?.search_radius_miles || 25);
    } catch (error) {
      console.error("Error loading user:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Get open orders count
  const { data: orders } = useQuery({
    queryKey: ['my-orders', user?.email],
    queryFn: async () => {
      // Ensure user is defined before making the call
      if (!user?.email) return [];
      const allOrders = await base44.entities.Order.list('-created_date');
      return allOrders.filter(o => o.customer_email === user.email);
    },
    enabled: !!user, // Only run this query if user data is available
    initialData: [], // Provide an initial empty array to prevent undefined issues
  });

  const openOrders = (orders || []).filter(o => o.status !== 'completed' && o.status !== 'cancelled');

  const updateUserMutation = useMutation({
    mutationFn: (data) => base44.auth.updateMe(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
      setIsEditing(false);
      loadUser();
    },
    onError: (error) => {
      console.error("Error updating user:", error);
      alert("Failed to update profile. Please try again.");
    }
  });

  const updateRadiusMutation = useMutation({
    mutationFn: (radius) => base44.auth.updateMe({ search_radius_miles: radius }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
      setEditingRadius(false);
      loadUser();
    },
    onError: (error) => {
      console.error("Error updating search radius:", error);
      alert("Failed to update search radius. Please try again.");
    }
  });

  const handleSave = async () => {
    const updateData = {
      first_name: editedUser.first_name,
      middle_initial: editedUser.middle_initial,
      last_name: editedUser.last_name,
      birthday: editedUser.birthday,
      phone: editedUser.phone,
      favorite_products: editedUser.favorite_products,
    };
    updateUserMutation.mutate(updateData);
  };

  const handleSaveRadius = () => {
    updateRadiusMutation.mutate(tempRadius);
  };

  const handleCancelRadius = () => {
    setEditingRadius(false);
    setTempRadius(user?.search_radius_miles || 25);
  };

  const toggleFavoriteCategory = (category) => {
    const favorites = editedUser.favorite_products || [];
    const newFavorites = favorites.includes(category)
      ? favorites.filter(c => c !== category)
      : [...favorites, category];
    setEditedUser({ ...editedUser, favorite_products: newFavorites });
  };

  const updateLocation = () => {
    setUpdatingLocation(true);

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;

          try {
            await base44.auth.updateMe({
              latitude,
              longitude,
              location_permission_granted: true
            });
            loadUser();
            alert("Location updated successfully using GPS!");
          } catch (error) {
            console.error("Error updating location:", error);
            alert("Failed to update location. Please try again.");
          }
          setUpdatingLocation(false);
        },
        (error) => {
          console.error("Error getting location:", error);
          alert("Unable to get your location. Please check your browser settings and allow location access.");
          setUpdatingLocation(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      alert("Geolocation is not supported by your browser");
      setUpdatingLocation(false);
    }
  };

  const handleLogout = () => {
    base44.auth.logout(createPageUrl("Home"));
  };

  const updateLocationFromAddress = async () => {
    if (!manualAddress.trim()) {
      alert("Please enter an address");
      return;
    }

    setGeocodingAddress(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Get the latitude and longitude coordinates for this address: "${manualAddress}". Return ONLY a JSON object with latitude and longitude as numbers.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            latitude: { type: "number" },
            longitude: { type: "number" }
          }
        }
      });

      if (response && typeof response.latitude === 'number' && typeof response.longitude === 'number') {
        await base44.auth.updateMe({
          latitude: response.latitude,
          longitude: response.longitude,
          location_permission_granted: true
        });
        loadUser();
        setManualAddress("");
        alert("Location updated successfully!");
      } else {
        alert("Could not find coordinates for this address. Please try a different address.");
      }
    } catch (error) {
      console.error("Error geocoding address:", error);
      alert("Failed to update location. Please try again.");
    } finally {
      setGeocodingAddress(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(10vh)]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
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
          {/* Profile Header Card - Without Avatar */}
          <Card className="border-green-100 mb-6">
            <CardContent className="py-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                {/* User Info */}
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 mb-1">
                    {user?.full_name || "User"}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-gray-600">
                    <div className="flex items-center gap-1">
                      <Mail className="w-4 h-4" />
                      <span className="text-sm">{user?.email}</span>
                    </div>
                    {user?.role === 'admin' && (
                      <Badge className="bg-green-100 text-green-700">Admin</Badge>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  {!isEditing ? (
                    <Button
                      onClick={() => setIsEditing(true)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Edit Profile
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsEditing(false);
                          setEditedUser(user);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSave}
                        disabled={updateUserMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {updateUserMutation.isPending ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4 mr-2" />
                        )}
                        Save
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Profile Details - Smaller Cards */}
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* Personal Information */}
            <Card className="border-green-100">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <User className="w-4 h-4 text-green-600" />
                  Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="first_name" className="text-xs">First Name</Label>
                  {isEditing ? (
                    <Input
                      id="first_name"
                      value={editedUser?.first_name || ""}
                      onChange={(e) => setEditedUser({ ...editedUser, first_name: e.target.value })}
                      placeholder="John"
                      className="border-green-200 focus:border-green-400 h-9 text-sm"
                    />
                  ) : (
                    <div className="text-gray-700 p-2 bg-gray-50 rounded text-sm">
                      {user?.first_name || "Not set"}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="middle_initial" className="text-xs">Middle Initial</Label>
                  {isEditing ? (
                    <Input
                      id="middle_initial"
                      value={editedUser?.middle_initial || ""}
                      onChange={(e) => setEditedUser({ ...editedUser, middle_initial: e.target.value })}
                      placeholder="M"
                      maxLength={1}
                      className="border-green-200 focus:border-green-400 h-9 text-sm"
                    />
                  ) : (
                    <div className="text-gray-700 p-2 bg-gray-50 rounded text-sm">
                      {user?.middle_initial || "Not set"}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="last_name" className="text-xs">Last Name</Label>
                  {isEditing ? (
                    <Input
                      id="last_name"
                      value={editedUser?.last_name || ""}
                      onChange={(e) => setEditedUser({ ...editedUser, last_name: e.target.value })}
                      placeholder="Doe"
                      className="border-green-200 focus:border-green-400 h-9 text-sm"
                    />
                  ) : (
                    <div className="text-gray-700 p-2 bg-gray-50 rounded text-sm">
                      {user?.last_name || "Not set"}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="birthday" className="text-xs flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Birthday
                  </Label>
                  {isEditing ? (
                    <Input
                      id="birthday"
                      type="date"
                      value={editedUser?.birthday || ""}
                      onChange={(e) => setEditedUser({ ...editedUser, birthday: e.target.value })}
                      className="border-green-200 focus:border-green-400 h-9 text-sm"
                    />
                  ) : (
                    <div className="text-gray-700 p-2 bg-gray-50 rounded text-sm">
                      {user?.birthday ? new Date(user.birthday + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : "Not set"}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Contact Information */}
            <Card className="border-green-100">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Phone className="w-4 h-4 text-green-600" />
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-xs">Email Address</Label>
                  <div className="flex items-center gap-2 text-gray-700 p-2 bg-gray-50 rounded">
                    <Mail className="w-4 h-4 text-green-600" />
                    <span className="text-sm">{user?.email}</span>
                  </div>
                  <p className="text-xs text-gray-500">
                    Email cannot be changed
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="phone" className="text-xs">Phone Number</Label>
                  {isEditing ? (
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                      <Input
                        id="phone"
                        value={editedUser?.phone || ""}
                        onChange={(e) => setEditedUser({ ...editedUser, phone: e.target.value })}
                        placeholder="(555) 123-4567"
                        className="pl-10 border-green-200 focus:border-green-400 h-9 text-sm"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-gray-700 p-2 bg-gray-50 rounded">
                      <Phone className="w-4 h-4 text-green-600" />
                      <span className="text-sm">{user?.phone || "Not set"}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Location & Search Radius Settings - Smaller */}
          <Card className="border-green-100 mb-4">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Navigation className="w-4 h-4 text-green-600" />
                Location & Search Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Current Location Status */}
              <div className="bg-green-50 rounded-lg p-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-medium text-green-900 mb-1 text-sm">Current Location</p>
                    {user?.latitude && user?.longitude ? (
                      <div className="space-y-1">
                        <p className="text-xs text-gray-600">
                          📍 Lat: {user.latitude.toFixed(4)}, Long: {user.longitude.toFixed(4)}
                        </p>
                        <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">
                          Location Enabled
                        </Badge>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs text-gray-600 mb-2">Location not set</p>
                        <Badge variant="secondary" className="bg-gray-100 text-gray-700 text-xs">
                          Location Disabled
                        </Badge>
                      </div>
                    )}
                  </div>
                  <Button
                    onClick={updateLocation}
                    disabled={updatingLocation}
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0 h-8 text-xs"
                  >
                    {updatingLocation ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <RefreshCw className="w-3 h-3 mr-1" />
                        Use GPS
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Manual Address Input */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-900">
                  Or Enter Address Manually
                </Label>
                <p className="text-xs text-gray-600">
                  Type a city, zip code, or full address to set your location
                </p>
                <div className="flex gap-2">
                  <Input
                    value={manualAddress}
                    onChange={(e) => setManualAddress(e.target.value)}
                    placeholder="e.g., Athens, GA or 30601"
                    className="flex-1 h-9 text-sm"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        updateLocationFromAddress();
                      }
                    }}
                  />
                  <Button
                    onClick={updateLocationFromAddress}
                    disabled={geocodingAddress || !manualAddress.trim()}
                    className="bg-green-600 hover:bg-green-700 h-9 text-xs px-3"
                  >
                    {geocodingAddress ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        Finding...
                      </>
                    ) : (
                      <>
                        <MapPin className="w-3 h-3 mr-1" />
                        Use Address
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Search Radius */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-gray-900">
                    Search Radius
                  </Label>
                  <span className="text-base font-semibold text-green-700">
                    {editingRadius ? tempRadius : user?.search_radius_miles || 25} miles
                  </span>
                </div>
                <p className="text-xs text-gray-600">
                  Only show products and markets within this distance from your location
                </p>

                {editingRadius ? (
                  <>
                    <div className="py-3">
                      <Slider
                        value={[tempRadius]}
                        onValueChange={(value) => setTempRadius(value[0])}
                        max={250}
                        min={1}
                        step={1}
                        className="[&_[role=slider]]:bg-green-600 [&_[role=slider]]:border-green-600 [&_.slider-track]:bg-green-600"
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>1</span>
                      <span>50</span>
                      <span>100</span>
                      <span>150</span>
                      <span>200</span>
                      <span>250</span>
                    </div>
                    <div className="flex gap-2 justify-end mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelRadius}
                        disabled={updateRadiusMutation.isPending}
                        className="h-8 text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveRadius}
                        disabled={updateRadiusMutation.isPending}
                        className="bg-green-600 hover:bg-green-700 h-8 text-xs"
                      >
                        {updateRadiusMutation.isPending ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="w-3 h-3 mr-1" />
                            Save Radius
                          </>
                        )}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="absolute left-0 top-0 h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full"
                          style={{ width: `${((user?.search_radius_miles || 25) / 250) * 100}%` }}
                        />
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTempRadius(user?.search_radius_miles || 25);
                        setEditingRadius(true);
                      }}
                      className="w-full mt-2 h-8 text-xs"
                    >
                      Adjust Search Radius
                    </Button>
                  </>
                )}
              </div>

              {!user?.latitude && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-xs text-amber-800">
                    <strong>Note:</strong> Enable location access or manually set your address to use distance-based filtering for products and markets.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Open Orders - Above Past Orders */}
          {openOrders.length > 0 && (
            <Card className="border-green-100 mb-4">
              <CardContent className="py-4">
                <Link to={createPageUrl("PastOrders")}>
                  <Button className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 h-10 relative">
                    <ShoppingBag className="w-4 h-4 mr-2" />
                    Open Orders
                    <Badge className="ml-2 bg-white text-blue-700">
                      {openOrders.length}
                    </Badge>
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Past Orders Link */}
          <Card className="border-green-100 mb-4">
            <CardContent className="py-4">
              <Link to={createPageUrl("PastOrders")}>
                <Button className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 h-10">
                  <ShoppingBag className="w-4 h-4 mr-2" />
                  View Order History
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Become a Vendor Link */}
          <Card className="border-amber-100 mb-4">
            <CardContent className="py-4">
              <Link to={createPageUrl("VendorSignup")}>
                <Button variant="outline" className="w-full border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 h-10">
                  <Store className="w-4 h-4 mr-2" />
                  Create a Vendor Store
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Logout Button - Now at Bottom */}
          <Card className="border-red-100">
            <CardContent className="py-4">
              <Button
                onClick={handleLogout}
                variant="outline"
                className="w-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 h-9 text-sm"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Log Out
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}