# แผน TDD — UI หน้าล็อกอิน (test-workflow-web)

## Context
ผู้ใช้ต้องการแผนเทสต์แบบสั้นสำหรับ UI หน้าล็อกอินของ repo web เท่านั้น (ไม่ทำ implementation)
สถานะปัจจุบัน: หน้าล็อกอินมีอยู่แล้วใน `src/app/main.ts` (`showLogin`) และ client ใน `src/auth/client.ts`
เทสต์ที่มีแล้ว: `tests/auth/client.test.ts` (unit ของ client) และ `tests/e2e/auth.spec.ts` (login สำเร็จ+refresh, รหัสผิด, ลิงก์ตรง /room, logout)
ช่องว่าง: พฤติกรรมของฟอร์มเอง (validation, กันกดซ้ำ, error ฝั่ง network, ล้างข้อความ error) ยังไม่มีเทสต์

## สิ่งที่จะสร้าง
ไฟล์เดียว: `Implementation/login-ui-spec.md` (รูปแบบเดียวกับ `Implementation/virtual-room-web-spec.md` — ภาษาไทย, ตาราง)
เนื้อหา: บริบทสั้น, เครื่องมือ, TDD Matrix, ลำดับ RED → GREEN → REFACTOR, คำสั่งตรวจ

## เครื่องมือ
- ใช้ **Playwright** (`tests/e2e/login.spec.ts`) — มีอยู่แล้ว ไม่ต้องเพิ่ม dependency (vitest ยังไม่มี jsdom)
- mock API ด้วย `page.route('**/api/v1/auth/*')` + fixtures จาก `@test-workflow/virtual-room-contracts/fixtures/rest` เหมือน `tests/e2e/auth.spec.ts`
- หา element ด้วย role/label ภาษาไทย: `อีเมล`, `รหัสผ่าน`, ปุ่ม `เข้าสู่ระบบ`, heading `เข้าสู่ห้อง`, `role=alert`

## TDD Matrix (ใหม่ — ไม่ซ้ำกับ auth.spec.ts)
| TC | Scenario | Expected |
|---|---|---|
| TC-01 | เปิด `/` ขณะ `/auth/me` = 401 | เห็น heading `เข้าสู่ห้อง`, ช่องอีเมล/รหัสผ่าน, ปุ่ม `เข้าสู่ระบบ`; alert ซ่อนอยู่ |
| TC-02 | กดเข้าสู่ระบบโดยช่องว่าง | ไม่มี request ไป `/auth/login` (HTML `required`) |
| TC-03 | อีเมลรูปแบบผิด | ไม่มี request ไป `/auth/login` |
| TC-04 | กดส่งซ้ำระหว่างรอ response (route หน่วงเวลา) | ปุ่ม disabled และมี login request แค่ 1 ครั้ง |
| TC-05 | `/auth/login` ตอบ 500 หรือ network abort | alert `เข้าสู่ระบบไม่ได้ กรุณาตรวจว่า API เปิดอยู่แล้วลองอีกครั้ง`, ปุ่มกลับมากดได้ |
| TC-06 | `/auth/me` abort ตอนโหลดหน้า | หน้าล็อกอินแสดง alert `ติดต่อ API ไม่ได้ กรุณาตรวจว่า API เปิดอยู่` |
| TC-07 | รหัสผิดก่อน แล้วกรอกถูก | alert หายตอนส่งใหม่ และเข้า `/room` ได้ |
| TC-08 | ล็อกอินสำเร็จ | ชื่อ `displayName` จาก fixture แสดงที่ header |
| TC-09 | ช่องรหัสผ่าน | `type=password`, autocomplete ถูกต้อง (`username` / `current-password`) |

(เคสที่มีแล้วใน auth.spec.ts: login+refresh, รหัสผิด, ลิงก์ตรง, logout — อ้างอิงไว้ ไม่เขียนซ้ำ)

## ลำดับงาน (ตาม AGENTS.md)
1. RED: เขียน `tests/e2e/login.spec.ts` ตาม matrix → รัน `pnpm test:e2e` ยืนยันว่าเคสที่ล้มล้มเพราะพฤติกรรม ไม่ใช่ syntax → Draft PR เข้า `develop` แล้วรอ Dev
   - หมายเหตุ: โค้ดปัจจุบันน่าจะผ่านหลายเคสแล้ว (characterization) ให้ระบุในสเปกว่าเคสไหนเป็น regression guard
2. GREEN: แก้เฉพาะ `src/app/**`, `src/auth/**` ให้เคสที่ล้มผ่าน
3. REFACTOR + `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e`

Owned Paths: `tests/e2e/login.spec.ts`, `src/app/**`, `src/auth/**`

## Verification
- เปิดไฟล์ `Implementation/login-ui-spec.md` ตรวจว่า TC-01..09 ครบและอ้าง selector/ข้อความตรงกับ `src/app/main.ts`
