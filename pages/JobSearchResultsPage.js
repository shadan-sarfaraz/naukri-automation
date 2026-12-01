const { BasePage } = require('./BasePage');
const { jobSearchResultsPage } = require('../config/locators');

class JobSearchResultsPage extends BasePage {
  constructor(page) {
    super(page);
    this.jobCards = page.locator(jobSearchResultsPage.jobCards);
    this.jobTitleFirst = this.jobCards.first().locator('a.title');
    this.noResultsMessage = page.locator(jobSearchResultsPage.noResultsMessage);
  }

  async getResultsCount() {
    return this.jobCards.count();
  }

  async openFirstJob() {
    return this.openJobAt(0);
  }

  async openJobAt(index) {
    const card = this.jobCards.nth(index);
    await card.waitFor({ state: 'visible', timeout: 30_000 });

    const titleLink = card.locator('a.title').first();
    await titleLink.waitFor({ state: 'visible', timeout: 30_000 });

    const [newPage] = await Promise.all([
      this.page.context().waitForEvent('page'),
      titleLink.click(),
    ]);

    await newPage.waitForLoadState('domcontentloaded').catch(() => null);
    await newPage.bringToFront();
    return newPage;
  }

  async openNextPage() {
    const nextButton = this.page.getByRole('link', { name: 'Next' }).first();

    if (!await nextButton.isVisible().catch(() => false)) {
      return false;
    }

    await nextButton.click();
    await this.page.waitForLoadState('domcontentloaded').catch(() => null);
    await this.jobCards.first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => null);
    return true;
  }
}

module.exports = { JobSearchResultsPage };
