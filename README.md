# 爆爆王：村莊10（多人連線網頁版）

經典《爆爆王》（Crazy Arcade）**村莊10（15×13）** 多人連線網頁遊戲，內建即時 WebSocket 房間對戰與 4 位經典角色：
- **藍寶（Bazzi）**：走位靈活敏捷
- **睏寶（Dao）**：泡泡上限最高（10 顆）
- **痞子妹（Marid）**：開場兩顆泡泡
- **蔥頭（Cappi）**：開場水柱長度 2

## 一鍵免費部署上線（支援多人連線）
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/newjoebin/bnb-village10)

點擊上方按鈕登入 Render 後按 **Apply / Create**，約 1～2 分鐘即可取得公開多人連線網址！

## 功能特色
- **多人即時連線**：建立房間、4 碼房號加入、快速配對、線上房間列表、房主可加入/移除電腦（Bot）補位與一鍵再來一局。
- **本機離線模式**：不需連線也可遊玩「單人 vs 3 電腦」或「雙人同機 + 2 電腦」。
- **經典村莊 10 機制**：轉角滑行輔助、可推動木箱、可隱身草叢、水球連鎖引爆、困泡泡倒數與自救針、碰泡泡爆人。
- **操作方式**：
  - 單人 / 連線：`W A S D` 或 `方向鍵` 移動、`空白鍵` 放水球、`Shift` / `1` 用針自救
  - 雙人同機 2P：`方向鍵` 移動、`Enter` 放水球、`K` 用針自救
  - 手機版：內建觸控方向鍵與水球/針按鈕

## 本機啟動方式
```bash
npm install
npm start
```
啟動後開啟瀏覽器前往 `http://localhost:3000`。
