# Hướng dẫn cài đặt và chạy F-studio trên Windows 11

Bạn có **3 cách** để cài đặt và chạy **F-studio** như một ứng dụng độc lập trên Windows 11:

## Cách 1: Cài đặt trực tiếp 1 chạm (Khuyên dùng — Nhanh nhất)
1. Mở **F-studio** trên trình duyệt **Microsoft Edge** hoặc **Google Chrome** trên Windows 11.
2. Nhấn vào mục **Cài đặt Win 11** trên thanh điều hướng phía trên và chọn **Cài đặt ngay lên Windows 11** (hoặc nhấn biểu tượng cài đặt ứng dụng trên thanh địa chỉ trình duyệt).
3. F-studio sẽ xuất hiện trong **Start Menu**, **Desktop** và có thể ghim trực tiếp lên **Taskbar** như ứng dụng gốc, hỗ trợ chạy cửa sổ độc lập không thanh trình duyệt và sử dụng mượt mà tính năng làm mịn da, chỉnh màu ngay cả khi ngoại tuyến.

## Cách 2: Chạy file cài đặt nhanh `CaiDat-F-studio-Win11.bat`
1. Trong giao diện ứng dụng, mở **Cài đặt Win 11** và nhấn **Tải tệp cài đặt Windows 11 (.bat)**.
2. Nhấp đúp vào tệp `CaiDat-F-studio-Win11.bat` vừa tải về.
3. Tệp sẽ tự động tạo lối tắt ứng dụng **F-studio** trên **Desktop** và **Start Menu** chạy ở chế độ cửa sổ độc lập Windows 11.

## Cách 3: Đóng gói file cài đặt `.exe` độc lập (`F-studio-Setup-Win11-x64.exe`)
Nếu bạn tải toàn bộ mã nguồn dự án về máy Windows 11 (đã cài [Node.js LTS](https://nodejs.org/)):
1. Mở thư mục `windows/` trong dự án.
2. Nhấp đúp chạy tệp **`build-win11-installer.bat`**.
3. Sau khoảng 1–2 phút, trình đóng gói sẽ tạo ra tệp cài đặt chuẩn Windows 11 **`F-studio-Setup-0.0.0-Win11-x64.exe`** trong thư mục `release/`.
4. Nhấp đúp tệp `.exe` đó để cài đặt **F-studio** lên bất kỳ máy tính Windows 11 nào (có hỗ trợ chọn thư mục cài đặt, tạo icon Desktop, Start Menu và trình gỡ cài đặt chuẩn Windows).
