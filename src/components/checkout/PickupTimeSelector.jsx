
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, Package, AlertCircle } from "lucide-react";

// Convert 1-hour vendor slots into 30-minute customer slots
const splitInto30MinSlots = (hourSlot) => {
  const match = hourSlot.match(/(\d+)(am|pm)-(\d+)(am|pm)/);
  if (!match) return [];
  
  const [_, startHour, startPeriod, endHour, endPeriod] = match;
  
  const startTime = `${startHour}:00${startPeriod}`;
  const midTime = `${startHour}:30${startPeriod}`;
  const endTime = `${endHour}:00${endPeriod}`;
  
  return [
    `${startTime}-${midTime}`,
    `${midTime}-${endTime}`
  ];
};

export default function PickupTimeSelector({ item, selectedTime, onSelectTime }) {
  const [isOpen, setIsOpen] = useState(false);
  
  console.log('🛒 PickupTimeSelector - item:', item.name);
  console.log('📅 Raw availability_schedule:', item.availability_schedule);
  
  const schedule = item.availability_schedule || [];
  const hasAvailability = schedule.length > 0;

  console.log('📊 Schedule has', schedule.length, 'slots');
  schedule.forEach((slot, idx) => {
    console.log(`  Slot ${idx + 1}:`, {
      date: slot.date,
      day: slot.day,
      time_range: slot.time_range,
      hasDate: !!slot.date,
      dateType: typeof slot.date
    });
  });

  // Get today's date at midnight for comparison
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Group times by actual date, filtering out past dates
  const timesByDate = {};
  const slotsWithoutDates = [];
  const pastDateSlots = [];
  
  schedule.forEach(slot => {
    if (!slot.date) {
      slotsWithoutDates.push(slot);
      console.warn('⚠️ Slot missing date field:', slot);
      return;
    }
    
    // Check if date is in the past
    const slotDate = new Date(slot.date + 'T00:00:00');
    if (!isNaN(slotDate.getTime()) && slotDate < today) {
      pastDateSlots.push(slot);
      console.log('⏮️ Skipping past date:', slot.date);
      return;
    }
    
    if (!timesByDate[slot.date]) {
      timesByDate[slot.date] = {
        times: new Set(),
        dayOfWeek: slot.day
      };
    }
    
    // Split each 1-hour slot into two 30-minute slots
    const thirtyMinSlots = splitInto30MinSlots(slot.time_range);
    thirtyMinSlots.forEach(time => {
      timesByDate[slot.date].times.add(time);
    });
  });

  console.log('📋 timesByDate (excluding past):', timesByDate);
  console.log('🔍 Dates found:', Object.keys(timesByDate));
  console.log('⏮️ Filtered out', pastDateSlots.length, 'past date slots');

  // Sort dates chronologically and convert Set to Array
  const sortedDates = Object.keys(timesByDate).sort().map(date => ({
    date,
    dayOfWeek: timesByDate[date].dayOfWeek,
    times: Array.from(timesByDate[date].times).sort()
  }));

  console.log('✅ sortedDates:', sortedDates);

  const handleSelectTime = (date, dayOfWeek, time) => {
    const fullTimeString = `${date} (${dayOfWeek}) ${time}`;
    console.log('✅ User selected time:', fullTimeString);
    onSelectTime(fullTimeString);
    setIsOpen(false);
  };

  if (!hasAvailability) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-amber-800 mb-1">No pickup times available</p>
            <p className="text-xs text-amber-700">The vendor hasn't set pickup availability for this product yet. Contact vendor directly.</p>
          </div>
        </div>
      </div>
    );
  }

  if (slotsWithoutDates.length > 0 && sortedDates.length === 0) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-red-800 mb-1">❌ Invalid availability data</p>
            <p className="text-xs text-red-700 mb-2">
              The vendor's availability schedule is missing date information. 
              Found {slotsWithoutDates.length} slot(s) with only day names but no actual dates (e.g., "Monday" instead of "2025-01-15").
            </p>
            <p className="text-xs text-red-700 font-semibold">
              🔧 Vendor action required: Please re-configure availability using the calendar date selector.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (sortedDates.length === 0) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-amber-800 mb-1">No future pickup times available</p>
            <p className="text-xs text-amber-700">
              {pastDateSlots.length > 0 
                ? `All ${pastDateSlots.length} available pickup date(s) were in the past. Please contact the vendor for updated availability.`
                : 'No valid pickup dates found. Please contact the vendor.'
              }
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          type="button" 
          variant="outline" 
          className={`w-full justify-start ${!selectedTime ? 'border-red-300 bg-red-50' : 'border-green-300 bg-green-50'}`}
        >
          <Calendar className="w-4 h-4 mr-2" />
          {selectedTime || "Select pickup time *"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Select Pickup Time for {item.name}</DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          {/* Product Info */}
          <div className="flex items-center gap-3 mb-6 p-3 bg-gray-50 rounded-lg">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.name}
                className="w-16 h-16 rounded object-cover"
              />
            ) : (
              <div className="w-16 h-16 bg-gray-200 rounded flex items-center justify-center">
                <Package className="w-8 h-8 text-gray-400" />
              </div>
            )}
            <div>
              <p className="font-semibold text-gray-900">{item.name}</p>
              <p className="text-sm text-gray-600">{item.vendor_name}</p>
              <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
            <p className="text-sm font-medium text-blue-900 mb-1">📅 Available Pickup Dates</p>
            <p className="text-xs text-blue-700">
              Choose a date and 30-minute time window for pickup
            </p>
          </div>

          {/* Warning for slots without dates only */}
          {slotsWithoutDates.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-amber-700">
                  <p>⚠️ {slotsWithoutDates.length} time slot(s) couldn't be displayed because they're missing date information.</p>
                </div>
              </div>
            </div>
          )}

          {/* Calendar Grid - Grouped by Date */}
          <div className="space-y-4">
            {sortedDates.map(({ date, dayOfWeek, times }) => {
              // Format the date nicely
              const dateObj = new Date(date + 'T00:00:00');
              const isValidDate = !isNaN(dateObj.getTime());
              
              if (!isValidDate) {
                console.error('❌ Invalid date:', date);
                return null;
              }
              
              const formattedDate = dateObj.toLocaleDateString('en-US', { 
                weekday: 'long', 
                month: 'long', 
                day: 'numeric',
                year: 'numeric'
              });

              return (
                <div key={date} className="border rounded-lg overflow-hidden shadow-sm">
                  <div className="bg-gradient-to-r from-green-50 to-blue-50 px-4 py-3 border-b flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="font-semibold text-gray-900">{formattedDate}</p>
                      <p className="text-xs text-gray-600">Choose a 30-minute pickup window</p>
                    </div>
                  </div>
                  <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {times.map((time, idx) => {
                      const fullTimeString = `${date} (${dayOfWeek}) ${time}`;
                      const isSelected = selectedTime === fullTimeString;
                      
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectTime(date, dayOfWeek, time)}
                          className={`p-3 rounded-lg border-2 transition-all hover:scale-105 flex flex-col items-center justify-center ${
                            isSelected
                              ? 'border-green-600 bg-green-100 shadow-md'
                              : 'border-gray-200 hover:border-green-300 bg-white hover:shadow'
                          }`}
                        >
                          <Clock className={`w-4 h-4 mb-1 ${
                            isSelected ? 'text-green-600' : 'text-gray-600'
                          }`} />
                          <p className={`text-xs font-medium text-center ${
                            isSelected ? 'text-green-900' : 'text-gray-900'
                          }`}>
                            {time}
                          </p>
                          {isSelected && (
                            <Badge className="mt-1.5 text-[10px] h-4 px-1.5 bg-green-600">
                              ✓ Selected
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
