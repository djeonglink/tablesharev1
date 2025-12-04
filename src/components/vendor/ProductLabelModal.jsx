import React, { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Printer, X } from "lucide-react";

export default function ProductLabelModal({ product, vendor, onClose }) {
  const [labelData, setLabelData] = useState({
    netAmount: "",
    netAmountMetric: "",
    ingredients: "",
    lotNumber: new Date().toISOString().split('T')[0].replace(/-/g, ''),
    allergens: ""
  });
  
  const labelRef = useRef(null);

  const handlePrint = () => {
    const printContent = labelRef.current;
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Product Label - ${product.name}</title>
          <style>
            @media print {
              @page {
                size: 4in 6in;
                margin: 0.25in;
              }
            }
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
              font-size: 12px;
              line-height: 1.4;
            }
            .label-container {
              border: 2px solid #000;
              padding: 16px;
              max-width: 3.5in;
              position: relative;
            }
            .label-logo {
              position: absolute;
              top: 8px;
              right: 8px;
              width: 40px;
              height: 40px;
            }
            .label-logo img {
              width: 100%;
              height: 100%;
              object-fit: contain;
            }
            .product-name {
              font-size: 18px;
              font-weight: bold;
              margin-bottom: 12px;
              text-align: center;
              border-bottom: 1px solid #000;
              padding-bottom: 8px;
            }
            .section {
              margin-bottom: 10px;
            }
            .section-title {
              font-weight: bold;
              margin-bottom: 2px;
            }
            .producer-info {
              margin-bottom: 12px;
            }
            .disclaimer {
              margin-top: 16px;
              padding: 10px;
              border: 1px solid #000;
              background-color: #f5f5f5;
              font-size: 10px;
              font-style: italic;
            }
            .allergen-warning {
              margin-top: 10px;
              padding: 8px;
              border: 2px solid #000;
              font-weight: bold;
              font-size: 11px;
            }
            .lot-number {
              margin-top: 12px;
              font-size: 10px;
              text-align: right;
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const producerAddress = `${vendor.address}, ${vendor.city}, ${vendor.state} ${vendor.zipcode}`;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-green-600" />
            Create Product Label
          </DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-6 mt-4">
          {/* Form Section */}
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
              <p className="font-medium mb-1">Tennessee Cottage Food Labeling Requirements</p>
              <p className="text-xs text-blue-800">
                Fill in the details below to generate a compliant food label.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Net Amount (U.S. Units) *</Label>
              <Input
                value={labelData.netAmount}
                onChange={(e) => setLabelData({ ...labelData, netAmount: e.target.value })}
                placeholder="e.g., 16 oz, 1 lb, 12 fl oz"
              />
            </div>

            <div className="space-y-2">
              <Label>Net Amount (Metric Units) *</Label>
              <Input
                value={labelData.netAmountMetric}
                onChange={(e) => setLabelData({ ...labelData, netAmountMetric: e.target.value })}
                placeholder="e.g., 454g, 355mL"
              />
            </div>

            <div className="space-y-2">
              <Label>Ingredients (in descending order by weight) *</Label>
              <Textarea
                value={labelData.ingredients}
                onChange={(e) => setLabelData({ ...labelData, ingredients: e.target.value })}
                placeholder="e.g., Sugar, All-Purpose Flour, Butter, Eggs, Vanilla Extract, Salt"
                rows={3}
              />
              <p className="text-xs text-gray-500">
                List all ingredients separated by commas, starting with the most prevalent
              </p>
            </div>

            <div className="space-y-2">
              <Label>Lot Number / Date</Label>
              <Input
                value={labelData.lotNumber}
                onChange={(e) => setLabelData({ ...labelData, lotNumber: e.target.value })}
                placeholder="e.g., 20241129 or LOT-001"
              />
              <p className="text-xs text-gray-500">
                For traceability purposes
              </p>
            </div>

            <div className="space-y-2">
              <Label>Allergens (Recommended)</Label>
              <Input
                value={labelData.allergens}
                onChange={(e) => setLabelData({ ...labelData, allergens: e.target.value })}
                placeholder="e.g., Contains: Wheat, Milk, Eggs, Tree Nuts"
              />
              <p className="text-xs text-gray-500">
                Common allergens: Milk, Eggs, Fish, Shellfish, Tree Nuts, Peanuts, Wheat, Soybeans
              </p>
            </div>
          </div>

          {/* Preview Section */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-3">Label Preview</p>
            <div 
              ref={labelRef}
              className="border-2 border-gray-800 p-4 bg-white rounded shadow-sm"
              style={{ fontSize: '12px', lineHeight: '1.4' }}
            >
              <div className="label-container relative">
                <div className="label-logo absolute top-2 right-2 w-10 h-10">
                  <img 
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68f907da95ebc5102182647c/a9d580d66_image01.png"
                    alt="TableShare"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="product-name text-lg font-bold text-center border-b border-gray-800 pb-2 mb-3 pr-12">
                  {product.name}
                </div>

                <div className="producer-info mb-3">
                  <div className="section-title font-bold">Producer:</div>
                  <div>{vendor.name}</div>
                  <div>{producerAddress}</div>
                </div>

                <div className="section mb-2">
                  <span className="section-title font-bold">Net Weight: </span>
                  <span>
                    {labelData.netAmount || "[U.S. Amount]"} ({labelData.netAmountMetric || "[Metric Amount]"})
                  </span>
                </div>

                <div className="section mb-3">
                  <div className="section-title font-bold">Ingredients:</div>
                  <div>{labelData.ingredients || "[List ingredients in descending order by weight]"}</div>
                </div>

                {labelData.allergens && (
                  <div className="allergen-warning border-2 border-gray-800 p-2 font-bold text-sm mb-3">
                    ⚠️ {labelData.allergens}
                  </div>
                )}

                <div className="disclaimer border border-gray-800 bg-gray-100 p-2 text-xs italic">
                  This product was produced at a private residence that is exempt from state licensing and inspection. This product may contain allergens.
                </div>

                <div className="lot-number text-xs text-right mt-3">
                  Lot: {labelData.lotNumber}
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                onClick={handlePrint}
                disabled={!labelData.netAmount || !labelData.netAmountMetric || !labelData.ingredients}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                <Printer className="w-4 h-4 mr-2" />
                Print Label
              </Button>
              <Button variant="outline" onClick={onClose}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>

            {(!labelData.netAmount || !labelData.netAmountMetric || !labelData.ingredients) && (
              <p className="text-xs text-amber-600 mt-2">
                * Fill in all required fields to enable printing
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}