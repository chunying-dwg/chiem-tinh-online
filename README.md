# Chiêm tinh online: nhân vật Lam Nguyệt

Phòng bói bài tarot trực tuyến. Nhân vật Lam Nguyệt được làm sống từ chính ảnh concept (`assets/concept.jpg`): chớp mắt, liếc theo con trỏ, nghiêng đầu tựa tay, gõ ngón lên má, nói tiếng Việt có khẩu hình và tráo bài bằng phép thuật.

- `index.html`: **bản chính**. Bản 2.5D: biến dạng ảnh concept trên WebGL2, không cần thư viện ngoài.
- `3d.html`: bản 3D thử nghiệm (three.js, mô hình tạm Rocketbox). Giữ lại để nạp mô hình 3D thật khi có. Không đưa lên artifact.

Không có bước build.

## Chạy thử

```bash
npm run serve        # tương đương: python3 -m http.server 5178
# mở http://localhost:5178
npm test             # 21 bài kiểm thử phần logic
```

Phải mở qua máy chủ http, không mở thẳng tệp `file://`.

## Bản chính làm được gì

| Phần | Cách làm |
| --- | --- |
| Mắt | Mí trên trượt xuống khi chớp, hàng mi giữ nguyên nét; đôi khi chớp đôi; con ngươi liếc trong khoé mắt, có giật mắt nhỏ |
| Đầu | Xoay, cúi, ngẩng vài độ; nghiêng quanh điểm tì lên lòng bàn tay; gật đầu khi chọn và khi đọc bài |
| Người, tay | Ngả người quanh khuỷu tay; ngón tay gõ lên má khi chờ chọn bài; thở |
| Miệng | Môi dưới và cằm hạ theo từng âm tiết; mím ở m, b, p; tròn môi ở o, u; bè môi ở i, e |
| Nhìn đâu | Nhìn lá bài đang tráo hoặc đang được trỏ; ngoài ra nhìn theo con trỏ hoặc nhìn người xem, thỉnh thoảng liếc quả cầu, con mèo, mặt bàn |
| Bài | 22 lá Ẩn chính vẽ bằng canvas; tráo (chia đôi xen kẽ, xoay vòng, cắt bài); xoè quạt; chọn 3 lá; lật từng lá; bảng kết quả có ảnh ba lá |
| Không gian | Oải hương, voan và tóc khẽ đung đưa; mèo thở, thỉnh thoảng vẫy tai; lửa nến lay; lõi quả cầu xoay chậm; bụi sáng trong ánh đèn lồng |

Mã:

```text
src/main.js        ghép mọi phần, kịch bản trải bài, giao diện
src/stage.js       lớp vẽ WebGL2: ảnh concept qua shader biến dạng, bộ bài và hạt sáng
src/rig.js         khung xương 2.5D đo trên ảnh (RIG, pixel của ảnh 1672×941) và shader biến dạng
src/character.js   chớp mắt, liếc, quay/nghiêng đầu, ngả người, gõ ngón, thở, nói → tham số khớp
src/deck.js        bộ bài: tráo, xoè quạt, đặt và lật lá
src/card-art.js    vẽ 22 lá bài lên một atlas
src/particles.js   hạt sáng
src/tarot.js       nội dung 22 lá và lời dẫn
src/voice.js       giọng nói, khẩu hình theo chữ hoặc theo âm thanh
src/viseme.js      tách âm tiết tiếng Việt thành khẩu hình
src/tween.js       chuyển động, nhiễu mượt
```

Đổi ảnh concept thì phải đo lại toạ độ trong `RIG`. Bảng **Khớp** → "Hiện khung xương trên ảnh" để so; các thanh trượt trong bảng cho kéo từng khớp bằng tay.

## Giọng nói và khẩu hình

Thứ tự ưu tiên:

1. **TTS máy chủ (giọng AI)**: gán `chiemTinh.voice.speaker = async (text) => blob`. Khẩu hình lấy từ âm thanh thật. Có thể thử bằng bảng Khớp → "Khớp miệng theo tệp âm thanh".
2. **Giọng tiếng Việt của trình duyệt** (Web Speech): macOS có Linh, Windows có Microsoft An. Khẩu hình dựng từ chữ, căn lại theo sự kiện từ của giọng, nhịp tự học.
3. **Không có giọng**: miệng vẫn mấp máy theo nhịp dự đoán, phụ đề chạy theo từng từ.

## Giới hạn

- Ảnh tĩnh nên đầu chỉ xoay vài độ, và cô ấy tráo bài bằng phép thuật (bài bay), không bằng tay.
- Đã thử trên Chrome (Mac): khổ 1440×900, điện thoại 390 px và khung 720 px đều khoảng 60 khung/giây. Chưa thử Safari, Firefox, máy Android hay iPhone thật.
- Lời đọc bài ghép từ nội dung soạn sẵn, chưa nối với mô hình ngôn ngữ.

## Bản 3D thử nghiệm (`3d.html`)

three.js 0.187.0 tải từ jsDelivr (cần mạng), mã trong `src/3d/`. Nhân vật ngồi sau bàn, dùng hai tay (IK) trộn bài, miết thành dải cung, kéo và lật từng lá, nói bằng 15 khẩu hình Oculus.
Mô hình hiện là **mô hình tạm** `Female_Adult_03` của Microsoft Rocketbox (giấy phép MIT, xem `assets/avatar/`), gương mặt không giống concept. Kết cấu chuẩn bị bằng `tools/prepare-avatar.py`.

Bảng **Khớp** của trang 3D → "Nạp mô hình của bạn" nhận tệp `.glb` và thay nhân vật ngay để thử. Đặc tả mô hình (gửi họa sĩ 3D hoặc dịch vụ):

1. Một tệp GLB, đơn vị mét, đứng thẳng tư thế T hoặc A, mặt nhìn về +Z (lệch hướng thì trang tự xoay).
2. Khung xương người theo tên Mixamo (`mixamorigHips`, `LeftArm`, `LeftForeArm`, `LeftHand`, `LeftHandIndex1…3`…), Character Creator (`CC_Base_…`) hoặc Rocketbox (`Bip01_…`). Đủ 5 ngón mỗi tay (3 đốt) và xương mắt trái/phải.
3. 52 biểu cảm theo tên ARKit (`eyeBlinkLeft`, `jawOpen`, `mouthSmileLeft`…) và 15 khẩu hình Oculus (`viseme_aa`, `viseme_E`, `viseme_I`, `viseme_O`, `viseme_U`, `viseme_PP`, `viseme_FF`…).
4. Khoảng 30–60 nghìn tam giác, kết cấu 2K; tóc dài và voan làm dạng mảng có kênh trong suốt.
5. Trang phục theo concept: voan tím mỏng, váy tím ánh vàng, trang sức vàng có thạch anh tím.

### Dựng mô hình 3D từ ảnh concept (ghi chú ngày 26/12/2026)

- Ảnh concept là ảnh phẳng: chỉ có mặt trước, tay che má, voan che tóc, thân bị bàn che. Công cụ dựng 3D từ một ảnh phải đoán toàn bộ phần khuất.
- Các dịch vụ ảnh thành 3D (Tripo, Meshy, Rodin, Hunyuan3D) cho ra tượng tĩnh. Để nói, chớp mắt, cử động ngón cần thêm khung xương và biểu cảm khuôn mặt: Rodin không gắn khung, Meshy chỉ gắn khung thân, Tripo quảng cáo tự tạo hơn 50 biểu cảm nhưng chưa ai kiểm chứng.
- Đường giữ gương mặt sát concept nhất: Reallusion Headshot 3 cho Character Creator 5 (chỉ chạy Windows) tạo đầu 3D từ ảnh mặt thành nhân vật có khung đầy đủ, rồi họa sĩ làm voan, váy, trang sức và xuất GLB theo đặc tả trên. Hoặc thuê họa sĩ dựng trong Blender từ concept.
