import { test, expect } from '@playwright/test';
import { setEditorCode } from './helpers';

const INVOICE_CORRECT = `function containsDuplicate(nums){
  const seen = new Set();
  for (const n of nums) {
    if (seen.has(n)) return true;
    seen.add(n);
  }
  return false;
}`;

const INVOICE_WRONG = `function containsDuplicate(nums){ return false; }`;

test('runs a correct JS solution to all-pass', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Twice-Paid Invoice/ }).click();

  await expect(page.locator('.cm-host')).toBeVisible();
  await setEditorCode(page, INVOICE_CORRECT);
  await page.getByTestId('run-button').click();

  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
});

test('shows failing cases with expected vs actual for a wrong solution', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Twice-Paid Invoice/ }).click();

  await setEditorCode(page, INVOICE_WRONG);
  await page.getByTestId('run-button').click();

  await expect(page.locator('.results-summary.fail')).toBeVisible();
  await expect(page.locator('.case.fail').first()).toBeVisible();
  await expect(page.locator('.case-diff').first()).toContainText('expected');
});
