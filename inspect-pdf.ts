import { PDFDocument, PDFName, PDFStream, PDFArray, PDFRef } from "pdf-lib";
import fs from "fs/promises";
import { inflateSync } from "zlib";

async function run() {
  const userId = "test-user-id"; // Adjust if needed
  // Use a hardcoded path for inspection
  const pdfPath = "data/users/cmnz2r43x0000weruiuxptoed/cv-original.pdf"; 
  try {
    const buf = await fs.readFile(pdfPath);
    const pdfDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    for (const page of pdfDoc.getPages()) {
      const contentsRef = page.node.get(PDFName.of("Contents"));
      const refs = contentsRef instanceof PDFArray ? contentsRef.asArray() : [contentsRef];
      for (const ref of refs) {
        if (!(ref instanceof PDFRef)) continue;
        const stream = pdfDoc.context.lookup(ref);
        if (!(stream instanceof PDFStream)) continue;
        const bytes = stream.getContents();
        let content = Buffer.from(bytes);
        try {
          if (stream.dict.get(PDFName.of("Filter"))?.toString().includes("FlateDecode")) {
            content = inflateSync(content);
          }
          const text = content.toString("latin1");
          if (text.includes("TJ") || text.includes("Tj")) {
             console.log("STREAM START ---");
             console.log(text.slice(0, 1000));
             console.log("--- STREAM END");
          }
        } catch {}
      }
    }
  } catch (e) {
    console.error(e);
  }
}
run();
