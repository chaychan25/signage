============================================================
คู่มือการติดตั้งและย้าย Server ระบบ Digital Signage
============================================================

1. เตรียมเครื่อง Server ใหม่
   - ดาวน์โหลดและติดตั้ง Node.js (เวอร์ชัน 18 ขึ้นไป) จาก https://nodejs.org

2. ย้ายไฟล์โปรเจกต์
   - ก๊อปปี้โฟลเดอร์ Signage ทั้งหมดไปวางบนเครื่อง Server ใหม่ (เช่น C:\Signage)

3. กรณีเป็นการโคลนจาก GitHub ใหม่ (ยังไม่มี node_modules และ client\dist)
   เปิด PowerShell แล้วรันคำสั่งทีละบรรทัด:
   cd C:\Signage\server
   npm install

   cd C:\Signage\client
   npm install
   npm run build

   (หมายเหตุ: ถ้าก๊อปปี้โฟลเดอร์จากเครื่องเดิมมาทั้งชุด สามารถข้ามข้อ 3 ไปข้อ 4 ได้เลย)

4. วิธีรัน Server
   เปิด PowerShell แล้วรัน:
   cd C:\Signage\server
   node index.js

   เมื่อรันสำเร็จ หน้าจอจะแสดง IP ของเครื่อง เช่น:
   LAN/Wi-Fi: http://192.168.x.x:3001

   * แนะนำ: ถ้ารันใช้งานจริง ควรให้รันค้างไว้ตลอดเวลาด้วย PM2:
     npm install -g pm2
     pm2 start C:\Signage\server\index.js --name signage
     pm2 save

5. เปิด Windows Firewall (เพื่อให้เครื่องอื่น / กล่อง Android เชื่อมต่อได้)
   - เปิด Windows Defender Firewall with Advanced Security
   - เลือก Inbound Rules > New Rule...
   - เลือก Port > Next > เลือก TCP > ใส่ช่อง Specific local ports: 3001
   - เลือก Allow the connection > Next > ตั้งชื่อ Signage 3001 > Finish

6. การเข้าใช้งาน
   - หน้าจัดการ (Admin): เปิดเบราว์เซอร์ไปที่ http://<IP-ของ-Server>:3001
   - หน้าจอแสดงผล (Player): http://<IP-ของ-Server>:3001/player/screen-1

7. การตั้งค่าบนกล่อง Android (แอป Signage Player)
   - เปิดแอป Signage Player
   - กดปุ่ม Back (ย้อนกลับ) หรือ OK (ตรงกลางรีโมท)
   - กรอก URL ของเครื่อง Server ใหม่ เช่น http://192.168.1.50:3001/player/screen-1
   - กด "บันทึกและโหลดใหม่"
============================================================
