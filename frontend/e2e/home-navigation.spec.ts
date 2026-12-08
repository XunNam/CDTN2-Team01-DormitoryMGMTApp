import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';
import { managementApi } from './management-api';
import { studentApi } from './student-api';

const roles = [
  { name: 'ADMIN', route: '/admin/accounts', setup: mockApi },
  { name: 'BQL', route: '/management', setup: managementApi },
  { name: 'SV', route: '/student', setup: studentApi },
];
for (const width of [1440, 390]) {
  test(`login links to the public home at width ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await studentApi(page, { session: false });
    await page.goto('/login');
    const home = page.getByRole('link', { name: 'Về trang chủ', exact: true });
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute('href', '/');
    await home.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: /Chỗ ở an tâm/ })).toBeVisible();
  });

  for (const role of roles) {
    test(`${role.name} home link precedes password change and preserves session at width ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 960 });
      const state = await role.setup(page);
      await page.goto(role.route);
      const home = page.getByRole('link', { name: 'Về trang chủ', exact: true });
      await expect(home).toBeVisible();
      await expect(home).toHaveAttribute('href', '/');
      await expect(home.locator('xpath=following-sibling::*[1]')).toHaveText('Đổi mật khẩu');
      await home.click();
      await expect(page.getByRole('heading', { name: /Chỗ ở an tâm/ })).toBeVisible();
      expect(state.calls.filter(call => call.path === '/api/v1/auth/logout')).toHaveLength(0);
      await page.goto(role.route);
      await expect(page.getByRole('link', { name: 'Đổi mật khẩu', exact: true })).toBeVisible();
    });
  }
}
