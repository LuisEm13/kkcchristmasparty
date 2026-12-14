import { readSheet } from "read-excel-file/browser";
import { unzipSync } from "fflate";
export async function readNamesSheet(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Check the workbook directory before the parser expands any entries.
  let total = 0,
    files = 0;
  unzipSync(bytes, {
    filter(entry) {
      total += entry.originalSize;
      if (++files > 1500 || total > 32 * 1024 * 1024)
        throw Error("Workbook is too large. Export the names column as CSV.");
      return false;
    },
  });
  return readSheet(bytes);
}
