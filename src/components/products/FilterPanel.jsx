import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const categories = [
  { value: "all", label: "All Categories" },
  { value: "pecans", label: "Pecans" },
  { value: "honey", label: "Honey" },
  { value: "peanut_butter", label: "Peanut Butter" },
  { value: "kombucha", label: "Kombucha" },
  { value: "sauerkraut", label: "Sauerkraut" },
  { value: "produce", label: "Produce" },
  { value: "preserves", label: "Preserves" },
  { value: "baked_goods", label: "Baked Goods" },
  { value: "dairy", label: "Dairy" },
  { value: "eggs", label: "Eggs" },
  { value: "other", label: "Other" }
];

export default function FilterPanel({ filters, onFilterChange, onReset }) {
  return (
    <Card className="sticky top-20 border-green-100">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="w-5 h-5 text-green-600" />
            Filters
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="text-gray-500 hover:text-gray-700"
          >
            <X className="w-4 h-4 mr-1" />
            Reset
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Category Filter */}
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-700">Category</Label>
          <Select
            value={filters.category}
            onValueChange={(value) => onFilterChange({ ...filters, category: value })}
          >
            <SelectTrigger className="border-green-200 focus:border-green-400">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Distance Filter */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium text-gray-700">Distance</Label>
            <span className="text-sm text-green-600 font-medium">
              {filters.maxDistance === 100 ? "Any" : `${filters.maxDistance} miles`}
            </span>
          </div>
          <Slider
            value={[filters.maxDistance]}
            onValueChange={(value) => onFilterChange({ ...filters, maxDistance: value[0] })}
            max={100}
            min={1}
            step={1}
            className="py-4"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>1 mi</span>
            <span>100 mi</span>
          </div>
        </div>

        {/* Price Filter */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium text-gray-700">Max Price</Label>
            <span className="text-sm text-green-600 font-medium">
              {filters.maxPrice === 200 ? "Any" : `$${filters.maxPrice}`}
            </span>
          </div>
          <Slider
            value={[filters.maxPrice]}
            onValueChange={(value) => onFilterChange({ ...filters, maxPrice: value[0] })}
            max={200}
            min={1}
            step={1}
            className="py-4"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>$1</span>
            <span>$200</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}