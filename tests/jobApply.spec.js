const { test } = require('../fixtures/pageFixtures');
const testData = require('../data/testData.json');
const { regex } = require('../config/constants');
const assertion = require('../utils/assertion');
const { JobDetailPage } = require('../pages/JobDetailPage');

test.describe('Naukri.com - Apply for Job', () => {
    test('should apply for multiple jobs successfully', async ({ landingPage, loginPage, page, homePage, jobSearchResultsPage }) => {
        test.setTimeout(30 * 60_000);
        const { email, password } = testData.validUser;
        const applicationLimit = 50;
        let appliedCount = 0;
        let quotaExpired = false;

        await landingPage.openLogin();
        await loginPage.loginWithCredentials(email, password);
        await assertion.expectUrlNotContains(page, regex.loginUrl);
        await assertion.expectTextContains(homePage.userName, 'Shadan Sarfaraz');
        await homePage.clickSearchBox();
        await homePage.searchForJob(testData.jobSearch.keyword, testData.jobSearch.experience, testData.jobSearch.location);
        await jobSearchResultsPage.jobCards.first().waitFor({ state: 'visible', timeout: 30_000 });

        let pageNumber = 1;

        while (appliedCount < applicationLimit) {
            const cardCount = await jobSearchResultsPage.getResultsCount();
            console.log(`Processing page ${pageNumber}; available cards: ${cardCount}`);

            for (let index = 0; index < cardCount && appliedCount < applicationLimit && !quotaExpired; index += 1) {
                let detailPage;

                try {
                    detailPage = await jobSearchResultsPage.openJobAt(index);
                    await assertion.expectUrlContains(detailPage, regex.jobUrl);

                    const jobDetailPage = new JobDetailPage(detailPage);
                    console.log(`Processing job ${index + 1}: ${await detailPage.title()}`);

                    if (await jobDetailPage.isCompanySiteJob()) {
                        const companyPage = await jobDetailPage.openCompanySite();
                        await jobDetailPage.saveThirdPartyJob(companyPage.url(), { status: 'external-site-opened' });
                        console.log(`Saved third-party job: ${companyPage.url()}`);

                        if (companyPage !== detailPage && !companyPage.isClosed()) {
                            await companyPage.close().catch(() => null);
                        }
                    } else {
                        const applicationPage = await jobDetailPage.clickApply();
                        const applicationDetailPage = new JobDetailPage(applicationPage);

                        if (await applicationDetailPage.isDailyQuotaExpired()) {
                            console.log('Daily application quota expired. Stopping all further applications.');
                            if (!applicationPage.isClosed()) await applicationPage.close().catch(() => null);
                            quotaExpired = true;
                        } else {
                            if (await applicationDetailPage.isChatbotVisible()) {
                                const chatbotResult = await applicationDetailPage.processChatbot();
                                console.log(`Chatbot result: ${JSON.stringify(chatbotResult)}`);
                            }

                            const applied = await applicationDetailPage.isApplySuccessful();
                            if (applied) {
                                appliedCount += 1;
                                console.log(`Applied successfully (${appliedCount}/${applicationLimit})`);
                            } else {
                                console.log('Not confirmed as applied; skipped');
                            }

                            if (applicationPage !== detailPage && !applicationPage.isClosed()) {
                                await applicationPage.close().catch(() => null);
                            }
                        }
                    }
                } catch (error) {
                    console.log(`Job ${index + 1} failed: ${error.message}`);
                } finally {
                    if (detailPage && !detailPage.isClosed()) {
                        await detailPage.close().catch(() => null);
                    }

                    if (!page.isClosed()) {
                        await page.bringToFront().catch(() => null);
                        await page.waitForLoadState('domcontentloaded').catch(() => null);
                    }
                }
            }

            if (appliedCount >= applicationLimit || quotaExpired) {
                break;
            }

            if (!page.isClosed()) {
                await page.bringToFront().catch(() => null);
                const moved = await jobSearchResultsPage.openNextPage();
                if (!moved) {
                    console.log('No next search-results page available');
                    break;
                }
            } else {
                break;
            }

            pageNumber += 1;
        }

        console.log(`Final applied count: ${appliedCount}/${applicationLimit}`);
    });
});
