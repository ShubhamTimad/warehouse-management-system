// Compact display only; stored audit evidence stays unchanged.
export function compactAuditText(value) {
  if (typeof value !== "string") return value;
  return value
    .replace(/^Putaway completed for (.+?)\. Quantity transferred from (.+?) to (.+?)\. Stock updated in (.+?)\.$/, "$1 · $2 → $3 · $4")
    .replace(/^Destination bin (.+?) validated for putaway line (.+?) \((.+?)\)\.$/, "$3 · Line $2 → $1 verified")
    .replace(/^Material (.+?) \((.*?)\) QR code validated\./, "$1 · QR verified.")
    .replace(/ Scanned serial units: /, " Serials: ")
    .replace(/^Putaway of (.+?) for (\S+) \((.*?)\) into bin (.+?)\. Stock status active and available in bin\.$/, "$2 · $1 → $4")
    .replace(/^Issued (.+?) of (\S+)(?: \(.*?\))? from bin (.+?)\.$/, "$2 · $1 issued ← $3")
    .replace(/^Returned (.+?) of (\S+)(?: \(.*?\))? into bin (.+?)\.$/, "$2 · $1 returned → $3")
    .replace(/^Transferred (.+?) of (\S+)(?: \(.*?\))? from bin (.+?) to (.+?)\.$/, "$2 · $1 · $3 → $4")
    .replace(/^Transferred (.+?) of (\S+)(?: \(.*?\))? into bin (.+?) from (.+?)\.$/, "$2 · $1 · $4 → $3")
    .replace(/(.+?) changed from '([^']*)' to '([^']*)'/g,
      (_, field, before, after) => `${field}: ${before === "None" ? "—" : before} → ${after === "None" ? "—" : after}`)
    .replace(/^All items on (.+) have been picked and issued from warehouse bins\. Document status closed\.$/, "$1 · All items issued → Closed")
    .replace(/^Issued (.+?) of ([^ ]+) \((.*?)\) for (.+?)\. Remaining open quantity: (.+)\.$/, "$2 · $1 issued · Open: $5")
    .replace(/^(Reservation|Order) (.+?) created for Plant (.+?) \((.+?)\)\. Total demand lines: (\d+)\.$/, "$2 · $3 → $4 · $5 lines")
    .replace(/^User account created for (.+)\.$/, "$1")
    .replace(/^User Profile Updated$/, "User Updated")
    .replace(/^User Account Created$/, "User Created")
    .replace(/^Reservation Fulfillment Completed$/, "Reservation Completed")
    .replace(/^Stock Picked & Issued/, "Material Issued")
    .replace(/^Reservation Created & Open for Issue$/, "Reservation Created");
}
