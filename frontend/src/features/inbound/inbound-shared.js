import {
  formatDate,
  formatQuantityWithUom,
  parseQuantityValue,
} from "@/pages/workspace/workspace-shared";
import { displayLineNo } from "@/lib/utils";
import { calculatePackagingBreakdown } from "@/features/goods-receipts/packaging-utils";

export function buildMaterialLabelQrPayload(material) {
  if (!material) return "";
  if (typeof material === "object") {
    return String(material.material_code ?? material.materialCode ?? "").trim().toUpperCase();
  }
  return String(material).trim().toUpperCase();
}

function formatLabelTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isSerialManagedEntity(entity, options) {
  const code = entity?.material_code || entity?.materialCode;
  const masterMat = options?.materialsMap?.get(code);
  return Boolean(
    entity?.is_serial_managed ||
    entity?.tracking_type === "SERIAL" ||
    entity?.tracking_type === "SERIAL_MANAGED" ||
    entity?.serial_managed ||
    entity?.material?.is_serial_managed ||
    masterMat?.is_serial_managed ||
    masterMat?.tracking_type === "SERIAL",
  );
}

export function getMaxSystemSerialSeq(labels) {
  if (!Array.isArray(labels) || labels.length === 0) return 0;
  let maxSeq = labels.length;
  for (const label of labels) {
    const sn =
      label.serial_number ??
      label.serial_no ??
      (label.qr_payload && typeof label.qr_payload === "object"
        ? label.qr_payload.serial_no
        : null);
    if (sn && typeof sn === "string" && sn.startsWith("SN-")) {
      const numPart = sn.slice(3);
      if (/^\d{1,6}$/.test(numPart)) {
        const num = parseInt(numPart, 10);
        if (num > maxSeq) maxSeq = num;
      }
    }
  }
  return maxSeq;
}

export function buildLabelPrintTarget(item, document, options) {
  const previewMoment = options?.previewMoment ?? new Date().toISOString();
  const documentNo = document?.document_no ?? item.document_no ?? "-";
  const parsedItemQty = parseQuantityValue(item.quantity);
  const parsedOpenQty = parseQuantityValue(item.open_quantity);
  // Prefer open_quantity (QI accepted qty) so partial rejection prints accepted qty only.
  const quantity =
    item.open_quantity != null && item.open_quantity !== "" && parsedOpenQty > 0
      ? item.open_quantity
      : parsedItemQty > 0
        ? item.quantity
        : 1;
  const numQty = parseQuantityValue(quantity);
  const serialNumber = item.serial_number ?? item.serialNumber ?? null;
  const isSerialManaged = Boolean(isSerialManagedEntity(item, options) || serialNumber);

  const baseTarget = {
    documentNo,
    itemId: item.id,
    lineNo: item.external_item_ref ?? String(displayLineNo(item.line_no ?? 1)),
    materialCode: item.material_code,
    materialName: item.material_name,
    batchCode: item.batch_code,
    serialNumber,
    isSerialManaged,
    suNo: item.su_no,
    quantity,
    uom: item.uom,
    poNumber: document?.external_reference_no ?? "-",
    requestedBy: options?.requestedBy ?? "-",
    supplierCode: document?.supplier_code ?? "-",
    supplierName: document?.supplier_name ?? "-",
    grDate: formatDate(
      document?.document_date ?? document?.posting_date ?? null,
    ),
    labelDate: formatDate(previewMoment),
    labelTime: formatLabelTime(previewMoment),
  };

  const buildRichQr = (t) => {
    const lines = [
      `MATERIAL CODE: ${t.materialCode || "-"}`,
      `MATERIAL DESCRIPTION: ${t.materialName || "-"}`,
      `QUANTITY: ${t.quantity ? `${formatQuantityWithUom(t.quantity, t.uom)}` : "-"}`,
      `SUPPLIER: ${t.supplierName !== "-" ? t.supplierName : t.supplierCode || "-"}`,
      `POSTING DATE: ${t.grDate || "-"}`,
    ];
    if (t.serialNumber) {
      lines.push(`SERIAL NO: ${t.serialNumber}`);
    } else if (t.batchCode) {
      lines.push(`BATCH: ${t.batchCode}`);
    }
    if (t.packageRef) {
      lines.push(`PACKAGE: ${t.packageRef}`);
    }
    lines.push(`DATE: ${t.labelDate || "-"}`);
    lines.push(`TIME: ${t.labelTime || "-"}`);
    return lines.join("\n");
  };

  baseTarget.qrPayload = buildRichQr(baseTarget);

  const printMode = options?.printMode ?? options?.copies;
  const isExplicitGroup = printMode === "group";

  // 1. Handle Batch-wise Packaging Breakdown (Pack Type & Unit per Pack) FIRST
  const unitPerPack =
    item.unit_per_pack ||
    item.unitInCase ||
    item.meta_json?.unit_per_pack ||
    options?.unitPerPack;
  const packType =
    item.pack_type ||
    item.packaging_type ||
    item.meta_json?.pack_type ||
    "CASE";
  if (!isExplicitGroup && !isSerialManaged && unitPerPack && parseFloat(unitPerPack) > 0 && numQty > 0) {
    const breakdown = calculatePackagingBreakdown(numQty, unitPerPack);
    if (breakdown.totalCopies > 0) {
      const packageLabels = breakdown.packages.map((pkg) => {
        const pkgTarget = {
          ...baseTarget,
          packType,
          packIndex: pkg.packNumber,
          totalPacks: pkg.totalPacks,
          quantity: pkg.quantity,
          isPartialPack: pkg.isPartial,
          packageRef: `${packType} ${pkg.packNumber} of ${pkg.totalPacks}`,
          serialNumber: null, // Batch-managed items DO NOT have serial numbers
          isSerialManaged: false,
        };
        pkgTarget.qrPayload = buildRichQr(pkgTarget);
        return pkgTarget;
      });

      return {
        ...baseTarget,
        packType,
        totalPacks: breakdown.totalCopies,
        packageLabels,
        packageRef: `${packType} 1 of ${breakdown.totalCopies}`,
        serialNumber: null,
        isSerialManaged: false,
      };
    }
  }

  // 2. Handle STRICT Serial Managed Entity ONLY
  if (isSerialManaged && !isExplicitGroup && !serialNumber && numQty > 1) {
    const totalUnits = Math.max(1, Math.round(numQty));
    const existingLabels = (options?.labels || []).filter(
      (l) => l.document_item_id === item.id || (l.document_no === documentNo && l.material_code === item.material_code)
    );

    let serialLabels = [];
    if (existingLabels.length >= totalUnits) {
      serialLabels = existingLabels.map((lbl) =>
        buildLabelPrintTargetFromLabel(lbl, document, options)
      );
    } else {
      const maxSeq = getMaxSystemSerialSeq(options?.labels);
      const startSeq = maxSeq + 1;

      serialLabels = Array.from({ length: totalUnits }, (_, idx) => {
        const unitIdx = idx + 1;
        const seqNum = startSeq + idx;
        const unitSerialNo = `SN-${String(seqNum).padStart(6, "0")}`;
        const unitTarget = {
          ...baseTarget,
          unitIndex: unitIdx,
          totalUnits,
          quantity: 1,
          serialNumber: unitSerialNo,
        };
        unitTarget.qrPayload = buildRichQr(unitTarget);
        return unitTarget;
      });
    }

    const firstSerial = serialLabels[0]?.serialNumber || `SN-${String(getMaxSystemSerialSeq(options?.labels) + 1).padStart(6, "0")}`;

    return {
      ...baseTarget,
      serialNumber: firstSerial,
      totalUnits,
      serialLabels,
    };
  }

  return baseTarget;
}

export function buildLabelPrintTargetFromLabel(label, document, options) {
  const previewMoment = options?.previewMoment ?? new Date().toISOString();
  const doc =
    document ??
    (options?.goodsReceipts || []).find(
      (g) => g.id === label.document_id || g.document_no === label.document_no,
    ) ??
    null;
  const documentNo = label.document_no ?? doc?.document_no ?? "-";
  const quantity = label.quantity;
  const serialNumber =
    label.serial_number ??
    label.serial_no ??
    label.serialNumber ??
    (label.qr_payload && typeof label.qr_payload === "object" ? label.qr_payload.serial_no : null) ??
    null;

  const supplierCode = label.supplier_code ?? doc?.supplier_code ?? "-";
  const supplierName =
    label.supplier_name ??
    doc?.supplier_name ??
    (supplierCode !== "-" ? supplierCode : "-");
  const rawGrDate =
    label.gr_date ??
    label.document_date ??
    doc?.document_date ??
    doc?.posting_date ??
    doc?.created_at ??
    null;
  const grDate = formatDate(rawGrDate);

  const target = {
    documentNo,
    itemId: label.document_item_id ?? label.id,
    lineNo: label.line_no != null ? String(displayLineNo(label.line_no)) : "-",
    materialCode: label.material_code,
    materialName: label.material_name,
    batchCode: label.batch_code,
    serialNumber,
    isSerialManaged: Boolean(isSerialManagedEntity(label) || serialNumber),
    suNo: label.su_no,
    quantity,
    uom: label.uom,
    poNumber: doc?.external_reference_no ?? label.po_number ?? "-",
    requestedBy: options?.requestedBy ?? "-",
    supplierCode,
    supplierName,
    grDate,
    labelDate: formatDate(previewMoment),
    labelTime: formatLabelTime(previewMoment),
  };

  const lines = [
    `MATERIAL CODE: ${target.materialCode || "-"}`,
    `MATERIAL DESCRIPTION: ${target.materialName || "-"}`,
    `QUANTITY: ${target.quantity ? `${formatQuantityWithUom(target.quantity, target.uom)}` : "-"}`,
    `SUPPLIER: ${target.supplierName !== "-" ? target.supplierName : target.supplierCode || "-"}`,
    `POSTING DATE: ${target.grDate || "-"}`,
  ];
  if (target.serialNumber) {
    lines.push(`SERIAL NO.: ${target.serialNumber}`);
  } else if (target.batchCode) {
    lines.push(`BATCH: ${target.batchCode}`);
  }
  lines.push(`DATE: ${target.labelDate || "-"}`);
  lines.push(`TIME: ${target.labelTime || "-"}`);

  target.qrPayload = lines.join("\n");
  return target;
}

export function getActiveLabelItemIds(labels) {
  return new Set(
    labels
      .filter(
        (label) =>
          String(label.status ?? "").trim().toUpperCase() === "ACTIVE" &&
          label.document_item_id,
      )
      .map((label) => label.document_item_id),
  );
}

export function getPrintablePendingItems(pendingPrintItems, labels) {
  const printedItemIds = getActiveLabelItemIds(labels);
  return pendingPrintItems.filter(
    (item) =>
      !printedItemIds.has(item.item_id) && (item.printed_labels ?? 0) === 0,
  );
}

export function parseTimestamp(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;

  const str = String(value).trim();
  if (!str) return 0;

  // 1. If ISO format YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss
  if (/^\d{4}[\/\-\.]/.test(str)) {
    const time = new Date(str).getTime();
    if (!Number.isNaN(time)) return time;
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (e.g. 3/8/2026 -> 2026-08-03)
  const dmyMatch = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    const time = new Date(
      `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
    ).getTime();
    if (!Number.isNaN(time)) return time;
  }

  // 3. Fallback standard Date parsing
  const fallback = new Date(str).getTime();
  return Number.isNaN(fallback) ? 0 : fallback;
}

export function buildLabelPrintReceiptSummaries(
  printablePendingItems,
  goodsReceipts,
) {
  if (printablePendingItems.length === 0) {
    return [];
  }

  const receiptLookup = new Map(
    (goodsReceipts ?? []).map((document) => [String(document.id), document]),
  );
  const grouped = new Map();

  for (const item of printablePendingItems) {
    const key = String(item.document_id);
    const bucket = grouped.get(key) ?? [];
    bucket.push(item);
    grouped.set(key, bucket);
  }

  return Array.from(grouped.entries())
    .map(([documentIdKey, items]) => {
      const firstItem = items[0];
      const document = receiptLookup.get(documentIdKey);
      const documentId = document?.id ?? firstItem?.document_id ?? documentIdKey;
      const pendingQuantity = items.reduce(
        (total, item) =>
          total + parseQuantityValue(item.open_quantity ?? item.quantity),
        0,
      );
      const uom = firstItem?.uom ?? document?.quantity_uom ?? null;
      const supplierName = document?.supplier_name ?? "";
      const supplierCode = document?.supplier_code ?? "";
      const documentNo =
        document?.document_no ?? firstItem?.document_no ?? documentIdKey;

      const postingDate =
        document?.posting_date ??
        document?.document_date ??
        firstItem?.posting_date ??
        firstItem?.document_date ??
        null;
      const createdAt =
        document?.created_at ??
        document?.createdAt ??
        firstItem?.created_at ??
        firstItem?.createdAt ??
        null;

      return {
        documentId,
        documentNo,
        postingDate,
        createdAt,
        supplierLabel: supplierName || supplierCode || "—",
        pendingItemCount: items.length,
        pendingQuantityDisplay: formatQuantityWithUom(
          String(pendingQuantity),
          uom,
        ),
        searchText: [
          documentNo,
          document?.external_reference_no ?? "",
          supplierCode,
          supplierName,
          document?.plant_code ?? firstItem?.plant_code ?? "",
          document?.warehouse_code ?? firstItem?.warehouse_code ?? "",
          ...(document?.material_codes ?? []),
          ...items.map((item) => item.material_code),
        ]
          .join(" ")
          .toLowerCase(),
        plantCode: document?.plant_code ?? firstItem?.plant_code ?? null,
        warehouseCode: document?.warehouse_code ?? firstItem?.warehouse_code ?? null,
      };
    })
    .sort((left, right) => {
      const createdTimeLeft =
        parseTimestamp(left.createdAt) || parseTimestamp(left.postingDate);
      const createdTimeRight =
        parseTimestamp(right.createdAt) || parseTimestamp(right.postingDate);
      const createdDiff = createdTimeRight - createdTimeLeft;
      if (createdDiff !== 0) return createdDiff;

      return (right.documentNo ?? "").localeCompare(
        left.documentNo ?? "",
        undefined,
        { numeric: true, sensitivity: "base" },
      );
    });
}

export function pendingLabelItemToDocumentItem(pending, loaded) {
  if (loaded && loaded.id === pending.item_id) {
    return loaded;
  }

  return {
    id: pending.item_id,
    document_id: pending.document_id,
    document_no: pending.document_no,
    document_type: pending.document_type,
    line_no: pending.line_no,
    material_id: pending.material_id,
    material_code: pending.material_code,
    material_name: pending.material_name,
    is_batch_managed: pending.batch_id != null,
    is_serial_managed: false,
    batch_id: pending.batch_id,
    batch_code: pending.batch_code,
    storage_unit_id: pending.storage_unit_id,
    su_no: pending.su_no,
    from_bin_id: null,
    from_bin_code: null,
    to_bin_id: null,
    to_bin_code: null,
    from_plant_id: null,
    from_plant_code: null,
    from_plant_name: null,
    to_plant_id: null,
    to_plant_code: null,
    to_plant_name: null,
    quantity: pending.quantity,
    open_quantity: pending.open_quantity,
    processed_quantity: "0",
    uom: pending.uom,
    movement_type_id: null,
    movement_code: null,
    movement_name: null,
    external_item_ref: null,
    item_text: null,
    status: pending.status,
    meta_json: null,
    created_at: "",
    updated_at: "",
  };
}

export function resolveLabelPrintLineItems(
  documentId,
  pendingPrintItems,
  goodsReceiptItems,
) {
  const itemLookup = new Map(goodsReceiptItems.map((item) => [item.id, item]));

  return pendingPrintItems
    .filter((item) => item.document_id === documentId)
    .sort((left, right) => left.line_no - right.line_no)
    .map((pending) =>
      pendingLabelItemToDocumentItem(pending, itemLookup.get(pending.item_id)),
    );
}

export function resolveLabelPrintDocument(summary, goodsReceipts) {
  return (
    goodsReceipts.find((document) => document.id === summary.documentId) ?? {
      id: summary.documentId,
      document_no: summary.documentNo,
      document_type: "GOODS_RECEIPT",
      status: "OPEN",
      plant_id: 0,
      plant_code: null,
      plant_name: null,
      warehouse_id: null,
      warehouse_code: null,
      warehouse_name: null,
      source_system: "WHMS",
      external_reference_no: null,
      posting_date: summary.postingDate,
      document_date: summary.postingDate,
      supplier_id: null,
      supplier_code: null,
      supplier_name:
        summary.supplierLabel === "—" ? null : summary.supplierLabel,
      requested_by_user_id: null,
      approved_by_user_id: null,
      remarks: null,
      meta_json: null,
      item_count: summary.pendingItemCount,
      open_item_count: summary.pendingItemCount,
      total_quantity: "0",
      quantity_uom: null,
      material_codes: [],
      movement_codes: [],
      created_at: "",
      updated_at: "",
    }
  );
}

export function managementTypeLabel(item, options) {
  if (!item) return "Standard";
  const code = item.material_code || item.materialCode;
  const masterMat = options?.materialsMap?.get(code);
  if (
    item.is_serial_managed ||
    item.tracking_type === "SERIAL" ||
    item.tracking_type === "SERIAL_MANAGED" ||
    item.serial_managed ||
    item.material?.is_serial_managed ||
    masterMat?.is_serial_managed ||
    masterMat?.tracking_type === "SERIAL" ||
    masterMat?.tracking_type === "SERIAL_MANAGED"
  ) {
    return "Serial";
  }
  if (
    item.is_batch_managed ||
    item.batch_id ||
    item.batch_code ||
    item.tracking_type === "BATCH" ||
    item.tracking_type === "BATCH_MANAGED" ||
    item.material?.is_batch_managed ||
    masterMat?.is_batch_managed ||
    masterMat?.tracking_type === "BATCH" ||
    masterMat?.tracking_type === "BATCH_MANAGED"
  ) {
    return "Batch";
  }
  return "Standard";
}

export function formatItemQuantity(item) {
  const qty =
    item.open_quantity != null && item.open_quantity !== ""
      ? item.open_quantity
      : item.quantity;
  return formatQuantityWithUom(qty, item.uom);
}

export function getPutawayDocumentKey(task) {
  return task.document_id ?? task.document_no ?? task.id;
}

export function getPutawayRemainingQuantity(task) {
  return Math.max(
    0,
    parseQuantityValue(task.planned_qty) -
    parseQuantityValue(task.confirmed_qty),
  );
}

/** First line that still needs putaway; falls back to the first line if none remain. */
export function firstOpenPutawayTask(tasks = []) {
  const sorted = [...tasks].sort(
    (left, right) => (left.line_no ?? 0) - (right.line_no ?? 0),
  );
  return (
    sorted.find((task) => getPutawayRemainingQuantity(task) > 0) ??
    sorted[0] ??
    null
  );
}

/** Next remaining line on the same document, after the line just put away. */
export function nextOpenPutawayTask(tasks = [], currentTask) {
  if (!currentTask) return null;
  const docKey = getPutawayDocumentKey(currentTask);
  const open = tasks
    .filter((task) => getPutawayDocumentKey(task) === docKey)
    .filter((task) => task.id !== currentTask.id)
    .filter((task) => getPutawayRemainingQuantity(task) > 0)
    .sort((left, right) => (left.line_no ?? 0) - (right.line_no ?? 0));
  if (!open.length) return null;
  const currentLine = Number(currentTask.line_no) || 0;
  return (
    open.find((task) => (Number(task.line_no) || 0) > currentLine) ?? open[0]
  );
}

export function putawayManagementLabel(task) {
  if (!task) return "Standard";
  if (
    task.is_serial_managed ||
    task.tracking_type === "SERIAL" ||
    task.tracking_type === "SERIAL_MANAGED" ||
    task.serial_managed ||
    task.material?.is_serial_managed
  ) {
    const alsoBatch =
      task.is_batch_managed ||
      task.tracking_type === "BATCH" ||
      task.tracking_type === "BATCH_MANAGED" ||
      task.batch_managed ||
      task.material?.is_batch_managed ||
      Boolean(task.batch_code);
    return alsoBatch ? "Batch + Serial" : "Serial";
  }
  if (
    task.is_batch_managed ||
    task.tracking_type === "BATCH" ||
    task.tracking_type === "BATCH_MANAGED" ||
    task.batch_managed ||
    task.material?.is_batch_managed
  ) {
    return "Batch";
  }
  return "Standard";
}

export function summarizePutawayDocumentStatus(tasks) {
  if (tasks.length === 0) return "OPEN";

  const allClosed = tasks.every((task) => {
    const normalizedStatus = String(task.status || "").trim().toUpperCase();
    return (
      ["CONFIRMED", "COMPLETED", "CLOSED"].includes(normalizedStatus) ||
      getPutawayRemainingQuantity(task) <= 0
    );
  });
  if (allClosed) return "CLOSED";

  const anyInProgress = tasks.some((task) => {
    const normalizedStatus = String(task.status || "").trim().toUpperCase();
    return (
      normalizedStatus === "IN_PROGRESS" ||
      parseQuantityValue(task.confirmed_qty) > 0 ||
      task.valid_bin_scan_count > 0 ||
      task.valid_material_scan_count > 0 ||
      task.valid_serial_scan_count > 0
    );
  });

  return anyInProgress ? "IN_PROGRESS" : "OPEN";
}

/** GR-document level open / active / done counts — matches Putaway list tabs. */
export function countPutawayDocumentsByStatus(putawayTasks = []) {
  const grouped = new Map();
  (putawayTasks || []).forEach((task) => {
    if (!task) return;
    const taskType = String(task.task_type || "PUTAWAY").toUpperCase();
    if (taskType && taskType !== "PUTAWAY") return;
    const key = getPutawayDocumentKey(task);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(task);
  });

  let open = 0;
  let inProgress = 0;
  let done = 0;
  for (const lines of grouped.values()) {
    const status = summarizePutawayDocumentStatus(lines);
    if (status === "CLOSED") done += 1;
    else if (status === "IN_PROGRESS") inProgress += 1;
    else open += 1;
  }
  return { open, inProgress, done };
}

export function escapeCsv(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsv(cell)).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeXml(unsafe) {
  if (unsafe === null || unsafe === undefined) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function downloadXls(filename, headers, rows, sheetName = "Sheet1") {
  const finalFilename =
    filename.endsWith(".xls") || filename.endsWith(".xlsx")
      ? filename
      : `${filename}.xls`;

  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
    )
    .join("");

  const dataRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          if (cell === null || cell === undefined || cell === "") {
            return `<Cell ss:StyleID="DataString"><Data ss:Type="String"></Data></Cell>`;
          }
          if (typeof cell === "number") {
            return `<Cell ss:StyleID="DataNumber"><Data ss:Type="Number">${cell}</Data></Cell>`;
          }
          const str = String(cell).trim();
          const isPureNumeric = /^-?\d+(\.\d+)?$/.test(str);
          if (isPureNumeric && !str.startsWith("0") && str.length < 15) {
            return `<Cell ss:StyleID="DataNumber"><Data ss:Type="Number">${str}</Data></Cell>`;
          }
          return `<Cell ss:StyleID="DataString"><Data ss:Type="String">${escapeXml(str)}</Data></Cell>`;
        })
        .join("");
      return `<Row ss:AutoFitHeight="1">${cells}</Row>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Author>WMS</Author>
  <Created>${new Date().toISOString()}</Created>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="HeaderStyle">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#FFFFFF" ss:Bold="1"/>
   <Interior ss:Color="#0284C7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="DataString">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="DataNumber">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#0F172A"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeXml(sheetName)}">
  <Table>
   <Row ss:AutoFitHeight="1" ss:Height="24">
    ${headerCells}
   </Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = finalFilename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
