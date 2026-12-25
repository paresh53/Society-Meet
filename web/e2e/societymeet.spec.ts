import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/Society-Meet/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('all primary workflows and action buttons work end to end', async ({ page }) => {
  // Overview shortcuts and brand navigation
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await page.getByRole('button', { name: /Create a meeting/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Meetings', exact: true })).toBeVisible();

  // Create/select meeting and verify member
  await page.locator('.field-group').filter({ hasText: 'Meeting title' }).locator('input').fill('E2E Test Meeting');
  await page.getByRole('button', { name: /Create meeting/ }).last().click();
  await expect(page.getByRole('status')).toContainText('Meeting created successfully');
  await expect(page.getByText('E2E Test Meeting', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Select meeting' }).first().click();
  await expect(page.getByRole('status')).toContainText('Meeting selected');
  await page.getByRole('button', { name: 'Verify and join' }).click();
  await expect(page.getByRole('status')).toContainText('Verified and joined as Amit Sharma');
  await expect(page.getByText('Member verified for this meeting')).toBeVisible();

  // Member tab, reset action and file chooser control
  await page.locator('.side-nav .nav-item').filter({ hasText: 'Members' }).click();
  await expect(page.getByRole('heading', { name: 'Member master' })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name: 'residents.csv', mimeType: 'text/csv', buffer: Buffer.from('id,name\nO12345,Amit Sharma'),
  });
  await expect(page.getByText(/Selected: residents.csv/)).toBeVisible();
  await page.getByRole('button', { name: 'Reset sample members' }).click();
  await expect(page.getByRole('status')).toContainText('Sample member list restored');

  // Poll create, vote, close
  await page.getByRole('button', { name: 'Polls & Q&A' }).first().click();
  await page.locator('.field-group').filter({ hasText: 'Poll question' }).locator('input').fill('E2E poll?');
  await page.getByRole('button', { name: 'Create poll' }).click();
  await expect(page.getByText('E2E poll?', { exact: true })).toBeVisible();
  const poll = page.locator('article.question-row').filter({ hasText: 'E2E poll?' });
  await poll.getByLabel('Yes').check();
  await poll.getByRole('button', { name: 'Vote' }).click();
  await expect(poll.getByText('1 votes')).toBeVisible();
  await poll.getByRole('button', { name: 'Close' }).click();
  await expect(poll.getByText(/Closed/)).toBeVisible();

  // Question submit and host mark-answered action
  await page.locator('.field-group').filter({ hasText: 'Your question' }).locator('textarea').fill('When is the next meeting?');
  await page.getByRole('button', { name: 'Submit question' }).click();
  await expect(page.getByRole('status')).toContainText('Question added');
  const question = page.locator('article.question-row').filter({ hasText: 'When is the next meeting?' });
  await question.getByRole('button', { name: 'Mark answered' }).click();
  await expect(question.getByText('Answered')).toBeVisible();

  // Local live-room controls with fake media devices; no broadcast is expected.
  await page.getByRole('button', { name: 'Live meeting' }).first().click();
  await page.getByRole('button', { name: 'Turn camera on' }).click();
  await expect(page.getByText('Camera preview is on')).toBeVisible();
  await page.getByRole('button', { name: 'Turn camera off' }).click();
  await page.getByRole('button', { name: 'Turn microphone on' }).click();
  await expect(page.locator('.media-status')).toContainText('Microphone: On');
  await page.getByRole('button', { name: 'Turn microphone off' }).click();
  await page.getByRole('button', { name: 'Test live room' }).click();
  await expect(page.getByRole('status')).toContainText('Live device test active');
  await expect(page.locator('.media-status')).toContainText('Broadcast: Not configured');

  // Dismissible status and return-home brand control
  await page.getByRole('button', { name: 'Dismiss message' }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByRole('link', { name: /SocietyMeet/ }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});
