import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { formatCurrencyExact } from "@/shared/types/customer";
import {
  calculateInvoiceTotals,
  calculateLineItemTotal,
  type InvoiceLineItemFormData,
} from "@/shared/types/invoice";
import { DecimalDraftInput } from "@/shared/components/ui/DecimalDraftInput";
import type { ServiceItem } from "@/shared/types/service-item";
import {
  adminFormInputClass,
  adminFormLabelClass,
  adminLineItemGridClass,
  adminLineItemShellClass,
} from "@/shared/lib/admin-density";

const CUSTOM_SERVICE_ITEM_ID = "";

type InvoiceLineItemsEditorProps = {
  lineItems: InvoiceLineItemFormData[];
  serviceItems: ServiceItem[];
  taxRate: number;
  onChange: (lineItems: InvoiceLineItemFormData[]) => void;
};

const emptyLineItem: InvoiceLineItemFormData = {
  name: "",
  description: "",
  quantity: 1,
  unitPrice: 0,
  taxable: true,
};

export function InvoiceLineItemsEditor({
  lineItems,
  serviceItems,
  taxRate,
  onChange,
}: InvoiceLineItemsEditorProps) {
  /* Each row's controls need their own ids: the labels sat as siblings with no
     htmlFor at all, so every money field announced as an unlabelled edit box.
     Rows are mapped, so the id has to carry the index as well. */
  const uid = useId();
  const [items, setItems] = useState<InvoiceLineItemFormData[]>(
    lineItems.length > 0 ? lineItems : [{ ...emptyLineItem }],
  );

  function updateItems(nextItems: InvoiceLineItemFormData[]) {
    setItems(nextItems);
    onChange(nextItems);
  }

  function handleServiceItemChange(index: number, serviceItemId: string) {
    const nextItems = items.map((item, i) => {
      if (i !== index) return item;

      if (!serviceItemId) {
        return {
          ...item,
          serviceItemId: undefined,
        };
      }

      const serviceItem = serviceItems.find(
        (candidate) => candidate.id === serviceItemId,
      );

      if (!serviceItem) {
        return item;
      }

      return {
        ...item,
        serviceItemId: serviceItem.id,
        name: serviceItem.name,
        description: serviceItem.description ?? "",
        unitPrice: serviceItem.unitPrice,
        taxable: serviceItem.taxable,
      };
    });

    updateItems(nextItems);
  }

  function handleItemChange(
    index: number,
    field: keyof InvoiceLineItemFormData,
    value: string | boolean,
  ) {
    const nextItems = items.map((item, i) => {
      if (i !== index) return item;

      if (field === "name" || field === "description") {
        return { ...item, [field]: String(value) };
      }

      if (field === "taxable") {
        return { ...item, taxable: Boolean(value) };
      }

      // A quantity may be part of one: 1.5 hours of labor, half a roll of
      // tape. The database keeps two decimals (numeric(10, 2)); so does this.
      const numericValue =
        field === "quantity"
          ? Math.round(parseFloat(String(value)) * 100) / 100
          : parseFloat(String(value));
      return {
        ...item,
        [field]: Number.isNaN(numericValue) ? 0 : numericValue,
      };
    });

    updateItems(nextItems);
  }

  function handleAddItem() {
    updateItems([...items, { ...emptyLineItem }]);
  }

  function handleRemoveItem(index: number) {
    if (items.length === 1) {
      updateItems([{ ...emptyLineItem }]);
      return;
    }

    updateItems(items.filter((_, i) => i !== index));
  }

  const totals = calculateInvoiceTotals(items, taxRate);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Line items
        </h3>
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      <div className="space-y-1.5">
        {items.map((item, index) => {
          const lineTotal = calculateLineItemTotal(item.quantity, item.unitPrice);
          const selectedServiceId = item.serviceItemId ?? CUSTOM_SERVICE_ITEM_ID;
          const isCustomLineItem = selectedServiceId === CUSTOM_SERVICE_ITEM_ID;

          return (
            <div key={index} className={adminLineItemShellClass}>
              <div className="mb-1.5 flex items-end gap-1.5">
                <div className="min-w-0 flex-1">
                  <label className={adminFormLabelClass} htmlFor={`${uid}-${index}-price-book`}>Price book</label>
                  <select
                    id={`${uid}-${index}-price-book`}
                    value={selectedServiceId}
                    onChange={(e) =>
                      handleServiceItemChange(index, e.target.value)
                    }
                    className={adminFormInputClass}
                  >
                    <option value={CUSTOM_SERVICE_ITEM_ID}>Custom</option>
                    {serviceItems.map((serviceItem) => (
                      <option key={serviceItem.id} value={serviceItem.id}>
                        {serviceItem.name} · {formatCurrencyExact(serviceItem.unitPrice)}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(index)}
                  className="mb-0.5 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white hover:text-red-600"
                  aria-label={`Remove line ${index + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className={`${adminLineItemGridClass} sm:items-end`}>
                {isCustomLineItem ? (
                  <div className="sm:col-span-6">
                    <label className={adminFormLabelClass} htmlFor={`${uid}-${index}-name`}>Name</label>
                    <input
                    id={`${uid}-${index}-name`}
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        handleItemChange(index, "name", e.target.value)
                      }
                      placeholder="Line name"
                      className={adminFormInputClass}
                      required
                    />
                  </div>
                ) : null}
                <div className={isCustomLineItem ? "sm:col-span-6" : "sm:col-span-12"}>
                  <label className={adminFormLabelClass} htmlFor={`${uid}-${index}-desc`}>Description</label>
                  <input
                    id={`${uid}-${index}-desc`}
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      handleItemChange(index, "description", e.target.value)
                    }
                    placeholder="Optional"
                    className={adminFormInputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={adminFormLabelClass} htmlFor={`${uid}-${index}-qty`}>Qty</label>
                  <DecimalDraftInput
                    id={`${uid}-${index}-qty`}
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onValueChange={(text) => handleItemChange(index, "quantity", text)}
                    className={adminFormInputClass}
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className={adminFormLabelClass} htmlFor={`${uid}-${index}-unit`}>Price each</label>
                  <DecimalDraftInput
                    id={`${uid}-${index}-unit`}
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onValueChange={(text) => handleItemChange(index, "unitPrice", text)}
                    className={adminFormInputClass}
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <span className={`${adminFormLabelClass} block`}>Total</span>
                  <div className="flex min-h-11 items-center rounded-md border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-900">
                    {formatCurrencyExact(lineTotal)}
                  </div>
                </div>
                <div className="flex min-h-11 items-center sm:col-span-4">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={item.taxable}
                      onChange={(e) =>
                        handleItemChange(index, "taxable", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-altair-border-strong text-altair-graphite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-altair-ink-on-paper focus-visible:ring-offset-2"
                    />
                    Tax
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1 rounded-md border border-slate-200 bg-white px-2.5 py-2">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Subtotal</span>
          <span>{formatCurrencyExact(totals.subtotal)}</span>
        </div>
        {taxRate > 0 ? (
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>Tax ({taxRate}%)</span>
            <span>{formatCurrencyExact(totals.taxAmount)}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-sm font-bold text-slate-900">
          <span>Total</span>
          <span>{formatCurrencyExact(totals.total)}</span>
        </div>
      </div>
    </div>
  );
}
