# แผน TDD — เลือกสีธีมที่หน้า Login (test-workflow-web) + บั๊กที่ฝังไว้สำหรับเทสโฟลว์ ClickUp

## Context
ผู้ใช้ต้องการเทสโฟลว์ ClickUp ทั้ง 2 แบบ: (B) QA fail → กลับไปแก้ด้วย ClickUp ID เดิม และ (A) เจอบั๊กหลัง done → เปิดการ์ด Bug ใหม่
จึงต้องมีฟีเจอร์เล็ก ๆ ที่มีบั๊กจริงซึ่ง **CI ผ่าน แต่คนเทสเจอ** — ฟีเจอร์ที่เลือกคือ "ผู้ใช้เลือกสีธีมได้ที่หน้า login"

สภาพโค้ดปัจจุบัน (repo `test-workflow-web`, branch `develop` สะอาด, origin = fork `namasawee123`, upstream = `boy-thairun`):
- หน้า login สร้างด้วย string HTML ใน `showLogin()` ที่ `src/app/main.ts`, หน้า room ใน `showRoom()`
- สีทั้งหมดมาจาก CSS vars ใน `:root` ของ `src/app/style.css` (`--accent`, `--dark`, `--surface`, …)
- เทสต์: vitest (`tests/**/*.test.ts`, ไม่มี jsdom) และ Playwright (`tests/e2e/*.spec.ts`, mock API ด้วย `page.route` + fixtures เหมือน `tests/e2e/auth.spec.ts`)
- ClickUp MCP ไม่ได้เชื่อมใน session นี้ → ผู้ใช้สร้างการ์ดเอง

## ฟีเจอร์ที่จะทำ
- ที่หน้า login มีกลุ่มปุ่มสี `role=radiogroup` ชื่อ **"สีธีม"** มี 4 สี: เขียว (`green`, ค่าเริ่มต้น = สีปัจจุบัน), ฟ้า (`blue`), ม่วง (`purple`), ส้ม (`orange`) — ใช้ `<input type="radio">` จริง (คีย์บอร์ดใช้ได้ฟรี)
- เลือกแล้ว ตั้ง `document.documentElement.dataset.theme = <id>` → CSS `:root[data-theme="blue"] { --accent…; --dark…; --surface… }` override สี
- จำค่าใน `localStorage` key `vr-theme`; โหลดหน้าแล้วใช้ธีมที่จำไว้ (ทั้งหน้า login และ room)
- โมดูลใหม่ pure function ทดสอบด้วย vitest ได้โดยไม่ต้องมี DOM: `src/theme/theme.ts`
  - `THEMES` (id + label ไทย), `DEFAULT_THEME = 'green'`
  - `loadTheme(storage: Pick<Storage,'getItem'>): ThemeId` — storage throw → คืน default
  - `saveTheme(storage, id)`, `applyTheme(root: { dataset: DOMStringMap }, id)`

## ไฟล์ที่ส่งมอบ (หลังอนุมัติแผน)
1. `Implementation/login-theme-spec.md` — สเปก TDD (รูปแบบเดียวกับ `Implementation/ui-for-login-spec.md`: ไทย, ตาราง) **ไม่ระบุบั๊กที่ฝังไว้** (รายการบั๊กอยู่ในแผนนี้ + QA checklist เท่านั้น)
2. Phase RED: `tests/theme/theme.test.ts`, `tests/e2e/theme.spec.ts`
3. Phase GREEN: `src/theme/theme.ts`, แก้ `src/app/main.ts`, `src/app/style.css`

Owned Paths: `src/theme/**`, `src/app/**`, `tests/theme/**`, `tests/e2e/theme.spec.ts`, `Implementation/login-theme-spec.md`

## TDD Matrix (เทสต์ที่จะเขียนใน RED)
| TC | ชั้น | Scenario | Expected |
|---|---|---|---|
| U-01 | unit | `THEMES` | มี 4 id: green, blue, purple, orange; default = green |
| U-02 | unit | `loadTheme` storage ว่าง | `'green'` |
| U-03 | unit | `loadTheme` มีค่า `'blue'` | `'blue'` |
| U-04 | unit | `loadTheme` storage throw | `'green'` |
| U-05 | unit | `saveTheme(s,'purple')` | เรียก `setItem('vr-theme','purple')` |
| U-06 | unit | `applyTheme(root,'orange')` | `root.dataset.theme === 'orange'` |
| E-01 | e2e | เปิด `/` (me=401) | เห็น radiogroup "สีธีม" 4 ตัว, "เขียว" checked |
| E-02 | e2e | คลิก "ฟ้า" | `<html data-theme="blue">` และสีพื้นปุ่ม "เข้าสู่ระบบ" เปลี่ยนจากเดิม |
| E-03 | e2e | เลือก "ฟ้า" แล้ว reload | `<html data-theme="blue">` |
| E-04 | e2e | เลือก "ม่วง" แล้ว login | หน้า room มี `<html data-theme="purple">` |

RED ที่คาดหวัง: unit ล้มเพราะ import `src/theme/theme.ts` ไม่เจอ → ต้องทำ stub ที่ export ได้แต่คืนค่าผิด เพื่อให้ล้มด้วยเหตุผลทางพฤติกรรม (ตาม skill: ห้ามล้มเพราะ syntax/import); e2e ล้มเพราะหา radiogroup ไม่เจอ

## 🐞 บั๊กที่ฝังไว้ (ตั้งใจ — ไม่อยู่ใน matrix จึงผ่าน CI)
| บั๊ก | ใช้เทสโฟลว์ | ฝังอย่างไรใน GREEN | วิธีเห็น (QA) |
|---|---|---|---|
| **BUG-1** ปุ่มสีที่ checked ไม่ตรงธีมหลัง reload | **แบบ B** QA fail → การ์ดเดิม | template ใน `showLogin()` ใส่ `checked` ตายตัวที่ "เขียว" แทนการเช็กจาก `loadTheme()` (E-03 เช็กแค่ `data-theme` ไม่เช็ก checked) | เลือก "ฟ้า" → reload → หน้าเป็นสีฟ้าแต่วงกลมเลือกอยู่ที่ "เขียว" |
| **BUG-2** logout แล้วธีมเด้งกลับเป็นเขียว | **แบบ A** การ์ด Bug ใหม่ | handler logout ใน `showRoom()` เรียก `applyTheme(root, DEFAULT_THEME)` "เพื่อล้าง state" แต่ไม่ล้าง storage | เลือก "ส้ม" → login → logout → หน้า login กลายเป็นเขียว; กด reload กลับเป็นส้ม |

## ลำดับการเทสโฟลว์ ClickUp
**เตรียม:** ผู้ใช้สร้างการ์ด Feature ใน list `test-workflowe-agent` (สมมติ `DEV-AAAA`), assign ตัวเอง, ให้ lead ย้ายเป็น `ready`

1. `เริ่มงาน DEV-AAAA` → branch `feat/DEV-AAAA-login-theme-picker` จาก `upstream/develop`
2. **RED**: เขียนสเปก + เทสต์ตาม matrix + stub → `pnpm test` / `pnpm test:e2e` ล้มตามคาด → commit (trailer `ClickUp-Task: DEV-AAAA`) → push fork → Draft PR เข้า `develop` → ✅ `in progress` → **หยุดรอ Dev**
3. **GREEN** (เมื่อ Dev สั่ง): implement พร้อม BUG-1 + BUG-2 → `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` ผ่าน → `gh pr ready` → ✅ `in review`
4. (ทางเลือก) reviewer กด Request changes → ✅ กลับ `in progress` → แก้เล็กน้อย → ready ใหม่
5. Approve → ✅ `ready to merge` → lead merge → ✅ `testing`
6. **แบบ B:** QA ย้าย `qa test` → เจอ BUG-1 → ย้ายกลับ `in progress` เอง → branch ใหม่ `fix/DEV-AAAA-theme-radio-checked` → RED: เพิ่ม E-05 "reload แล้ว radio ที่ checked = ธีมที่จำไว้" (ล้ม) → GREEN: template ใช้ `loadTheme()` → PR → merge → `testing` → QA ผ่าน → `ready to release` → `done`
7. **แบบ A:** หลัง `done` "เจอ" BUG-2 → สร้างการ์ด Type `Bug` ใหม่ `DEV-BBBB` ลิงก์ DEV-AAAA → `ready` → `เริ่มงาน DEV-BBBB` → `fix/DEV-BBBB-theme-reset-on-logout` → RED: E-06 "logout แล้วธีมยังเป็นค่าเดิม" (ล้ม) → GREEN: ลบ `applyTheme(DEFAULT)` ออกจาก logout → เดินโฟลว์ปกติจน `testing`

## Verification
- RED: `pnpm test` และ `pnpm test:e2e` ล้มเฉพาะ U-xx/E-xx ด้วยข้อความ assertion (ไม่ใช่ import/syntax); เทสต์เดิม `auth.spec.ts`, `client.test.ts` ยังผ่าน
- GREEN: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` ผ่านทั้งหมด **ทั้งที่ยังมี BUG-1/BUG-2**
- Manual: `pnpm dev` แล้วทำตามคอลัมน์ "วิธีเห็น" ของ BUG-1/BUG-2 ต้องเจอบั๊กจริง
- หลังแก้แต่ละบั๊ก: เทสต์ใหม่ (E-05/E-06) ล้มก่อนแก้ และผ่านหลังแก้
- ตรวจ ClickUp ว่าสถานะเปลี่ยนตามแต่ละขั้นในหัวข้อ "ลำดับการเทสโฟลว์"
