export const REPORT_TYPES = {
  gr: {
    key: "gr",
    title: "Material Receipt",
    reportTitle: "Material Receipt Report",
    // description: "View and analyze all goods receipts into the warehouse.",
    icon: "Package",
    pills: [
      { type: "Track", label: "Incoming materials", icon: "Package" },
      { type: "Analyze", label: "Supplier & PO wise", icon: "TrendingUp" },
      { type: "Export", label: "Multiple formats", icon: "Download" },
    ],
    apiPath: "/warehouse/reports/goods-receipts",
    pdfPath: "/warehouse/reports/goods-receipts.pdf",
    categories: [
      {
        id: "header",
        label: "Header Fields",
        fields: [
          { key: "gr_no", label: "GR No.", default: true },
          { key: "gr_date", label: "Posting Date", default: true, type: "date" },
          { key: "po_no", label: "PO No.", default: true },
          { key: "po_date", label: "PO Date", default: true, type: "date" },
          { key: "reference_no", label: "Reference / Challan No." },
        ],
      },
      {
        id: "material",
        label: "Material Fields",
        fields: [
          { key: "line_no", label: "Line / Item No.", default: true, align: "center" },
          { key: "material_code", label: "Material Code", default: true, mono: true },
          { key: "material_name", label: "Material Description" },
          { key: "material_description", label: "Detailed Description", default: true },
          { key: "batch_no", label: "Batch No.", default: true, mono: true },
          { key: "quantity", label: "Quantity", default: true, align: "right", type: "number" },
          { key: "uom", label: "UOM", default: true, align: "center" },
          { key: "manufacturing_date", label: "Mfg Date", type: "date" },
          { key: "shelf_life_days", label: "Material Expiry (Days)", align: "right" },
        ],
      },
      {
        id: "supplier",
        label: "Supplier Fields",
        fields: [
          { key: "supplier_code", label: "Supplier Code", mono: true },
          { key: "supplier_name", label: "Supplier", default: true },
        ],
      },
      {
        id: "warehouse",
        label: "Warehouse Fields",
        fields: [
          { key: "plant", label: "Plant" },
          { key: "warehouse", label: "Warehouse", default: true },
          { key: "storage_location", label: "Storage Location" },
          { key: "bin_code", label: "Putaway Bin Code", mono: true },
        ],
      },
      {
        id: "additional",
        label: "Additional Fields",
        fields: [
          { key: "status", label: "Status", default: true, type: "badge" },
          { key: "created_by", label: "Received By" },
          { key: "remarks", label: "Remarks / Notes" },
        ],
      },
    ],
  },
  issued: {
    key: "issued",
    title: "Material Issuance",
    reportTitle: "Material Issuance Report",
    // description: "View and analyze all material issues from the warehouse.",
    icon: "ExternalLink",
    pills: [
      { type: "Track", label: "Outgoing materials", icon: "Package" },
      { type: "Analyze", label: "Department/Order wise", icon: "BarChart3" },
      { type: "Export", label: "Multiple formats", icon: "Download" },
    ],
    apiPath: "/warehouse/reports/issued-reservations",
    pdfPath: "/warehouse/reports/issued-reservations.pdf",
    categories: [
      {
        id: "header",
        label: "Header Fields",
        fields: [
          { key: "reservation_no", label: "Reservation No.", default: true, mono: true },
          { key: "issue_no", label: "Issue Doc No.", mono: true },
          { key: "issue_date", label: "Issued Date", default: true, type: "date" },
          { key: "reservation_date", label: "Reservation Date", type: "date" },
          { key: "movement_code", label: "Movement Type" },
        ],
      },
      {
        id: "material",
        label: "Material Fields",
        fields: [
          { key: "line_no", label: "Line / Item No.", default: true, align: "center" },
          { key: "material_code", label: "Material Code", default: true, mono: true },
          { key: "material_name", label: "Material Description" },
          { key: "material_description", label: "Detailed Description", default: true },
          { key: "batch_no", label: "Batch No.", mono: true },
          { key: "issued_qty", label: "Issued Qty", default: true, align: "right", type: "number" },
          { key: "remaining", label: "Balance Qty", default: true, align: "right", type: "number" },
          { key: "uom", label: "UOM", default: true, align: "center" },
        ],
      },
      {
        id: "supplier",
        label: "Department & Issuer Fields",
        fields: [
          { key: "issued_by", label: "Issued By", default: true },
          { key: "department", label: "Department" },
          { key: "cost_center", label: "Cost Center" },
          { key: "recipient", label: "Recipient" },
        ],
      },
      {
        id: "warehouse",
        label: "Warehouse Fields",
        fields: [
          { key: "plant", label: "Plant" },
          { key: "warehouse", label: "Warehouse" },
          { key: "from_bin", label: "Source Bin", mono: true },
          { key: "to_bin", label: "Destination Bin", mono: true },
        ],
      },
      {
        id: "additional",
        label: "Additional Fields",
        fields: [
          { key: "status", label: "Status", default: true, type: "badge" },
          { key: "remarks", label: "Remarks" },
        ],
      },
    ],
  },
  pi: {
    key: "pi",
    title: "Physical Inventory",
    reportTitle: "Physical Inventory Report",
    // description: "View and analyze physical inventory counts and variances.",
    icon: "ClipboardCheck",
    pills: [
      { type: "Track", label: "Counted materials", icon: "Package" },
      { type: "Analyze", label: "Variance & Accuracy", icon: "BarChart3" },
      { type: "Export", label: "Multiple formats", icon: "Download" },
    ],
    apiPath: "/warehouse/reports/physical-inventory",
    pdfPath: "/warehouse/reports/physical-inventory.pdf",
    defaultKeys: [
      "pi_no",
      "count_date",
      "bin_code",
      "material_code",
      "material_name",
      "batch_no",
      "book_qty",
      "counted_qty",
      "difference_qty",
      "uom",
      "status",
      "verified_by",
    ],
    categories: [
      {
        id: "header",
        label: "Header Fields",
        fields: [
          { key: "pi_no", label: "Document No.", default: true, mono: true },
          { key: "count_date", label: "Count Date", default: true, type: "date" },
          { key: "document_date", label: "Document Date", type: "date" },
          { key: "line_no", label: "Item No.", align: "center" },
        ],
      },
      {
        id: "material",
        label: "Material Fields",
        fields: [
          { key: "material_code", label: "Material Code", default: true, mono: true },
          { key: "material_name", label: "Material Description", default: true },
          { key: "batch_no", label: "SR. No. / Batch No.", default: true, mono: true },
          { key: "book_qty", label: "System Qty", default: true, align: "right", type: "number" },
          { key: "counted_qty", label: "Counted Qty", default: true, align: "right", type: "number" },
          { key: "difference_qty", label: "Variance / Difference", default: true, align: "right", type: "number" },
          { key: "uom", label: "UOM", default: true, align: "center" },
        ],
      },
      {
        id: "warehouse",
        label: "Location & Warehouse Fields",
        fields: [
          { key: "plant", label: "Plant" },
          { key: "warehouse", label: "Warehouse" },
          { key: "storage_location", label: "Storage Location" },
          { key: "bin_code", label: "Bin Code", default: true, mono: true },
        ],
      },
      {
        id: "additional",
        label: "Additional Fields",
        fields: [
          { key: "status", label: "Status", default: true, type: "badge" },
          { key: "counted_by", label: "Counted By" },
          { key: "verified_by", label: "Verified By", default: true },
          { key: "remarks", label: "Remarks" },
        ],
      },
    ],
  },
};

export function getAllFieldsForReport(reportTypeKey) {
  const config = REPORT_TYPES[reportTypeKey];
  if (!config) return [];
  const fields = [];
  const seen = new Set();
  for (const cat of config.categories) {
    for (const f of cat.fields) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        fields.push({ ...f, categoryId: cat.id, categoryLabel: cat.label });
      }
    }
  }
  return fields;
}

export function getDefaultSelectedFields(reportTypeKey) {
  const config = REPORT_TYPES[reportTypeKey];
  if (Array.isArray(config?.defaultKeys) && config.defaultKeys.length > 0) {
    return [...config.defaultKeys];
  }
  const all = getAllFieldsForReport(reportTypeKey);
  return all.filter((f) => f.default).map((f) => f.key);
}
