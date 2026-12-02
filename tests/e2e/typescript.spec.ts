import { test, expect, type Page } from '@playwright/test';
import { setEditorCode } from './helpers';

const INVOICE_CORRECT_TS = `interface Ledger { seen: Set<number> }

function containsDuplicate(nums: number[]): boolean {
  const ledger: Ledger = { seen: new Set<number>() };
  for (const n of nums) {
    if (ledger.seen.has(n)) return true;
    ledger.seen.add(n);
  }
  return false;
}`;

function editorText(page: Page): Promise<string> {
  return page.locator('.cm-host').evaluate(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (el) => (el as unknown as { cmView: any }).cmView.state.doc.toString(),
  );
}

async function openTypeScript(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Twice-Paid Invoice/ }).click();
  await page.getByRole('button', { name: 'TypeScript', exact: true }).click();
  await expect(page.getByTestId('run-button')).toBeEnabled();
}

test('seeds the editor with the TypeScript signature', async ({ page }) => {
  await openTypeScript(page);
  expect(await editorText(page)).toContain(
    'function containsDuplicate(nums: number[]): boolean',
  );
});

test('runs an annotated TypeScript solution to all-pass', async ({ page }) => {
  await openTypeScript(page);
  await setEditorCode(page, INVOICE_CORRECT_TS);
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');

  // Solved in TS → the catalog row carries the TS badge.
  await page.getByRole('button', { name: /All problems/ }).click();
  const row = page.getByRole('button', { name: /Twice-Paid Invoice/ });
  await expect(row.locator('.solved-seal')).toBeVisible();
  await expect(row.getByText('TS', { exact: true })).toBeVisible();

  // Code persists across a reload, and TypeScript stays selected.
  await page.reload();
  await page.getByRole('button', { name: /Twice-Paid Invoice/ }).click();
  await expect(
    page.getByRole('button', { name: 'TypeScript', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(await editorText(page)).toContain('interface Ledger');
});

test('shows failing cases for a wrong TypeScript solution', async ({ page }) => {
  await openTypeScript(page);
  await setEditorCode(
    page,
    'function containsDuplicate(nums: number[]): boolean { return false; }',
  );
  await page.getByTestId('run-button').click();
  await expect(page.locator('.results-summary.fail')).toBeVisible();
  await expect(page.locator('.case.fail').first()).toBeVisible();
});

test('reports a TypeScript syntax error', async ({ page }) => {
  await openTypeScript(page);
  await setEditorCode(page, 'function containsDuplicate(nums: number[] {');
  await page.getByTestId('run-button').click();
  await expect(page.getByText(/TypeScript syntax error/)).toBeVisible();
});

const INVOICE_WITH_TYPE_ERROR = `function containsDuplicate(nums: number[]): boolean {
  const label: number = 'ledger';
  return new Set(nums).size !== nums.length;
}`;

test('type errors are underlined and listed, but the tests still run', async ({
  page,
}) => {
  await openTypeScript(page);
  await setEditorCode(page, INVOICE_WITH_TYPE_ERROR);

  // As-you-type lint (the checker boots in the background on first use).
  await expect(page.locator('.cm-lintRange-error')).toBeVisible({
    timeout: 20_000,
  });

  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
  const typeErrors = page.getByTestId('type-errors');
  await expect(typeErrors).toContainText('line 2');
  await expect(typeErrors).toContainText(
    "Type 'string' is not assignable to type 'number'",
  );
});

test('a solution that drifts from the signature is reported', async ({ page }) => {
  await openTypeScript(page);
  await setEditorCode(
    page,
    `function containsDuplicate(nums: string): boolean {
  return new Set(nums).size !== nums.length;
}`,
  );
  await page.getByTestId('run-button').click();
  await expect(page.getByTestId('type-errors')).toContainText(
    "doesn't match the expected signature",
    { timeout: 20_000 },
  );
});

test('a well-typed solution shows no type errors', async ({ page }) => {
  await openTypeScript(page);
  await setEditorCode(page, INVOICE_CORRECT_TS);
  await page.getByTestId('run-button').click();
  await expect(page.locator('.solved-banner')).toContainText('6/6 passed');
  // Wait for the verdict, so an empty list means "clean", not "not yet".
  await expect(page.locator('.results[data-typecheck="checked"]')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator('.cm-lintRange-error')).toHaveCount(0);
  await expect(page.getByTestId('type-errors')).toHaveCount(0);
});
