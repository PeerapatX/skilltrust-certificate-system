# SkillTrust Academy — Blockchain Digital Certificate Verification

เว็บ dApp สำหรับออกและตรวจสอบใบรับรองการอบรมบน Ethereum Sepolia โดยเก็บข้อมูลส่วนบุคคลไว้นอกบล็อกเชน และบันทึกเฉพาะ hash/สถานะบน Ethereum

## ความสามารถ

- สร้างหลักสูตรและดูรายการหลักสูตร
- ออกใบรับรองพร้อมรหัสอ้างอิง, วันออก, ชื่อผู้เรียน และหลักสูตร
- คำนวณ SHA-256 hash จากข้อมูลใบรับรอง แล้วบันทึก hash ใน smart contract
- ตรวจสอบด้วยรหัสหรือ QR ผ่าน RPC สาธารณะ โดยไม่ต้องเชื่อม Wallet
- เพิกถอนใบรับรอง พร้อมบันทึกผู้เพิกถอนและเหตุผล
- หน้าสรุปใบรับรองของผู้ดูแล
- จำกัดการออกและเพิกถอนให้ wallet ที่เป็น owner ของ Contract

## เชื่อมต่อ Sepolia ที่ deploy แล้ว

หน้าเว็บตั้งค่า contract address `0x13B2429750b59aB92fA282354E318000C068774d` และ ABI ตามข้อมูลที่ให้มาแล้ว ใช้ MetaMask และ ethers.js v6 ผ่าน CDN

1. เปิด terminal ในโฟลเดอร์นี้ แล้วรัน `python -m http.server 8000`
2. เปิด `http://localhost:8000` และติดตั้ง/ปลดล็อก MetaMask
3. กด “เชื่อมต่อ Wallet”; หน้าเว็บจะขอสลับ MetaMask ไป Sepolia
4. ใช้ address ที่เป็น `owner` ของ contract เพื่อออกหรือเพิกถอนใบรับรอง
5. ผู้ตรวจสอบใส่รหัสหรือสแกน QR เพื่ออ่านสถานะจาก Sepolia; ไม่ต้องเชื่อม Wallet

ธุรกรรมออก/เพิกถอนมีค่า gas บน Sepolia และต้องยืนยันใน MetaMask. QR บรรจุข้อมูลใบรับรองสำหรับคำนวณ hash; ชื่อผู้เรียนและหลักสูตรจึงอ่านได้จาก QR แต่ไม่ได้ถูกบันทึกบน chain. ข้อมูลใบรับรองฉบับเต็มจะอยู่ใน localStorage ของเบราว์เซอร์ผู้ออกด้วย.

ไม่มีข้อมูลใบรับรองตัวอย่าง. Dashboard เก็บข้อมูลผู้เรียน/หลักสูตรที่ออกใน localStorage ของเบราว์เซอร์ผู้ออกเพื่อแสดงรายละเอียด; การตรวจด้วยรหัสจะอ่าน event และสถานะจาก Sepolia โดยตรง. QR มีข้อมูลที่ผู้รับต้องใช้ยืนยัน hash จึงพกพาใบรับรองข้ามอุปกรณ์ได้. หลักสูตรและ metadata dashboard ยังไม่ sync ระหว่างอุปกรณ์ เพราะโปรเจกต์นี้ไม่มี backend/database.

การโหลด ethers.js, QR reader และ QR generator ใช้ CDN; QR ถูกสร้างในเบราว์เซอร์และไม่ได้ส่งข้อมูลใบรับรองไปสร้างภาพกับบริการภายนอก. ก่อนใช้งานจริงควร pin/package dependencies locally, verify contract address/owner/bytecode, และ review security/privacy.

## Smart contract

`contracts/CertificateRegistry.sol` เป็น source ของสัญญา Solidity 0.8.24. หน้าเว็บเชื่อมกับ address ที่ deploy ให้มาแล้วบน Sepolia.

ข้อควรคำนึงด้านข้อมูล: ห้ามใส่ชื่อ, อีเมล, เลขประจำตัว หรือข้อมูลส่วนบุคคลใน event หรือ storage สาธารณะบน chain. สัญญานี้เก็บ hash, เวลาออก, สถานะ และ address ผู้ดำเนินการเท่านั้น.

## รูปแบบข้อมูลที่นำไป hash

ใช้ JSON ที่เรียงคีย์คงที่: `{id, learnerName, courseName, issuedAt}` จากนั้น SHA-256 แบบ UTF-8. หากระบบจริงเปลี่ยนรูปแบบ JSON, timezone หรือการ normalize ข้อความ จะได้ hash คนละค่า; ให้ตรึง schema และทดสอบร่วมกันก่อน deploy.

## โครงสร้าง

- `index.html` — UI ภาษาไทย
- `styles.css` — รูปแบบ responsive
- `app.js` — wallet, Sepolia RPC, hashing, QR, ตรวจสอบและเพิกถอน
- `contracts/CertificateRegistry.sol` — Solidity contract

Sepolia เป็น testnet; การใช้งานจริงกับผู้เรียนต้องมีการตรวจสอบ contract/address/owner, จัดการฐานข้อมูลและสำรองข้อมูล metadata, และ review security/privacy ก่อนนำไป production หรือย้ายไป mainnet.
