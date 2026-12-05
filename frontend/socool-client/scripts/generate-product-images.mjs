
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const publicRoot = path.resolve(__dirname, "../public/images/scpic");
const outputDir = path.resolve(__dirname, "../src/data");
const outputFile = path.join(outputDir, "productImages.generated.js");

// Giữ nguyên ánh xạ 22 sản phẩm hiện tại.
const products = {
  1:  { folder: "AT/1", main: "1.den.jpg" },
  2:  { folder: "AT/2", main: "2.den.jpg" },
  3:  { folder: "AT/3", main: "3.den.jpg" },
  4:  { folder: "AT/4", main: "4.den.jpg" },
  5:  { folder: "AT/5", main: "5.den.jpg" },
  6:  { folder: "AT/6", main: "6.nau.jpg" },
  7:  { folder: "AT/7", main: "7.den.jpg" },
  8:  { folder: "AT/8", main: "8.den.jpg" },
  9:  { folder: "AT/9", main: "9.den.jpg" },
  10: { folder: "AT/10", main: "10.1.jpg" },
  11: { folder: "SM/1", main: "1.den.jpg" },
  12: { folder: "HD/1", main: "1.den.jpg" },
  13: { folder: "HD/2", main: "2.den.jpg" },
  14: { folder: "SW/1", main: "1.den.jpg" },
  15: { folder: "AK/1", main: "1.den.jpg" },
  16: { folder: "AK/2", main: "2.nau.jpg" },
  17: { folder: "AK/3", main: "3.den.jpg" },
  18: { folder: "AB/1", main: "1.den.jpg" },
  19: { folder: "QS/1", main: "1.den.jpg" },
  20: { folder: "QH/1", main: "1.den.jpg" },
  21: { folder: "QA/1", main: "1.den.jpg" },
  22: { folder: "QJ/1", main: "1.den.jpg" },
};

// Chỉ những hậu tố này mới được coi là màu.
const colorNames = {
  be: "Be",
  den: "Đen",
  nau: "Nâu",
  navy: "Navy",
  trang: "Trắng",
  xam: "Xám",
  do: "Đỏ",
  blue: "Xanh Blue",
  moca: "Moca",
  reu: "Rêu",
  luc: "Lục",
  xanh: "Xanh",
};

const imageExtensions = /\.(jpg|jpeg|png|webp)$/i;

const result = {};

for (const [productId, config] of Object.entries(products)) {
  const folderPath = path.join(publicRoot, config.folder);
  
  if (!fs.existsSync(folderPath)) {
    console.warn(`Không tìm thấy thư mục: ${folderPath}`);
    result[productId] = {
      ...config,
      colors: [],
      details: [],
    };
    continue;
  }

  const files = fs.readdirSync(folderPath)
    .filter((file) => imageExtensions.test(file));

  const colors = [];
  const details = [];

  for (const file of files) {
    const nameWithoutExtension = file.replace(imageExtensions, "");
    const parts = nameWithoutExtension.split(".");
    const suffix = parts.length >= 2 ? parts[parts.length - 1].toLowerCase() : "";

    // Chỉ nhận file có hậu tố màu nằm trong danh sách.
    if (colorNames[suffix]) {
      colors.push({
        name: colorNames[suffix],
        file,
      });
      continue;
    }

    // Ảnh chi tiết: ctiet1, ctiet2 hoặc số thứ tự như 10.1, 10.2.
    if (/ctiet\d*$/i.test(suffix) || /^\d+$/.test(suffix)) {
      details.push(file);
    }
  }

  // Sắp xếp ảnh theo tên để thứ tự hiển thị ổn định.
  colors.sort((a, b) => a.file.localeCompare(b.file, "vi", {
    numeric: true,
  }));

  details.sort((a, b) => a.localeCompare(b, "vi", {
    numeric: true,
  }));

  result[productId] = {
    ...config,
    colors,
    details,
  };
}

fs.mkdirSync(outputDir, { recursive: true });

const content =
  "// File tự động tạo. Không chỉnh sửa thủ công.\n" +
  `export const productImages = ${JSON.stringify(result, null, 2)};\n`;

fs.writeFileSync(outputFile, content, "utf8");

console.log("Đã tạo danh sách ảnh sản phẩm:");
console.log(outputFile);

for (const [id, item] of Object.entries(result)) {
  console.log(
    `Sản phẩm ${id}: ${item.colors.length} màu, ${item.details.length} ảnh chi tiết`
  );
}
