
import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation } from "lucide-react";

export default function LocationPermissionModal() {
  const [showModal, setShowModal] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    checkLocationPermission();
  }, []);

  const checkLocationPermission = async () => {
    try {
      const user = await base44.auth.me();
      
      // Only show if user hasn't been asked before or hasn't granted permission
      if (!user.location_permission_granted && !user.latitude) {
        // Small delay to make it feel more natural after app loads
        setTimeout(() => {
          setShowModal(true);
        }, 1000);
      }
    } catch (error) {
      // User not logged in, don't show modal
      console.log("User not logged in");
    }
  };

  const requestLocation = () => {
    setIsRequesting(true);
    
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
            setShowModal(false);
          } catch (error) {
            console.error("Error saving location:", error);
          }
          setIsRequesting(false);
        },
        (error) => {
          console.error("Error getting location:", error);
          setIsRequesting(false);
          setShowModal(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      alert("Geolocation is not supported by your browser");
      setIsRequesting(false);
      setShowModal(false);
    }
  };

  const handleNotNow = async () => {
    try {
      await base44.auth.updateMe({
        location_permission_granted: false
      });
    } catch (error) {
      console.error("Error updating permission:", error);
    }
    setShowModal(false);
  };

  return (
    <Dialog open={showModal} onOpenChange={setShowModal}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-full flex items-center justify-center mb-4">
            <Navigation className="w-8 h-8 text-white" />
          </div>
          <DialogTitle className="text-center text-2xl">
            Enable Location Services
          </DialogTitle>
          <DialogDescription className="text-center text-base pt-2">
            Allow TableShare to access your location to show you the nearest farmers markets and products in your area.
          </DialogDescription>
        </DialogHeader>
        
        <div className="bg-green-50 rounded-lg p-4 my-4">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-gray-700">
              <p className="font-medium text-green-900 mb-1">Why we need this:</p>
              <ul className="space-y-1 text-gray-600">
                <li>• Find markets closest to you</li>
                <li>• Show accurate distances to vendors</li>
                <li>• Filter products by your search radius</li>
              </ul>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Button
            onClick={requestLocation}
            disabled={isRequesting}
            className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 py-6 text-base font-medium"
          >
            {isRequesting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Getting Location...
              </>
            ) : (
              <>
                <Navigation className="w-5 h-5 mr-2" />
                Allow Location Access
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={handleNotNow}
            disabled={isRequesting}
            className="w-full text-gray-600"
          >
            Not Now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
