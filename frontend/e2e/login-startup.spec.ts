import { test, expect } from '@playwright/test';
import { studentApi } from './student-api';

test('login hydrates and finishes checking an anonymous session', async ({ page }) => {
  const runtimeErrors: string[] = [];
  let sessionRequests = 0;
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.route('**/api/v1/auth/me', route => {
    sessionRequests++;
    return route.fulfill({ status: 401, contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'AUTH_REQUIRED', message: 'Authentication required' } }) });
  });
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByLabel('Mã số sinh viên', { exact: true })).toBeEnabled();
  expect(sessionRequests).toBeGreaterThan(0);
  expect(runtimeErrors).toEqual([]);
});

test('password login stays on DormFlow without invoking passkeys or external sign-in', async ({ page }) => {
  const nativeCredentialCalls: string[] = [];
  const popups: string[] = [];
  const externalNavigations: string[] = [];
  await page.exposeFunction('recordCredentialRequest', (method: string) => nativeCredentialCalls.push(method));
  await page.addInitScript(() => {
    if (!navigator.credentials) return;
    for (const method of ['get', 'create'] as const) {
      Object.defineProperty(navigator.credentials, method, { configurable: true, value: async () => {
        const record = Reflect.get(window, 'recordCredentialRequest') as (method: string) => Promise<void>;
        await record(method);
        throw new Error('Unexpected Credential Management API request from application');
      } });
    }
  });
  page.on('popup', popup => popups.push(popup.url()));
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && /^https?:/.test(frame.url())
      && new URL(frame.url()).hostname !== '127.0.0.1') externalNavigations.push(frame.url());
  });
  const state = await studentApi(page, { session: false });
  await page.goto('/login');
  await page.getByLabel('Mã số sinh viên', { exact: true }).fill('SV0001');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('FakeOnly#2026');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole('heading', { name: /Xin chào/ })).toBeVisible();
  expect(state.calls.some(call => call.path === '/api/v1/auth/login')).toBe(true);
  expect(nativeCredentialCalls).toEqual([]);
  expect(popups).toEqual([]);
  expect(externalNavigations).toEqual([]);
});
