import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Loader2, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import AvailabilityScheduler from "./AvailabilityScheduler";

const DIETARY_OPTIONS = ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Nut-free", "Keto", "Paleo", "Organic"];

// Filter out past dates from availability schedule
function filterPastDates(schedule) {
  if (!schedule || !Array.isArray(schedule)) return [];
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return schedule.filter(slot => {
    if (!slot.date) return false;
    const slotDate = new Date(slot.date + 'T00:00:00');
    return !isNaN(slotDate.getTime()) && slotDate >= today;
  });
}

export default function ProductFormModal({ vendor, product, onClose }) {
  // Check if product has invalid availability data (missing date fields)
  const hasInvalidAvailability = product?.availability_schedule?.some(slot => !slot.date);
  
  // Filter out past dates from existing product availability
  const filteredAvailability = hasInvalidAvailability ? [] : filterPastDates(product?.availability_schedule);
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    unit: "",
    image_url: "",
    image_urls: [],
    in_stock: true,
    inventory_quantity: 0,
    badges: [],
    availability_schedule: [],
    vendor_name: vendor.name,
    vendor_logo_url: vendor.logo_url,
    vendor_city: vendor.city,
    vendor_county: vendor.county,
    vendor_zipcode: vendor.zipcode,
    location: vendor.city || "",
    ...product,
    // Clear invalid availability schedule or filter out past dates
    availability_schedule: filteredAvailability,
    // Ensure image_urls is an array
    image_urls: product?.image_urls || []
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [categorizing, setCategorizing] = useState(false);
  const [productTypeConfirmed, setProductTypeConfirmed] = useState(!!product); // Auto-confirm for editing existing products
  const [licenseConfirmed, setLicenseConfirmed] = useState(!!product); // Auto-confirm for editing existing products
  const [tosConfirmed, setTosConfirmed] = useState(!!product); // Auto-confirm for editing existing products

  const queryClient = useQueryClient();

  const saveProductMutation = useMutation({
    mutationFn: async (data) => {
      let categoryData = { ...data };
      
      if (!product || product.name !== data.name) {
        setCategorizing(true);
        try {
          const categoryResponse = await base44.integrations.Core.InvokeLLM({
            prompt: `Categorize this product into ONE appropriate department category.

Product name: "${data.name}"

Choose from these categories:
- Fruits
- Vegetables  
- Baked Goods
- Beverages
- Dairy
- Eggs
- Condiments
- Ferments
- Nuts & Seeds
- Snacks
- Meat & Poultry
- Seafood
- Other

Be logical:
- "durian" → Fruits
- "pistachios" → Nuts & Seeds
- "sourdough" → Baked Goods
- "kimchi" → Ferments
- "honey" → Condiments

Return ONLY the category name as a string.`,
            response_json_schema: {
              type: "object",
              properties: {
                category: { type: "string" }
              }
            }
          });

          if (categoryResponse.category) {
            categoryData.dept = categoryResponse.category;
          } else {
            const name = data.name.toLowerCase();
            if (name.includes('durian') || name.includes('fruit') || name.includes('apple') || name.includes('berry')) {
              categoryData.dept = "Fruits";
            } else if (name.includes('pistachio') || name.includes('nut') || name.includes('almond') || name.includes('pecan')) {
              categoryData.dept = "Nuts & Seeds";
            } else if (name.includes('bread') || name.includes('cookie') || name.includes('sourdough') || name.includes('baked')) {
              categoryData.dept = "Baked Goods";
            } else if (name.includes('vegetable') || name.includes('tomato') || name.includes('lettuce')) {
              categoryData.dept = "Vegetables";
            } else if (name.includes('kombucha') || name.includes('juice') || name.includes('beverage')) {
              categoryData.dept = "Beverages";
            } else if (name.includes('cheese') || name.includes('yogurt') || name.includes('milk')) {
              categoryData.dept = "Dairy";
            } else if (name.includes('egg')) {
              categoryData.dept = "Eggs";
            } else if (name.includes('honey') || name.includes('jam') || name.includes('sauce')) {
              categoryData.dept = "Condiments";
            } else if (name.includes('kimchi') || name.includes('sauerkraut') || name.includes('ferment')) {
              categoryData.dept = "Ferments";
            } else {
              categoryData.dept = "Other";
            }
          }
        } catch (error) {
          console.error("Error categorizing product:", error);
          categoryData.dept = "Other";
        } finally {
          setCategorizing(false);
        }
      }

      console.log('🚀 ProductFormModal - SAVING PRODUCT');
      console.log('📅 availability_schedule:', categoryData.availability_schedule);
      console.log('📊 Number of slots:', categoryData.availability_schedule?.length || 0);
      categoryData.availability_schedule?.forEach((slot, idx) => {
        console.log(`  Slot ${idx + 1}:`, {
          date: slot.date,
          day: slot.day,
          time_range: slot.time_range,
          hasDate: !!slot.date
        });
      });

      if (product) {
        return base44.entities.Product.update(product.id, categoryData);
      } else {
        return base44.entities.Product.create(categoryData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      onClose();
    },
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleImageUpload = async (e, isPrimary = true) => {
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

    setUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (isPrimary) {
        setFormData({ ...formData, image_url: file_url });
      } else {
        setFormData({ 
          ...formData, 
          image_urls: [...(formData.image_urls || []), file_url] 
        });
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      alert("Failed to upload image. Please try again.");
    } finally {
      setUploadingImage(false);
    }
  };

  const removeAdditionalImage = (indexToRemove) => {
    setFormData({
      ...formData,
      image_urls: formData.image_urls.filter((_, idx) => idx !== indexToRemove)
    });
  };

  const toggleDietaryBadge = (badge) => {
    const currentBadges = formData.badges || [];
    if (currentBadges.includes(badge)) {
      setFormData({ 
        ...formData, 
        badges: currentBadges.filter(b => b !== badge) 
      });
    } else {
      setFormData({ 
        ...formData, 
        badges: [...currentBadges, badge] 
      });
    }
  };

  const handleAvailabilityChange = (schedule) => {
    console.log('📥 ProductFormModal - Availability changed:', schedule);
    console.log('📊 Schedule has', schedule.length, 'slots');
    schedule.forEach((slot, idx) => {
      console.log(`  Incoming slot ${idx + 1}:`, slot);
    });
    setFormData({ ...formData, availability_schedule: schedule });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const inventoryQty = parseInt(formData.inventory_quantity) || 0;
    
    const productData = {
      ...formData,
      price: parseFloat(formData.price),
      inventory_quantity: inventoryQty,
      in_stock: inventoryQty > 0,
      badges: formData.badges || [],
      availability_schedule: formData.availability_schedule || [],
      image_urls: formData.image_urls || [],
      vendor_name: vendor.name,
      vendor_logo_url: vendor.logo_url,
      vendor_city: vendor.city,
      vendor_county: vendor.county,
      vendor_zipcode: vendor.zipcode,
      location: vendor.city || vendor.address || "Vendor location"
    };

    console.log('💾 ProductFormModal - SUBMIT - About to save:', productData);
    console.log('📅 Submitting with availability_schedule:', productData.availability_schedule);
    await saveProductMutation.mutateAsync(productData);
  };

  const isSubmitting = saveProductMutation.isPending || categorizing;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {product ? "Edit Product" : "Add New Product"}
          </DialogTitle>
        </DialogHeader>

        {hasInvalidAvailability && (
          <div className="bg-red-50 border-2 border-red-300 rounded-lg p-4 mb-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-900 mb-1">⚠️ Availability Data Needs Update</p>
                <p className="text-sm text-red-800 mb-2">
                  This product's availability schedule is using an old format that doesn't include actual dates. 
                  The old schedule has been cleared.
                </p>
                <p className="text-sm text-red-700 font-medium">
                  Please set new pickup availability below using the calendar date selector.
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {/* Product Type Confirmation - Only for new products */}
          {!product && (
            <div className={`border-2 rounded-lg p-4 ${productTypeConfirmed ? 'bg-green-50 border-green-300' : 'bg-amber-50 border-amber-300'}`}>
              <Label className="text-base font-medium text-gray-900 mb-3 block">
                Product Type Confirmation *
              </Label>
              <RadioGroup
                value={productTypeConfirmed ? "confirmed" : ""}
                onValueChange={(value) => setProductTypeConfirmed(value === "confirmed")}
              >
                <div className="flex items-start space-x-3 p-3 bg-white rounded-lg border border-gray-200">
                  <RadioGroupItem value="confirmed" id="product-type-confirm" className="mt-0.5" />
                  <Label htmlFor="product-type-confirm" className="cursor-pointer flex-1">
                    <span className="font-medium text-gray-900">I am selling cottage food, farm products, or prepared goods.</span>
                    <p className="text-sm text-gray-600 mt-1">
                      By selecting this, you confirm that your product complies with local food safety regulations.
                    </p>
                  </Label>
                </div>
              </RadioGroup>
              {productTypeConfirmed && (
                <div className="flex items-center gap-2 mt-3 text-green-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-sm font-medium">Product type confirmed</span>
                </div>
              )}
            </div>
          )}

          {/* Business License Confirmation - Only for new products */}
          {!product && (
            <div className={`border-2 rounded-lg p-4 ${licenseConfirmed ? 'bg-green-50 border-green-300' : 'bg-amber-50 border-amber-300'}`}>
              <Label className="text-base font-medium text-gray-900 mb-3 block">
                Business License Confirmation *
              </Label>
              <RadioGroup
                value={licenseConfirmed ? "confirmed" : ""}
                onValueChange={(value) => setLicenseConfirmed(value === "confirmed")}
              >
                <div className="flex items-start space-x-3 p-3 bg-white rounded-lg border border-gray-200">
                  <RadioGroupItem value="confirmed" id="license-confirm" className="mt-0.5" />
                  <Label htmlFor="license-confirm" className="cursor-pointer flex-1">
                    <span className="font-medium text-gray-900">I confirm I hold any required county business licenses.</span>
                    <p className="text-sm text-gray-600 mt-1">
                      By selecting this, you confirm that you have obtained all necessary business licenses for your area.
                    </p>
                  </Label>
                </div>
              </RadioGroup>
              {licenseConfirmed && (
                <div className="flex items-center gap-2 mt-3 text-green-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-sm font-medium">License confirmed</span>
                </div>
              )}
            </div>
          )}

          {/* Terms of Service Confirmation - Only for new products */}
          {!product && (
            <div className={`border-2 rounded-lg p-4 ${tosConfirmed ? 'bg-green-50 border-green-300' : 'bg-amber-50 border-amber-300'}`}>
              <Label className="text-base font-medium text-gray-900 mb-3 block">
                Terms of Service Confirmation *
              </Label>
              <RadioGroup
                value={tosConfirmed ? "confirmed" : ""}
                onValueChange={(value) => setTosConfirmed(value === "confirmed")}
              >
                <div className="flex items-start space-x-3 p-3 bg-white rounded-lg border border-gray-200">
                  <RadioGroupItem value="confirmed" id="tos-confirm" className="mt-0.5" />
                  <Label htmlFor="tos-confirm" className="cursor-pointer flex-1">
                    <span className="font-medium text-gray-900">I confirm I am complying with the Terms of Service.</span>
                  </Label>
                </div>
              </RadioGroup>
              {tosConfirmed && (
                <div className="flex items-center gap-2 mt-3 text-green-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-sm font-medium">Terms of Service confirmed</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1 */}
            <div className="space-y-4">
              {/* Product Images */}
              <div className="space-y-3">
                <Label>Product Images</Label>
                
                {/* Primary Image */}
                <div>
                  <p className="text-xs text-gray-500 mb-2">Primary Image (shown first)</p>
                  <div className="flex items-center gap-4">
                    {formData.image_url ? (
                      <div className="relative">
                        <img
                          src={formData.image_url}
                          alt="Product preview"
                          className="w-24 h-24 rounded-lg object-cover border-2 border-green-200"
                        />
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, image_url: "" })}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center">
                        <Upload className="w-6 h-6 text-gray-400" />
                      </div>
                    )}
                    <label className="cursor-pointer">
                      <div className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors text-sm">
                        {uploadingImage ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            <span>{formData.image_url ? 'Change' : 'Upload'}</span>
                          </>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(e, true)}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                </div>

                {/* Additional Images */}
                <div>
                  <p className="text-xs text-gray-500 mb-2">Additional Images (optional)</p>
                  <div className="flex flex-wrap gap-2">
                    {(formData.image_urls || []).map((url, idx) => (
                      <div key={idx} className="relative">
                        <img
                          src={url}
                          alt={`Product image ${idx + 2}`}
                          className="w-20 h-20 rounded-lg object-cover border border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeAdditionalImage(idx)}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {(formData.image_urls || []).length < 5 && (
                      <label className="cursor-pointer">
                        <div className="w-20 h-20 bg-gray-100 hover:bg-gray-200 rounded-lg flex flex-col items-center justify-center transition-colors border-2 border-dashed border-gray-300">
                          {uploadingImage ? (
                            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                          ) : (
                            <>
                              <Upload className="w-5 h-5 text-gray-400" />
                              <span className="text-[10px] text-gray-500 mt-1">Add</span>
                            </>
                          )}
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, false)}
                          className="hidden"
                          disabled={uploadingImage}
                        />
                      </label>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    Up to 5 additional images
                  </p>
                </div>
              </div>

              {/* Product Name */}
              <div className="space-y-2">
                <Label htmlFor="name">Product Name *</Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Organic Honey"
                  required
                />
                <p className="text-xs text-gray-500">
                  AI will automatically categorize your product based on its name
                </p>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Describe your product..."
                  className="min-h-[100px]"
                />
              </div>

              {/* Price, Unit, and Inventory */}
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Price ($) *</Label>
                  <Input
                    id="price"
                    name="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={handleInputChange}
                    placeholder="9.99"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit">Unit</Label>
                  <Input
                    id="unit"
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    placeholder="per lb, per jar"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inventory_quantity">Inventory *</Label>
                  <Input
                    id="inventory_quantity"
                    name="inventory_quantity"
                    type="number"
                    min="0"
                    step="1"
                    value={formData.inventory_quantity}
                    onChange={handleInputChange}
                    placeholder="0"
                    required
                  />
                </div>
              </div>

              {/* Availability Schedule */}
              <div className="space-y-2">
                <Label>Pickup Availability Schedule</Label>
                <p className="text-xs text-gray-500 mb-2">
                  Set specific dates and times when customers can pick up this product
                </p>
                <AvailabilityScheduler
                  schedule={formData.availability_schedule || []}
                  onChange={handleAvailabilityChange}
                />
                {(!formData.availability_schedule || formData.availability_schedule.length === 0) && (
                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded mt-2">
                    ⚠️ No availability set. Customers won't be able to select pickup times.
                  </p>
                )}
                {formData.availability_schedule && formData.availability_schedule.length > 0 && (
                  <div className="text-xs text-green-600 bg-green-50 p-3 rounded mt-2 space-y-1">
                    <p className="font-semibold">
                      ✓ {formData.availability_schedule.length} pickup time slot{formData.availability_schedule.length > 1 ? 's' : ''} configured
                    </p>
                    <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
                      {formData.availability_schedule.map((slot, idx) => (
                        <div key={idx} className="text-[11px] text-green-700 flex items-center gap-2">
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded">{slot.date}</span>
                          <span>({slot.day})</span>
                          <span className="font-semibold">{slot.time_range}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Column 2 */}
            <div className="space-y-4">
              {/* Dietary Filters */}
              <div className="space-y-3">
                <Label className="text-base font-medium">Dietary & Lifestyle Tags</Label>
                <p className="text-sm text-gray-600">
                  Select all that apply to your product
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {DIETARY_OPTIONS.map(option => {
                    const isSelected = (formData.badges || []).includes(option);
                    return (
                      <div key={option} className="flex items-center gap-2">
                        <Checkbox
                          id={`badge-${option}`}
                          checked={isSelected}
                          onCheckedChange={() => toggleDietaryBadge(option)}
                        />
                        <Label 
                          htmlFor={`badge-${option}`}
                          className="cursor-pointer text-sm font-normal"
                        >
                          {option}
                        </Label>
                      </div>
                    );
                  })}
                </div>
                {formData.badges && formData.badges.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2 p-3 bg-green-50 rounded-lg">
                    <span className="text-xs font-medium text-green-900">Selected:</span>
                    {formData.badges.map(badge => (
                      <span 
                        key={badge} 
                        className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full"
                      >
                        {badge}
                        <button
                          type="button"
                          onClick={() => toggleDietaryBadge(badge)}
                          className="hover:bg-green-200 rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Inventory Status Info */}
          <div className={`border rounded-lg p-4 ${
            parseInt(formData.inventory_quantity) === 0 
              ? 'bg-red-50 border-red-200' 
              : parseInt(formData.inventory_quantity) <= 5
              ? 'bg-amber-50 border-amber-200'
              : 'bg-green-50 border-green-200'
          }`}>
            <p className={`text-sm font-medium mb-1 ${
              parseInt(formData.inventory_quantity) === 0 
                ? 'text-red-900' 
                : parseInt(formData.inventory_quantity) <= 5
                ? 'text-amber-900'
                : 'text-green-900'
            }`}>
              {parseInt(formData.inventory_quantity) === 0 
                ? '⚠️ Out of Stock' 
                : parseInt(formData.inventory_quantity) <= 5
                ? '⚠️ Low Stock'
                : '✓ In Stock'}
            </p>
            <p className="text-sm text-gray-700">
              {parseInt(formData.inventory_quantity) === 0 
                ? 'Product will be marked as out of stock and unavailable for purchase'
                : parseInt(formData.inventory_quantity) <= 5
                ? `Only ${formData.inventory_quantity} units remaining - consider restocking soon`
                : `${formData.inventory_quantity} units available for purchase`}
            </p>
          </div>

          {/* Location Info Display */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm text-green-900 font-medium mb-1">Product Location</p>
            <p className="text-sm text-gray-700">
              📍 This product will be sold at your store location: <span className="font-medium">{vendor.city || vendor.address || "Your vendor location"}</span>
            </p>
          </div>

          {/* Learn More Link - Only for new products */}
          {!product && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-900">
                Learn more about local laws at{" "}
                <a 
                  href="https://www.tn.gov/agriculture/consumers/food-safety/tennessee-food-freedom-act.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline font-medium"
                >
                  Tennessee Food Freedom Act
                </a>
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (!product && (!productTypeConfirmed || !licenseConfirmed || !tosConfirmed))}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {categorizing ? "Categorizing..." : "Saving..."}
                </>
              ) : (
                product ? "Update Product" : "Add Product"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}