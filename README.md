# Portfolio Kỹ thuật số — Phiên bản Editorial Học thuật

Bộ mã nguồn website Portfolio theo phong cách **Editorial Học thuật** (tạp chí nghiên cứu cổ điển: nền giấy kem ấm, tiêu đề Serif *Playfair Display*, nội dung *Lora* & *Be Vietnam Pro*, bảng kiểu *Booktabs*, màu nhấn xanh rừng & đỏ rượu vang), tối ưu triển khai trên **GitHub Pages**.

## Điểm nổi bật của phiên bản Editorial Học thuật

- **Thẩm mỹ ấn phẩm học thuật:** Dải tiêu đề số xuất bản (*Academic Edition*), đánh số chuyên đề La Mã (`I`–`VI`), chữ cái mở đầu *Drop Cap*, bảng số liệu chuẩn *Booktabs* và chế độ chuyển **Bản in sáng / Phòng đọc tối**.
- **Tự động nạp tài liệu:** Chỉ cần tải tệp vào thư mục `tai-lieu-hoc-tap/` (từ `00` đến `06` và `99`), cả trang `materials.html` và 6 chuyên đề trong `projects.html` sẽ tự cập nhật qua `data/materials.json` (GitHub Actions) + GitHub API.
- **Xuất hồ sơ PDF chuẩn A4:** Trang `print-all.html` tự động gộp toàn bộ 4 phần (Giới thiệu, 6 Chuyên đề, Danh mục tư liệu, Tổng kết) để bấm 1 nút lưu thành tệp PDF nộp kèm URL.

## 4 bước triển khai lên GitHub Pages

1. Tạo repository **Public** trên GitHub.
2. Giải nén tệp `.zip` và tải toàn bộ tệp/thư mục bên trong `portfolio-editorial-hoc-thuat/` lên nhánh `main` (bao gồm cả thư mục `.github/`).
3. Vào **Settings → Pages → Source: Deploy from a branch**, chọn `main` và `/ (root)` → **Save**.
4. Vào **Settings → Actions → General → Workflow permissions**, chọn **Read and write permissions** → **Save**.
