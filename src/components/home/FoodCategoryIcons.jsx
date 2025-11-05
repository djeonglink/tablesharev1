import React from "react";
import { motion } from "framer-motion";
import { 
  Apple, 
  Egg, 
  Milk, 
  CakeSlice, 
  Wine,
  Leaf,
  Cookie,
  Salad,
  Nut,
  Droplet
} from "lucide-react";

const categories = [
  { name: "Produce", value: "produce", icon: Apple, color: "from-green-500 to-emerald-600" },
  { name: "Honey", value: "honey", icon: Droplet, color: "from-amber-500 to-yellow-600" },
  { name: "Pecans", value: "pecans", icon: Nut, color: "from-orange-500 to-amber-600" },
  { name: "Eggs", value: "eggs", icon: Egg, color: "from-yellow-400 to-orange-500" },
  { name: "Dairy", value: "dairy", icon: Milk, color: "from-blue-400 to-cyan-500" },
  { name: "Baked Goods", value: "baked_goods", icon: CakeSlice, color: "from-pink-500 to-rose-600" },
  { name: "Preserves", value: "preserves", icon: Wine, color: "from-red-500 to-pink-600" },
  { name: "Sauerkraut", value: "sauerkraut", icon: Leaf, color: "from-lime-500 to-green-600" },
  { name: "Kombucha", value: "kombucha", icon: Salad, color: "from-teal-500 to-emerald-600" },
  { name: "Peanut Butter", value: "peanut_butter", icon: Cookie, color: "from-amber-600 to-orange-700" },
];

export default function FoodCategoryIcons({ selectedCategory, onSelectCategory }) {
  return (
    <div className="w-full overflow-hidden py-8">
      <div className="max-w-7xl mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-center mb-6"
        >
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            What are you looking for?
          </h3>
          <p className="text-sm text-gray-500">Tap a category to filter products</p>
        </motion.div>

        <div className="relative">
          {/* Gradient overlays for scroll indication */}
          <div className="absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none" />
          
          {/* Scrollable container */}
          <div className="flex gap-4 overflow-x-auto pb-4 px-2 scrollbar-hide snap-x snap-mandatory">
            {categories.map((category, index) => {
              const isSelected = selectedCategory === category.value;
              return (
                <motion.div
                  key={category.value}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className="flex-shrink-0 snap-center"
                >
                  <button
                    onClick={() => onSelectCategory(category.value)}
                    className="group cursor-pointer focus:outline-none"
                  >
                    <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${category.color} 
                      shadow-lg hover:shadow-xl transition-all duration-300 
                      flex items-center justify-center mb-2
                      group-hover:scale-110 group-hover:-translate-y-1
                      ${isSelected ? 'ring-4 ring-green-400 scale-105 -translate-y-1' : ''}`}
                    >
                      <category.icon className="w-10 h-10 text-white" strokeWidth={2} />
                    </div>
                    <p className={`text-xs font-medium text-center px-1 leading-tight transition-colors ${
                      isSelected ? 'text-green-700 font-semibold' : 'text-gray-700'
                    }`}>
                      {category.name}
                    </p>
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}