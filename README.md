# 拾光 MOMENT

在瀏覽器內用自己的照片製作紀念車票、紀念郵票、明信片、電影海報、拍立得或餐廳小票。六類各有三款版型，支援 PNG 與 JPEG 下載。

## 本機預覽

在本目錄執行 `python3 -m http.server 8765`，開啟 `http://localhost:8765`。網站只需要靜態檔案。照片在瀏覽器本機處理。

車票可填起訖站，郵票可編輯紀念面額。旅行手帳與復古郵政支援手寫信件，復古郵政另有收寄件欄。餐廳小票可輸入六道菜，全部填入有效單價時顯示合計。

中文字體為 LXGW WenKai TC，授權詳見 `art/OFL-LXGW-WenKai-TC.txt`。

電影海報使用隨包附上的 MediaPipe Selfie Segmentation，在瀏覽器本機分離人物。首次使用會載入本機模型與 WebAssembly 檔，需支援 WebGL。其他模板不需要載入該模型。相關授權見 `vendor/selfie/LICENSE`。
