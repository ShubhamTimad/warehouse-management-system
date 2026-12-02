/**
 * Universal client-side Excel (.xlsx) exporter.
 * Generates true OpenXML .xlsx files (ZIP container with workbook, worksheet, and styles)
 * using standard browser APIs (Uint8Array, DataView, TextEncoder, Blob) with zero external dependencies.
 */

function colToLetter(col) {
  let letter = "";
  let c = col + 1;
  while (c > 0) {
    const rem = (c - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    c = Math.floor((c - 1) / 26);
  }
  return letter;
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

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xFF];
  }
  return (c ^ (-1)) >>> 0;
}

const encoder = new TextEncoder();

function createZip(files) {
  const processed = files.map((file) => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = file.data instanceof Uint8Array ? file.data : encoder.encode(file.data);
    const crc = crc32(dataBytes);
    return { name: file.name, nameBytes, dataBytes, crc, size: dataBytes.length };
  });

  let offset = 0;
  for (const item of processed) {
    item.offset = offset;
    offset += 30 + item.nameBytes.length + item.size;
  }
  const centralDirStart = offset;
  for (const item of processed) {
    offset += 46 + item.nameBytes.length;
  }
  const centralDirSize = offset - centralDirStart;
  offset += 22; // EOCD

  const out = new Uint8Array(offset);
  const view = new DataView(out.buffer);

  let p = 0;
  // Write local headers and data
  for (const item of processed) {
    view.setUint32(p, 0x04034b50, true);
    view.setUint16(p + 4, 20, true);
    view.setUint16(p + 6, 0, true);
    view.setUint16(p + 8, 0, true); // store (uncompressed)
    view.setUint16(p + 10, 0, true);
    view.setUint16(p + 12, 0, true);
    view.setUint32(p + 14, item.crc, true);
    view.setUint32(p + 18, item.size, true);
    view.setUint32(p + 22, item.size, true);
    view.setUint16(p + 26, item.nameBytes.length, true);
    view.setUint16(p + 28, 0, true);
    out.set(item.nameBytes, p + 30);
    p += 30 + item.nameBytes.length;
    out.set(item.dataBytes, p);
    p += item.size;
  }

  // Write central directory
  for (const item of processed) {
    view.setUint32(p, 0x02014b50, true);
    view.setUint16(p + 4, 20, true);
    view.setUint16(p + 6, 20, true);
    view.setUint16(p + 8, 0, true);
    view.setUint16(p + 10, 0, true);
    view.setUint16(p + 12, 0, true);
    view.setUint16(p + 14, 0, true);
    view.setUint32(p + 16, item.crc, true);
    view.setUint32(p + 20, item.size, true);
    view.setUint32(p + 24, item.size, true);
    view.setUint16(p + 28, item.nameBytes.length, true);
    view.setUint16(p + 30, 0, true);
    view.setUint16(p + 32, 0, true);
    view.setUint16(p + 34, 0, true);
    view.setUint16(p + 36, 0, true);
    view.setUint32(p + 38, 0, true);
    view.setUint32(p + 42, item.offset, true);
    out.set(item.nameBytes, p + 46);
    p += 46 + item.nameBytes.length;
  }

  // Write EOCD
  view.setUint32(p, 0x06054b50, true);
  view.setUint16(p + 4, 0, true);
  view.setUint16(p + 6, 0, true);
  view.setUint16(p + 8, processed.length, true);
  view.setUint16(p + 10, processed.length, true);
  view.setUint32(p + 12, centralDirSize, true);
  view.setUint32(p + 16, centralDirStart, true);
  view.setUint16(p + 20, 0, true);

  return out;
}

export function buildXlsxBytes(headers = [], rows = [], sheetName = "Sheet1") {
  const colWidths = headers.map((h) => Math.max(String(h).length, 10));
  rows.forEach((row) => {
    row.forEach((cell, i) => {
      if (i < colWidths.length) {
        const len = cell != null ? String(cell).length : 0;
        if (len > colWidths[i]) colWidths[i] = Math.min(len, 60);
      }
    });
  });

  const colsXml = colWidths
    .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w + 4}" customWidth="1"/>`)
    .join("");

  let sheetDataXml = "";

  // Row 1: Header
  sheetDataXml += `<row r="1" ht="26" customHeight="1">`;
  headers.forEach((h, colIdx) => {
    const ref = `${colToLetter(colIdx)}1`;
    sheetDataXml += `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`;
  });
  sheetDataXml += `</row>`;

  // Data rows
  rows.forEach((row, rowIdx) => {
    const rNum = rowIdx + 2;
    sheetDataXml += `<row r="${rNum}" ht="20" customHeight="1">`;
    row.forEach((cell, colIdx) => {
      const ref = `${colToLetter(colIdx)}${rNum}`;
      if (cell === null || cell === undefined || cell === "") {
        sheetDataXml += `<c r="${ref}" s="2"/>`;
        return;
      }
      if (typeof cell === "number") {
        sheetDataXml += `<c r="${ref}" s="3"><v>${cell}</v></c>`;
        return;
      }
      const str = String(cell).trim();
      const isNum = /^-?\d+(\.\d+)?$/.test(str) && !str.startsWith("0") && str.length < 15;
      if (isNum) {
        sheetDataXml += `<c r="${ref}" s="3"><v>${str}</v></c>`;
      } else {
        sheetDataXml += `<c r="${ref}" t="inlineStr" s="2"><is><t>${escapeXml(str)}</t></is></c>`;
      }
    });
    sheetDataXml += `</row>`;
  });

  const files = [
    {
      name: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`,
    },
    {
      name: "xl/styles.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><name val="Calibri"/><sz val="11"/><color rgb="FF0F172A"/></font>
    <font><b/><name val="Calibri"/><sz val="11"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${sheetDataXml}</sheetData>
</worksheet>`,
    },
  ];

  return createZip(files);
}

export function downloadXlsx(filename, headers = [], rows = [], sheetName = "Sheet1") {
  let finalFilename = "export.xlsx";
  let finalHeaders = Array.isArray(headers) ? headers : [];
  let finalRows = Array.isArray(rows) ? rows : [];

  if (typeof filename === "string") {
    const baseName = filename.replace(/\.(csv|xls|xlsx)$/i, "");
    finalFilename = `${baseName}.xlsx`;
  } else if (Array.isArray(filename)) {
    // If called as downloadXlsx(rows, filename, headers)
    finalRows = filename;
    if (typeof headers === "string") {
      const baseName = headers.replace(/\.(csv|xls|xlsx)$/i, "");
      finalFilename = `${baseName}.xlsx`;
      finalHeaders = Array.isArray(rows) ? rows : [];
    }
  }

  const bytes = buildXlsxBytes(finalHeaders, finalRows, sheetName);
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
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

/**
 * Universal fallback/alias for legacy calls: redirects any CSV/XLS export to genuine formatted .xlsx.
 */
export function downloadCsv(filename, headers = [], rows = [], sheetName = "Sheet1") {
  return downloadXlsx(filename, headers, rows, sheetName);
}

export function downloadXls(filename, headers = [], rows = [], sheetName = "Sheet1") {
  return downloadXlsx(filename, headers, rows, sheetName);
}
