import { expect, test, type Page, type Route } from '@playwright/test';
import fixtures from '@test-workflow/virtual-room-contracts/fixtures/rest' with { type: 'json' };

type Handler = (route: Route) => Promise<void>;

const loginFailedMessage = 'เข้าสู่ระบบไม่ได้ กรุณาตรวจว่า API เปิดอยู่แล้วลองอีกครั้ง';
const apiDownMessage = 'ติดต่อ API ไม่ได้ กรุณาตรวจว่า API เปิดอยู่';
const invalidMessage = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';

function deferred() {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  return { gate, release };
}

async function mockAuth(page: Page, handlers: { me?: Handler; login?: Handler } = {}) {
  const calls = { login: 0 };
  await page.route('**/api/v1/auth/*', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').pop();
    if (endpoint === 'me') {
      await (handlers.me ?? (r => r.fulfill({ status: 401, json: fixtures.expiredSession })))(route);
    } else if (endpoint === 'login') {
      calls.login++;
      await (handlers.login ?? (r => r.fulfill({ json: fixtures.loginSuccess })))(route);
    } else if (endpoint === 'logout') {
      await route.fulfill({ status: 204 });
    } else {
      await route.abort();
    }
  });
  return calls;
}

function form(page: Page) {
  return {
    email: page.getByLabel('อีเมล'),
    password: page.getByLabel('รหัสผ่าน'),
    submit: page.getByRole('button', { name: 'เข้าสู่ระบบ' }),
    alert: page.getByRole('alert'),
  };
}

async function fill(page: Page, email: string, password: string) {
  await form(page).email.fill(email);
  await form(page).password.fill(password);
}

test('TC-01 shows the login form when there is no session', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/');
  const f = form(page);
  await expect(page.getByRole('heading', { name: 'เข้าสู่ห้อง' })).toBeVisible();
  await expect(f.email).toBeVisible();
  await expect(f.password).toBeVisible();
  await expect(f.submit).toBeEnabled();
  await expect(f.alert).toBeHidden();
});

test('TC-02 an empty form is not sent to the API', async ({ page }) => {
  const calls = await mockAuth(page);
  await page.goto('/');
  await form(page).submit.click();
  await expect(page.getByRole('heading', { name: 'เข้าสู่ห้อง' })).toBeVisible();
  expect(calls.login).toBe(0);
});

test('TC-03 a malformed email is not sent to the API', async ({ page }) => {
  const calls = await mockAuth(page);
  await page.goto('/');
  await fill(page, 'not-an-email', fixtures.loginRequest.password);
  await form(page).submit.click();
  expect(await form(page).email.evaluate((input: HTMLInputElement) => input.validity.typeMismatch)).toBe(true);
  expect(calls.login).toBe(0);
});

test('TC-04 submitting twice while a login is pending sends one request', async ({ page }) => {
  const { gate, release } = deferred();
  const calls = await mockAuth(page, {
    login: async route => { await gate; await route.fulfill({ json: fixtures.loginSuccess }); },
  });
  await page.goto('/');
  await fill(page, fixtures.loginRequest.email, fixtures.loginRequest.password);
  await form(page).submit.click();
  await expect(form(page).submit).toBeDisabled();
  await form(page).password.press('Enter');
  release();
  await expect(page).toHaveURL(/\/room$/);
  expect(calls.login).toBe(1);
});

for (const [name, handler] of [
  ['a server error', (route: Route) => route.fulfill({ status: 500, json: { error: { code: 'INTERNAL', message: 'boom' } } })],
  ['a network failure', (route: Route) => route.abort('failed')],
] as const) {
  test(`TC-05 ${name} on login shows a retry message and re-enables the button`, async ({ page }) => {
    await mockAuth(page, { login: handler });
    await page.goto('/');
    await fill(page, fixtures.loginRequest.email, fixtures.loginRequest.password);
    await form(page).submit.click();
    await expect(form(page).alert).toHaveText(loginFailedMessage);
    await expect(form(page).submit).toBeEnabled();
    await expect(page).not.toHaveURL(/\/room$/);
  });
}

test('TC-06 an unreachable API at start-up shows the login with an API message', async ({ page }) => {
  await mockAuth(page, { me: route => route.abort('failed') });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'เข้าสู่ห้อง' })).toBeVisible();
  await expect(form(page).alert).toHaveText(apiDownMessage);
});

test('TC-07 the error clears on retry and correct credentials enter the room', async ({ page }) => {
  let attempt = 0;
  const { gate, release } = deferred();
  await mockAuth(page, {
    login: async route => {
      attempt++;
      if (attempt === 1) return route.fulfill({ status: 401, json: fixtures.invalidCredentials });
      await gate;
      await route.fulfill({ json: fixtures.loginSuccess });
    },
  });
  await page.goto('/');
  await fill(page, fixtures.loginRequest.email, 'incorrect');
  await form(page).submit.click();
  await expect(form(page).alert).toHaveText(invalidMessage);
  await form(page).password.fill(fixtures.loginRequest.password);
  await form(page).submit.click();
  await expect(form(page).alert).toBeHidden();
  release();
  await expect(page).toHaveURL(/\/room$/);
});

test('TC-08 a successful login shows the user display name in the header', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/');
  await fill(page, fixtures.loginRequest.email, fixtures.loginRequest.password);
  await form(page).submit.click();
  await expect(page.getByRole('banner').getByText(fixtures.loginSuccess.user.displayName)).toBeVisible();
});

test('TC-09 credential fields use the right types and autocomplete hints', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/');
  const f = form(page);
  await expect(f.email).toHaveAttribute('type', 'email');
  await expect(f.email).toHaveAttribute('autocomplete', 'username');
  await expect(f.password).toHaveAttribute('type', 'password');
  await expect(f.password).toHaveAttribute('autocomplete', 'current-password');
});
