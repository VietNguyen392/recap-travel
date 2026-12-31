# recap-travel

## Dấu Chân

Web tĩnh tạo video bản đồ chuyến đi (dọc 9:16), chạy hoàn toàn trên trình duyệt.

- Chạy thử: `python3 -m http.server 8000` trong thư mục này rồi mở http://localhost:8000 (mở thẳng file HTML sẽ không chạy).
- Đưa lên mạng: tải cả thư mục lên Cloudflare Pages, Netlify, Vercel hoặc GitHub Pages. Không cần build. Cần HTTPS để xuất video.
- Đổi tên, tác giả, link kênh, dịch vụ bản đồ: `js/cau-hinh.js`. Đổi màu: đầu phần `:root` trong `app.css`. Đổi tiêu đề: `index.html`.
- Photon, OSRM và ô bản đồ OpenStreetMap là máy chủ công cộng miễn phí có giới hạn; web đông người thì thay bằng dịch vụ riêng.

Nguồn: NASA Blue Marble, Natural Earth (public domain), GeoNames (CC BY 4.0), OpenStreetMap (ODbL), cờ flag-icons (MIT), mp4-muxer (MIT), font Be Vietnam Pro (OFL).
