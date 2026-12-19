import { expect, test } from '@playwright/test';

test('WP-160 UI-900: Civilopedia links belief and civilization requirements', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('F9');
  const pedia = page.getByRole('dialog', { name: 'Civilopedia' });
  const search = pedia.getByRole('searchbox');
  const article = pedia.getByRole('article');
  await search.fill('Meeting House');
  await pedia.getByRole('button', { name: 'Meeting House', exact: true }).first().click();
  await expect(article.getByRole('button', { name: 'Meeting House', exact: true })).toBeVisible();
  await search.fill('Legion');
  await pedia.getByRole('button', { name: 'Legion', exact: true }).click();
  await expect(article.getByRole('button', { name: 'Rome', exact: true })).toBeVisible();
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  test(`WP-160-AC1 WP-160-AC2 UI-900: browse and search Civilopedia at ${viewport.width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.keyboard.press('F9');
    const pedia = page.getByRole('dialog', { name: 'Civilopedia' });
    const search = pedia.getByRole('searchbox');
    const article = pedia.getByRole('article');
    await search.fill('not a record');
    await expect(pedia.getByText('No matching entries.')).toBeVisible();
    await search.fill('CuLtUrE AnD PoLiCiEs');
    await pedia.getByRole('button', { name: 'Culture and policies', exact: true }).click();
    await expect(article).toContainText('complete Utopia for 450 production');
    await expect(article).not.toContainText('{');
    await page.screenshot({
      path: info.outputPath(`civilopedia-${viewport.width}x${viewport.height}.png`),
    });
    await search.fill('Campus');
    await pedia.getByRole('button', { name: 'Campus', exact: true }).click();
    await article.getByRole('button', { name: 'Writing', exact: true }).click();
    await expect(article.getByRole('heading', { name: 'Writing', exact: true })).toBeVisible();
    await pedia.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(article.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible();
    await pedia.getByRole('button', { name: 'Forward', exact: true }).click();
    await expect(article.getByRole('heading', { name: 'Writing', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(pedia).toBeHidden();
    await page.getByRole('button', { name: 'Civilopedia (F9)' }).click();
    await search.fill('Settler');
    await pedia.getByRole('button', { name: 'Settler', exact: true }).click();
    await article.getByRole('button', { name: 'Show on map' }).click();
    await expect(pedia).toBeHidden();
  });
}
