import { test, expect, type Page } from '@playwright/test';
import { setEditorCode } from './helpers';

// ruby.wasm boot fetches a multi-MB binary and compiles it — allow generous time.
test.describe.configure({ timeout: 60_000 });

/** Open a problem, switch to Ruby, and wait for the VM to finish loading. */
async function openRuby(page: Page, problemName: RegExp) {
  await page.goto('/');
  await page.getByRole('button', { name: problemName }).click();
  await page.getByRole('button', { name: 'Ruby', exact: true }).click();
  // Run is disabled while the runtime loads; enabled once ready.
  await expect(page.getByTestId('run-button')).toBeEnabled({ timeout: 55_000 });
}

test('runs a correct Ruby solution to all-pass', async ({ page }) => {
  await openRuby(page, /Twice-Paid Invoice/);
  await setEditorCode(
    page,
    `def contains_duplicate(nums)
  seen = {}
  nums.each do |n|
    return true if seen.key?(n)
    seen[n] = true
  end
  false
end`,
  );
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
});

test('shows failing cases for a wrong Ruby solution', async ({ page }) => {
  await openRuby(page, /Twice-Paid Invoice/);
  await setEditorCode(page, `def contains_duplicate(nums)\n  false\nend`);
  await page.getByTestId('run-button').click();
  await expect(page.locator('.results-summary.fail')).toBeVisible();
  await expect(page.locator('.case.fail').first()).toBeVisible();
});

test('captures Ruby puts output as stdout', async ({ page }) => {
  await openRuby(page, /Twice-Paid Invoice/);
  await setEditorCode(
    page,
    `def contains_duplicate(nums)
  puts "searching the scroll"
  nums.uniq.length != nums.length
end`,
  );
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
  await expect(page.locator('.stdout')).toContainText('searching the scroll');
});
