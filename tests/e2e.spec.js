// tests/e2e.spec.js
import { test, expect } from '@playwright/test';

test.describe('Mwende Financials E2E Verification', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the local server running in the background (port 8788)
    await page.goto('http://localhost:8788');
    // Wait for the app to fetch resources and build
    await page.waitForTimeout(1500); 
  });

  test('should display Dashboard statistics correctly', async ({ page }) => {
    // Check main header title
    await expect(page.locator('h1')).toHaveText(/Financial Dashboard/i);

    // Verify main stat cards are visible and populated
    const revenueCard = page.locator('text=Consolidated Revenue');
    await expect(revenueCard).toBeVisible();

    const netIncomeCard = page.locator('text=Net Income for Period');
    await expect(netIncomeCard).toBeVisible();

    // Verify Trial Balance table exists
    const tableHeader = page.locator('text=Account Group');
    await expect(tableHeader).toBeVisible();
  });

  test('should navigate tabs and render KPMG Audit Report', async ({ page }) => {
    // Click on Ingestion Tab
    await page.click('text=Document Center');
    await expect(page.locator('h1')).toHaveText(/Intelligent Document Ingestion/i);
    
    // Check mock documents list
    await expect(page.locator('text=Seeded Sample Documents')).toBeVisible();

    // Click on Ledger Tab
    await page.click('text=General Ledger');
    await expect(page.locator('h1')).toHaveText(/Double-Entry Ledger/i);
    await expect(page.locator('text=Journal Splitting Entries')).toBeVisible();

    // Click on KPMG Tab
    await page.click('text=KPMG Audit Print');
    
    // Check that auditor opinion is present
    await expect(page.locator('text=Independent Auditors\' Report')).toBeVisible();
    await expect(page.locator('h2:has-text("Statement of Financial Position")')).toBeVisible();
  });
});
