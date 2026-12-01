const fs = require('fs');
const path = require('path');
const { BasePage } = require('./BasePage');
const { QuestionnaireHandler } = require('../utils/QuestionnaireHandler');
const { ChatbotAnswerEngine } = require('../utils/ChatbotAnswerEngine');
const { jobDetailPage } = require('../config/locators');

class JobDetailPage extends BasePage {
    constructor(page) {
        super(page);
        this.applyButton = page.locator(jobDetailPage.applyButton).first();
        this.companySiteButton = page.locator(jobDetailPage.companySiteButton).first();
        this.successContainer = page.locator(jobDetailPage.successContainer).first();
        this.successText = page.locator(jobDetailPage.successText).first();
        this.appliedJobTitle = page.locator(jobDetailPage.appliedJobTitle).first();
        this.chatbotDrawer = page.locator(jobDetailPage.chatbotDrawer).first();
        this.chatbotMessages = page.locator(jobDetailPage.chatbotMessages).first();
        this.chatbotCheckbox = page.locator(jobDetailPage.chatbotCheckbox);
        this.chatbotTextInput = page.locator(jobDetailPage.chatbotTextInput).first();
        this.chatbotSaveButton = page.locator(jobDetailPage.chatbotSaveButton).first();
    }

    async isCompanySiteJob(timeout = 5000) {
        try {
            await this.companySiteButton.waitFor({ state: 'visible', timeout });
            return true;
        } catch (error) {
            return false;
        }
    }

    async openCompanySite() {
        await this.companySiteButton.waitFor({ state: 'visible', timeout: 30_000 });

        const beforeUrl = this.page.url();
        const pagePromise = this.page.context().waitForEvent('page', { timeout: 15_000 }).catch(() => null);

        await this.companySiteButton.click();

        const openedPage = await pagePromise;
        if (openedPage) {
            await openedPage.waitForLoadState('domcontentloaded').catch(() => null);
            await openedPage.bringToFront();
            return openedPage;
        }

        await this.page.waitForTimeout(2_000);
        if (this.page.url() !== beforeUrl) {
            await this.page.waitForLoadState('domcontentloaded').catch(() => null);
        }

        return this.page;
    }

    async saveThirdPartyJob(companySiteUrl, extra = {}) {
        const filePath = path.join(__dirname, '..', 'data', 'thirdPartyJobs.json');

        let existing = [];
        if (fs.existsSync(filePath)) {
            try {
                const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                if (Array.isArray(parsed)) existing = parsed;
            } catch (error) {
                existing = [];
            }
        }

        const sourceUrl = this.page.url();
        const sourceJobIdMatch = sourceUrl.match(/(?:file=|job-listings-[^?]*-|jobId=)(\d{6,})/i);
        const sourceJobId = sourceJobIdMatch ? sourceJobIdMatch[1] : null;

        const record = {
            jobTitle: await this.page.title(),
            sourceJobId,
            sourceUrl,
            companySiteUrl: String(companySiteUrl).trim(),
            savedAt: new Date().toISOString(),
            ...extra,
        };

        const uniqueMap = new Map();

        for (const item of existing) {
            const existingCompanyUrl = String(item.companySiteUrl || '').trim();
            const existingJobIdMatch = String(item.sourceUrl || '').match(/(?:file=|job-listings-[^?]*-|jobId=)(\d{6,})/i);
            const existingJobId = item.sourceJobId || (existingJobIdMatch ? existingJobIdMatch[1] : null);

            const key = existingJobId
                ? `job:${existingJobId}`
                : existingCompanyUrl
                    ? `url:${existingCompanyUrl}`
                    : null;

            if (key && !uniqueMap.has(key)) uniqueMap.set(key, item);
        }

        const recordKey = record.sourceJobId
            ? `job:${record.sourceJobId}`
            : `url:${record.companySiteUrl}`;

        if (!uniqueMap.has(recordKey)) {
            uniqueMap.set(recordKey, record);
        }

        fs.writeFileSync(filePath, JSON.stringify([...uniqueMap.values()], null, 2));
        return uniqueMap.get(recordKey);
    }

    async clickApply() {
        await this.applyButton.waitFor({ state: 'visible', timeout: 30_000 });

        const beforeUrl = this.page.url();
        const popupPromise = this.page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null);

        await this.applyButton.click();

        const popup = await popupPromise;
        if (popup) {
            await popup.waitForLoadState('domcontentloaded').catch(() => null);
            await popup.bringToFront();
            return popup;
        }

        await this.page.waitForTimeout(2_000);
        if (this.page.url() !== beforeUrl) {
            await this.page.waitForLoadState('domcontentloaded').catch(() => null);
        }

        return this.page;
    }

    async handleQuestionnaire(options = {}) {
        const handler = new QuestionnaireHandler(this.page);
        return handler.process(options);
    }

    async isChatbotVisible(timeout = 10_000) {
        try {
            await this.chatbotDrawer.waitFor({ state: 'visible', timeout });
            return true;
        } catch (error) {
            return false;
        }
    }

    normalizeChatbotText(value) {
        return String(value || '')
            .toLowerCase()
            .replace(/[^a-z0-9%s.\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    async getChatbotMessageText() {
        const botMessages = this.page.locator('.chatbot_MessageContainer .botMsg, .chatbot_MessageContainer .botItem .msg');
        const count = await botMessages.count();

        if (count > 0) {
            const lastMessage = await botMessages.last().innerText().catch(() => '');
            if (lastMessage) {
                return lastMessage.replace(/\s+/g, ' ').trim();
            }
        }

        if (await this.chatbotMessages.isVisible().catch(() => false)) {
            return (await this.chatbotMessages.innerText()).replace(/\s+/g, ' ').trim();
        }

        return '';
    }

    async getChatbotAnswer(messageText) {
        const engine = new ChatbotAnswerEngine(this.page);
        const resolved = engine.resolve(messageText);
        return resolved ? resolved.answer : null;
    }

    async selectChatbotOption(answer) {
        const normalizedAnswer = this.normalizeChatbotText(answer);

        const inputs = this.chatbotCheckbox.or(this.page.locator('input[type="radio"]'));
        const inputCount = await inputs.count();

        for (let index = 0; index < inputCount; index += 1) {
            const input = inputs.nth(index);
            if (!await input.isVisible().catch(() => false)) continue;

            const inputId = await input.getAttribute('id').catch(() => '');
            const inputValue = await input.getAttribute('value').catch(() => '');

            let optionText = '';
            if (inputId) {
                const label = this.page.locator(`label[for="${inputId}"]`).first();
                optionText = await label.innerText().catch(() => '');
            }

            if (!optionText) {
                optionText = await input.locator('xpath=following-sibling::label[1]').innerText().catch(() => '');
            }

            if (!optionText) optionText = inputValue || '';

            if (this.normalizeChatbotText(optionText).includes(normalizedAnswer)
                || this.normalizeChatbotText(inputValue).includes(normalizedAnswer)) {
                await input.check({ force: true }).catch(async () => {
                    if (inputId) await this.page.locator(`label[for="${inputId}"]`).first().click();
                });
                return true;
            }
        }

        const labels = this.page.locator('.chatbot_DrawerContentWrapper label').filter({ hasText: new RegExp(answer, 'i') });
        if (await labels.count()) {
            const label = labels.first();
            if (await label.isVisible().catch(() => false)) {
                await label.click();
                return true;
            }
        }

        const customOptions = this.page.locator(
            '.chatbot_DrawerContentWrapper button, ' +
            '.chatbot_DrawerContentWrapper [role="option"], ' +
            '.chatbot_DrawerContentWrapper [role="radio"], ' +
            '.chatbot_DrawerContentWrapper li'
        ).filter({ hasText: new RegExp(answer, 'i') });

        if (await customOptions.count()) {
            const option = customOptions.first();
            if (await option.isVisible().catch(() => false)) {
                await option.click();
                return true;
            }
        }

        return false;
    }

    async processChatbot({ maxIterations = 20 } = {}) {
        let previousMessage = '';

        for (let iteration = 0; iteration < maxIterations; iteration += 1) {
            if (!await this.isChatbotVisible(3_000)) {
                return { processed: true, unanswered: [], status: 'closed' };
            }

            const messageText = await this.getChatbotMessageText();
            const normalizedMessage = this.normalizeChatbotText(messageText);
            const engine = new ChatbotAnswerEngine(this.page);
            const answerResult = await engine.answerQuestion(messageText);

            await this.page.waitForTimeout(300);

            if (answerResult.unresolved || !answerResult.answered) {
                this.saveUnresolvedQuestion(messageText, 'unanswered-or-option-not-found');
                return {
                    processed: false,
                    unanswered: [messageText || 'Unknown chatbot question'],
                    status: answerResult.unresolved ? 'unanswered-or-option-not-found' : 'save-button-not-enabled',
                };
            }

            if (await this.chatbotSaveButton.isEnabled().catch(() => false)) {
                await this.chatbotSaveButton.click({ force: true }).catch(async () => {
                    const saveContainer = this.page.locator('.sendMsgbtn_container').first();
                    await saveContainer.dispatchEvent('click').catch(() => null);
                });
            } else {
                this.saveUnresolvedQuestion(messageText, 'save-button-not-enabled');
                return {
                    processed: false,
                    unanswered: [messageText],
                    status: 'save-button-not-enabled',
                };
            }

            await this.page.waitForTimeout(1_500);

            if (await this.isApplySuccessful(5_000)) {
                return { processed: true, unanswered: [], status: 'applied' };
            }

            if (await this.isChatbotVisible(1_000)) {
                const newMessage = await this.getChatbotMessageText();
                if (this.normalizeChatbotText(newMessage) === normalizedMessage || this.normalizeChatbotText(newMessage) === previousMessage) {
                    return {
                        processed: false,
                        unanswered: [newMessage || messageText],
                        status: 'chatbot-no-progress',
                    };
                }
                previousMessage = normalizedMessage;
            }
        }

        return { processed: false, unanswered: [], status: 'max-iterations-reached' };
    }

    async isApplySuccessful(timeout = 15_000) {
        try {
            await Promise.race([
                this.successContainer.waitFor({ state: 'visible', timeout }),
                this.successText.waitFor({ state: 'visible', timeout }),
            ]);
        } catch (error) {
            return false;
        }

        const url = this.page.url();
        const bodyText = await this.page.locator('body').innerText().catch(() => '');

        return /\/myapply\/(saveApply|showAcp|saveUnregApply|processRmj)/i.test(url)
            || /Applied to/i.test(bodyText)
            || await this.successContainer.isVisible().catch(() => false);
    }

    async getAppliedJobTitle() {
        if (await this.appliedJobTitle.isVisible().catch(() => false)) {
            return (await this.appliedJobTitle.innerText()).replace(/^"|"$/g, '').trim();
        }

        return null;
    }

    saveUnresolvedQuestion(questionText, status = 'unresolved') {
        const filePath = path.join(__dirname, '..', 'data', 'unresolvedChatbotQuestions.json');
        const existing = fs.existsSync(filePath)
            ? JSON.parse(fs.readFileSync(filePath, 'utf8'))
            : [];

        const normalized = this.normalizeChatbotText(questionText);
        if (!existing.some((item) => this.normalizeChatbotText(item.question) === normalized)) {
            existing.push({
                question: questionText,
                status,
                sourceUrl: this.page.url(),
                savedAt: new Date().toISOString()
            });
            fs.writeFileSync(filePath, JSON.stringify(existing, null, 2));
        }
    }

    async isDailyQuotaExpired(timeout = 3000) {
        const quotaHeader = this.page.locator('.apply-status-header.red');

        try {
            await quotaHeader.waitFor({ state: 'visible', timeout });
        } catch (error) {
            const bodyText = await this.page.locator('body').innerText().catch(() => '');
            return /daily quota has been expired/i.test(bodyText);
        }

        const text = await quotaHeader.innerText().catch(() => '');
        return /daily quota/i.test(text) && /expired/i.test(text);
    }
}

module.exports = { JobDetailPage };
