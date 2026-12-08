import { test, expect } from '@playwright/test';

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
