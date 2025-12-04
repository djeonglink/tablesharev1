import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, X, ChevronLeft, ChevronRight, Plus } from "lucide-react";

const TIME_SLOTS = [
  "6am-7am", "7am-8am", "8am-9am", "9am-10am", "10am-11am", "11am-12pm",
  "12pm-1pm", "1pm-2pm", "2pm-3pm", "3pm-4pm", "4pm-5pm", "5pm-6pm",
  "6pm-7pm", "7pm-8pm", "8pm-9pm"
];

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function AvailabilityScheduler({ schedule = [], onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState(schedule);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [currentDate, setCurrentDate] = useState(today);
  const [selectedDates, setSelectedDates] = useState([]);
  const [showTimeSelection, setShowTimeSelection] = useState(false);
  const [selectedTimes, setSelectedTimes] = useState([]);
  const [editingDate, setEditingDate] = useState(null);

  useEffect(() => {
    console.log('AvailabilityScheduler - prop schedule changed:', schedule);
    // Filter out past dates from schedule
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const filteredSchedule = schedule.filter(slot => {
      if (!slot.date) return false;
      const slotDate = new Date(slot.date + 'T00:00:00');
      return !isNaN(slotDate.getTime()) && slotDate >= today;
    });
    
    setSelectedSlots(filteredSchedule);
  }, [schedule]);

  // Get days in month, but only show days starting from today
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Determine first day to show
    let firstDay, startingDayOfWeek;
    
    if (year === today.getFullYear() && month === today.getMonth()) {
      // Current month - start from today
      firstDay = today.getDate();
      const firstDayDate = new Date(year, month, firstDay);
      startingDayOfWeek = firstDayDate.getDay();
    } else {
      // Future month - start from day 1
      firstDay = 1;
      const firstDayDate = new Date(year, month, 1);
      startingDayOfWeek = firstDayDate.getDay();
    }
    
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    return { daysInMonth, startingDayOfWeek, year, month, firstDay };
  };

  const { daysInMonth, startingDayOfWeek, year, month, firstDay } = getDaysInMonth(currentDate);

  // Check if a date is in the past
  const isPastDate = (day) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(year, month, day);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate < today;
  };

  // Get existing slots for a specific date
  const getSlotsForDate = (day) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return selectedSlots.filter(s => s.date === dateStr);
  };

  // Navigate months - prevent going to past months
  const previousMonth = () => {
    const newDate = new Date(year, month - 1, 1);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Don't go to months before current month
    if (newDate.getFullYear() < today.getFullYear() || 
        (newDate.getFullYear() === today.getFullYear() && newDate.getMonth() < today.getMonth())) {
      return;
    }
    
    setCurrentDate(newDate);
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const toggleDate = (day) => {
    if (isPastDate(day)) {
      return;
    }

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayOfWeek = new Date(year, month, day).toLocaleDateString('en-US', { weekday: 'long' });
    
    console.log('toggleDate - Creating date object:', { dateStr, dayOfWeek, day, month: month + 1, year });
    
    const existingSlots = getSlotsForDate(day);
    if (existingSlots.length > 0) {
      console.log('Editing existing date with slots:', existingSlots);
      setEditingDate({ dateStr, dayOfWeek, day, month: month + 1, year });
      setSelectedDates([{ dateStr, dayOfWeek, day, month: month + 1, year }]);
      setSelectedTimes(existingSlots.map(s => s.time_range));
      setShowTimeSelection(true);
      return;
    }
    
    if (selectedDates.some(d => d.dateStr === dateStr)) {
      setSelectedDates(selectedDates.filter(d => d.dateStr !== dateStr));
    } else {
      const newDate = { dateStr, dayOfWeek, day, month: month + 1, year };
      console.log('Adding date to selection:', newDate);
      setSelectedDates([...selectedDates, newDate]);
    }
  };

  const isDateSelected = (day) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return selectedDates.some(d => d.dateStr === dateStr);
  };

  const hasExistingSlots = (day) => {
    return getSlotsForDate(day).length > 0;
  };

  const proceedToTimeSelection = () => {
    if (selectedDates.length === 0) {
      alert("Please select at least one date");
      return;
    }
    console.log('Proceeding to time selection with dates:', selectedDates);
    setShowTimeSelection(true);
  };

  const toggleTime = (time) => {
    if (selectedTimes.includes(time)) {
      setSelectedTimes(selectedTimes.filter(t => t !== time));
    } else {
      setSelectedTimes([...selectedTimes, time]);
    }
  };

  const applyTimesToDates = () => {
    if (selectedTimes.length === 0) {
      alert("Please select at least one time slot");
      return;
    }

    console.log('=== applyTimesToDates START ===');
    console.log('selectedDates:', selectedDates);
    console.log('selectedTimes:', selectedTimes);

    let updatedSlots = [...selectedSlots];
    
    // If editing, remove old slots for these dates
    if (editingDate) {
      console.log('Editing mode - removing old slots for dates:', selectedDates.map(d => d.dateStr));
      selectedDates.forEach(date => {
        updatedSlots = updatedSlots.filter(s => s.date !== date.dateStr);
      });
      console.log('After removing old slots:', updatedSlots);
    }

    // Create new slots
    const newSlots = [];
    selectedDates.forEach(date => {
      console.log('Processing date:', date);
      selectedTimes.forEach(time => {
        const newSlot = {
          date: date.dateStr,           // CRITICAL: This is the YYYY-MM-DD format
          day: date.dayOfWeek,          // This is the day name like "Monday"
          time_range: time              // This is like "9am-10am"
        };
        console.log('Created new slot:', newSlot);
        newSlots.push(newSlot);
      });
    });

    console.log('All newSlots created:', newSlots);

    // Add new slots (avoid duplicates)
    newSlots.forEach(newSlot => {
      const exists = updatedSlots.some(
        s => s.date === newSlot.date && s.time_range === newSlot.time_range
      );
      if (!exists) {
        updatedSlots.push(newSlot);
      } else {
        console.log('Skipping duplicate slot:', newSlot);
      }
    });

    console.log('Final updatedSlots before saving:', updatedSlots);
    console.log('=== applyTimesToDates END ===');
    
    setSelectedSlots(updatedSlots);
    onChange(updatedSlots);
    
    // Reset state
    setSelectedDates([]);
    setSelectedTimes([]);
    setShowTimeSelection(false);
    setEditingDate(null);
  };

  const backToDateSelection = () => {
    setShowTimeSelection(false);
    setSelectedTimes([]);
    setEditingDate(null);
  };

  const removeSlotsForDate = (dateStr) => {
    console.log('Removing all slots for date:', dateStr);
    const updatedSlots = selectedSlots.filter(s => s.date !== dateStr);
    console.log('After removal:', updatedSlots);
    setSelectedSlots(updatedSlots);
    onChange(updatedSlots);
  };

  const handleSave = () => {
    console.log('=== SAVING AVAILABILITY ===');
    console.log('selectedSlots being saved:', selectedSlots);
    console.log('Number of slots:', selectedSlots.length);
    selectedSlots.forEach((slot, idx) => {
      console.log(`Slot ${idx}:`, slot);
    });
    onChange(selectedSlots);
    setIsOpen(false);
  };

  const handleClear = () => {
    console.log('Clearing all slots');
    setSelectedSlots([]);
    onChange([]);
  };

  // Generate calendar grid - only show days from firstDay onwards
  const calendarDays = [];
  
  // Add empty cells for days before firstDay
  for (let i = 0; i < startingDayOfWeek; i++) {
    calendarDays.push(null);
  }
  
  // Add actual days starting from firstDay
  for (let day = firstDay; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  // Group slots by date for summary
  const slotsByDate = selectedSlots.reduce((acc, slot) => {
    console.log('Processing slot for summary:', slot);
    if (!slot.date) {
      console.warn('Slot missing date field!', slot);
      return acc;
    }
    if (!acc[slot.date]) {
      acc[slot.date] = [];
    }
    acc[slot.date].push(slot);
    return acc;
  }, {});

  console.log('slotsByDate summary:', slotsByDate);

  // Check if we can go to previous month
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const canGoPrevious = year > todayDate.getFullYear() || 
                        (year === todayDate.getFullYear() && month > todayDate.getMonth());

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-start">
          <Calendar className="w-4 h-4 mr-2" />
          {schedule.length > 0 
            ? `${schedule.length} time slot${schedule.length > 1 ? 's' : ''} selected`
            : "Set pickup availability"
          }
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Set Pickup Availability Schedule</DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          {!showTimeSelection ? (
            <div>
              <p className="text-sm text-gray-600 mb-4">
                {editingDate ? 'Editing availability' : 'Select dates to add availability. Click existing dates to edit them.'}
              </p>

              <div className="flex flex-wrap gap-4 mb-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-600 rounded"></div>
                  <span className="text-gray-600">Selected for new availability</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-blue-100 border-2 border-blue-500 rounded"></div>
                  <span className="text-gray-600">Has existing availability (click to edit)</span>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={previousMonth}
                  disabled={!canGoPrevious}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <h3 className="text-lg font-semibold">
                  {MONTHS[month]} {year}
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={nextMonth}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              <div className="border rounded-lg overflow-hidden mb-4">
                <div className="grid grid-cols-7 bg-gray-50 border-b">
                  {DAYS_OF_WEEK.map(day => (
                    <div key={day} className="p-2 text-center text-xs font-medium text-gray-600">
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7">
                  {calendarDays.map((day, index) => {
                    const slots = day ? getSlotsForDate(day) : [];
                    const hasSlots = slots.length > 0;
                    const isSelected = day ? isDateSelected(day) : false;
                    const isPast = day ? isPastDate(day) : false;
                    
                    return (
                      <div
                        key={index}
                        className="aspect-square border-r border-b last:border-r-0"
                      >
                        {day && (
                          <button
                            type="button"
                            onClick={() => toggleDate(day)}
                            disabled={isPast}
                            className={`w-full h-full p-1 text-sm transition-colors relative ${
                              isPast
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                : isSelected
                                ? 'bg-green-600 text-white font-bold hover:bg-green-700'
                                : hasSlots
                                ? 'bg-blue-50 border-2 border-blue-500 text-blue-900 font-semibold hover:bg-blue-100'
                                : 'text-gray-700 hover:bg-green-50'
                            }`}
                          >
                            <div className="flex flex-col items-center justify-center h-full">
                              <span>{day}</span>
                              {hasSlots && (
                                <div className="flex flex-wrap justify-center gap-0.5 mt-1">
                                  {slots.slice(0, 3).map((_, idx) => (
                                    <div key={idx} className="w-1 h-1 bg-blue-500 rounded-full"></div>
                                  ))}
                                  {slots.length > 3 && (
                                    <div className="text-[8px] text-blue-600">+{slots.length - 3}</div>
                                  )}
                                </div>
                              )}
                              {isSelected && (
                                <div className="text-xs mt-0.5">✓</div>
                              )}
                            </div>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedDates.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                  <p className="text-sm font-medium text-green-900 mb-2">
                    Selected Dates ({selectedDates.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedDates.map((date, idx) => (
                      <Badge key={idx} className="bg-green-600 text-white">
                        {date.dateStr} ({date.dayOfWeek})
                        <button
                          type="button"
                          onClick={() => setSelectedDates(selectedDates.filter((_, i) => i !== idx))}
                          className="ml-1.5 hover:bg-green-700 rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <Button
                type="button"
                onClick={proceedToTimeSelection}
                disabled={selectedDates.length === 0}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                {editingDate ? 'Edit Time Slots' : 'Add Time Slots'} →
              </Button>

              {Object.keys(slotsByDate).length > 0 && (
                <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-gray-900">
                      📅 Scheduled Availability ({Object.keys(slotsByDate).length} dates)
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClear}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7 px-2"
                    >
                      Clear All
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Object.entries(slotsByDate).sort().map(([date, slots]) => {
                      // Parse date carefully
                      const dateObj = new Date(date + 'T00:00:00');
                      const isValidDate = !isNaN(dateObj.getTime());
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const isDatePast = isValidDate && dateObj < today;
                      
                      return (
                        <div key={date} className={`flex items-start justify-between p-2 rounded border ${
                          isDatePast ? 'bg-gray-100 border-gray-300' : 'bg-white'
                        }`}>
                          <div className="flex-1">
                            <p className={`text-sm font-medium mb-1 ${
                              isDatePast ? 'text-gray-500' : 'text-gray-900'
                            }`}>
                              {isValidDate 
                                ? dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
                                : `Invalid Date: ${date}`
                              }
                              {isDatePast && (
                                <span className="ml-2 text-xs text-gray-500">(Past)</span>
                              )}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {slots.map((slot, idx) => (
                                <Badge key={idx} variant="outline" className={`text-xs ${
                                  isDatePast 
                                    ? 'bg-gray-50 text-gray-500 border-gray-300'
                                    : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}>
                                  {slot.time_range}
                                </Badge>
                              ))}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeSlotsForDate(date)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7 px-2 ml-2"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-600 mb-4">
                {editingDate ? 'Edit' : 'Select'} time slots for the {selectedDates.length} date{selectedDates.length > 1 ? 's' : ''} you chose
              </p>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p className="text-sm font-medium text-blue-900 mb-2">
                  Scheduling for:
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedDates.map((date, idx) => (
                    <Badge key={idx} variant="outline" className="bg-white text-blue-900 border-blue-300">
                      {date.dateStr} ({date.dayOfWeek})
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-6">
                {TIME_SLOTS.map(time => {
                  const isSelected = selectedTimes.includes(time);
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => toggleTime(time)}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-all hover:scale-105 ${
                        isSelected
                          ? 'bg-green-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-700 hover:bg-green-50 border border-gray-300'
                      }`}
                    >
                      {isSelected && <span className="mr-1">✓</span>}
                      {time}
                    </button>
                  );
                })}
              </div>

              {selectedTimes.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                  <p className="text-sm font-medium text-green-900 mb-2">
                    {editingDate ? 'Updated' : 'Will apply'} to all {selectedDates.length} selected date{selectedDates.length > 1 ? 's' : ''}
                  </p>
                  <div className="text-xs text-green-700">
                    {selectedTimes.length} time slot{selectedTimes.length > 1 ? 's' : ''} × {selectedDates.length} date{selectedDates.length > 1 ? 's' : ''} = {selectedTimes.length * selectedDates.length} total availability slots
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={backToDateSelection}
                  className="flex-1"
                >
                  ← Back to Calendar
                </Button>
                <Button
                  type="button"
                  onClick={applyTimesToDates}
                  disabled={selectedTimes.length === 0}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {editingDate ? 'Update Availability' : 'Apply to Dates'}
                </Button>
              </div>
            </div>
          )}

          {!showTimeSelection && (
            <div className="flex gap-3 mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                Save Availability ({selectedSlots.length} slots)
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}