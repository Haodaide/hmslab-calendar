# Tài nguyên HMSlab

Logo chính thức: `hmslab-logo.png`, lấy từ `https://www.hmslab.store/assets/images/logonho.png` theo yêu cầu của chủ website. Tệp gốc là ảnh ICO được phục vụ qua đuôi PNG; bản local được chuyển sang PNG chuẩn và giữ nguyên pixel, để dùng làm logo và favicon. Không tạo lại logo bằng AI.

Ba ảnh bìa riêng cho dự án nằm trong `projects/materials.webp`, `projects/prototype.webp` và `projects/paper.webp`. Công cụ và toàn bộ prompt: [projects/PROMPTS.md](projects/PROMPTS.md).

Asset: `research-corner.webp`, lưu tại dự án, không phụ thuộc dịch vụ ảnh ngoài.

Được tạo bằng công cụ image_gen tích hợp, rồi chuyển sang WebP (1200 × 800, khoảng 31 KB) để tải nhanh. Không dùng CLI hay API key.

Prompt cuối:

> Use case: stylized-concept. Create a refined editorial 3D illustration for a calm personal scientific research and product development planner web app. Landscape 3:2 composition. A single simple workspace vignette: an open notebook with a pencil, two stacked pale-blue books, one small glass laboratory flask and a small leafy plant, on a matte pale blue-white surface. Soft rounded shapes, tactile matte ceramics and paper, natural soft daylight, generous uncluttered negative space around objects. Restrained colors: white, slate blue, muted sage green, one soft warm yellow accent. Minimal, serene, mature and welcoming, not childish. No people, no screens, no charts, no letters, no text, no logos, no decorative floating objects. Background uniform very pale cool blue #f1f5fa. Objects composed in the middle with generous margins, intended to be cropped to a compact banner illustration.
