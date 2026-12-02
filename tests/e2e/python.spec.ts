import { test, expect, type Page } from '@playwright/test';
import { setEditorCode } from './helpers';

// Pyodide boot fetches a multi-MB runtime and compiles it — allow generous time.
test.describe.configure({ timeout: 90_000 });

/** Open a problem, switch to Python, and wait for the VM to finish loading. */
async function openPython(page: Page, problemName: RegExp) {
  await page.goto('/');
  await page.getByRole('button', { name: problemName }).click();
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  // Run is disabled while the runtime loads; enabled once ready.
  await expect(page.getByTestId('run-button')).toBeEnabled({ timeout: 80_000 });
}

test('runs a correct Python solution to all-pass', async ({ page }) => {
  await openPython(page, /Twice-Paid Invoice/);
  await setEditorCode(
    page,
    `def contains_duplicate(nums):
    seen = set()
    for n in nums:
        if n in seen:
            return True
        seen.add(n)
    return False`,
  );
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
});

test('shows failing cases for a wrong Python solution', async ({ page }) => {
  await openPython(page, /Twice-Paid Invoice/);
  await setEditorCode(page, `def contains_duplicate(nums):\n    return False`);
  await page.getByTestId('run-button').click();
  await expect(page.locator('.results-summary.fail')).toBeVisible();
  await expect(page.locator('.case.fail').first()).toBeVisible();
});

test('captures Python print output as stdout', async ({ page }) => {
  await openPython(page, /Twice-Paid Invoice/);
  await setEditorCode(
    page,
    `def contains_duplicate(nums):
    print("searching the scroll")
    return len(set(nums)) != len(nums)`,
  );
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
  await expect(page.locator('.stdout')).toContainText('searching the scroll');
});
