const logger = require('./logger');
const { intents, formActionLabels } = require('../config/questionnaireMappings');
const questionnaireAnswers = require('../config/questionnaireAnswers');

class QuestionnaireHandler {
    constructor(page) {
        this.page = page;
    }

    normalizeText(value) {
        if (!value) return '';

        return String(value)
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    logDebug(message, details = {}) {
        logger.debug(`${message} ${JSON.stringify(details)}`);
    }

    async getVisibleFields() {
        const selectors = [
            'input:not([type="hidden"])',
            'textarea',
            'select',
            'input[type="radio"]',
            'input[type="checkbox"]'
        ];

        const fieldCandidates = await this.page.locator(selectors.join(',')).all();
        const visibleFields = [];

        for (const field of fieldCandidates) {
            const isVisible = await field.isVisible().catch(() => false);
            if (isVisible) {
                visibleFields.push(field);
            }
        }

        return visibleFields;
    }

    async getQuestionText(field) {
        const questionText = await field.evaluate((element) => {
            const textFromNode = (node) => {
                if (!node) return '';
                return (node.textContent || '').replace(/\s+/g, ' ').trim();
            };

            const id = element.id;
            if (id) {
                const label = document.querySelector(`label[for="${CSS.escape(id)}"]`);
                const labelText = textFromNode(label);
                if (labelText) return labelText;
            }

            const closestLabel = element.closest('label');
            const closestLabelText = textFromNode(closestLabel);
            if (closestLabelText) return closestLabelText;

            const fieldset = element.closest('fieldset');
            if (fieldset) {
                const legend = fieldset.querySelector('legend');
                const legendText = textFromNode(legend);
                if (legendText) return legendText;

                const labelTexts = Array.from(fieldset.querySelectorAll('label'))
                    .map((node) => textFromNode(node))
                    .filter(Boolean);

                if (labelTexts.length > 0) {
                    return labelTexts.join(' ');
                }
            }

            const ariaLabel = element.getAttribute('aria-label');
            if (ariaLabel) return ariaLabel.trim();

            const ariaLabelledby = element.getAttribute('aria-labelledby');
            if (ariaLabelledby) {
                const labelledElement = document.getElementById(ariaLabelledby);
                const labelledText = textFromNode(labelledElement);
                if (labelledText) return labelledText;
            }

            const nearestQuestion = element.closest('[data-question], [class*="question"], [class*="field"], [role="radiogroup"], [role="group"], [role="listitem"]');
            const nearestQuestionText = textFromNode(nearestQuestion);
            if (nearestQuestionText) return nearestQuestionText;

            return element.getAttribute('name') || element.getAttribute('placeholder') || '';
        });

        return questionText || '';
    }

    resolveIntent(questionText) {
        const normalized = this.normalizeText(questionText);
        if (!normalized) {
            return null;
        }

        const matches = [];

        for (const [intent, aliases] of Object.entries(intents)) {
            const matchingAliases = aliases.filter((alias) => {
                const normalizedAlias = this.normalizeText(alias);
                return normalizedAlias && normalized.includes(normalizedAlias);
            });

            if (matchingAliases.length > 0 && this.isValidIntentMatch(intent, normalized)) {
                matches.push(intent);
            }
        }

        if (matches.length > 1) {
            logger.warn(`Ambiguous question intent detected: "${questionText}" -> ${matches.join(', ')}`);
            return null;
        }

        if (matches.length === 1) {
            return matches[0];
        }

        return null;
    }

    isValidIntentMatch(intent, normalizedQuestionText) {
        if (intent === 'automationExperience') {
            const hasExperience = /(experience|exp)/.test(normalizedQuestionText);
            const hasAutomationMarker = /(automation|sdet|qa automation|test automation|automation testing|playwright|selenium|appium|cypress)/.test(normalizedQuestionText);
            return hasExperience && hasAutomationMarker;
        }

        return true;
    }

    getAnswerForIntent(intent) {
        return questionnaireAnswers[intent] || null;
    }

    getFieldType(field) {
        return field.evaluate((element) => {
            const tagName = element.tagName.toLowerCase();
            const type = element.getAttribute('type');

            if (tagName === 'textarea') return 'textarea';
            if (tagName === 'select') return 'dropdown';
            if (type === 'date') return 'date';
            if (type === 'file') return 'file';
            if (type === 'radio') return 'radio';
            if (type === 'checkbox') return 'checkbox';
            if (type === 'text' || type === 'email' || type === 'number') return 'text';

            return 'text';
        });
    }

    getQuestionScope(field) {
        return field.locator('xpath=ancestor::fieldset[1]')
            .or(field.locator('xpath=ancestor::*[@role="radiogroup"][1]'))
            .or(field.locator('xpath=ancestor::*[@data-question][1]'))
            .or(field.locator('xpath=ancestor::*[contains(@class, "question") or contains(@class, "field")][1]'))
            .or(field.locator('xpath=..'));
    }

    async findMatchingOptionInScope(scope, answer, optionType) {
        const selector = optionType === 'radio'
            ? 'input[type="radio"]'
            : optionType === 'checkbox'
                ? 'input[type="checkbox"]'
                : 'option, li, [role="option"], .option';

        const options = scope.locator(selector);
        const count = await options.count();
        const normalizedAnswer = this.normalizeText(answer);

        for (let i = 0; i < count; i += 1) {
            const option = options.nth(i);
            const text = this.normalizeText(await option.textContent().catch(() => ''));
            const value = this.normalizeText(await option.getAttribute('value').catch(() => ''));

            if (text.includes(normalizedAnswer) || value.includes(normalizedAnswer)) {
                return option;
            }
        }

        return null;
    }

    async fillFieldByType(field, answer, fieldType, questionText) {
        const value = String(answer);
        const normalizedValue = this.normalizeText(value);

        logger.debug(`Question: "${questionText}" | intent: ${questionText ? this.resolveIntent(questionText) : 'n/a'} | answer: ${value} | fieldType: ${fieldType}`);

        if (fieldType === 'dropdown') {
            const scope = this.getQuestionScope(field);
            const customDropdownOption = await this.findMatchingOptionInScope(scope, value, 'dropdown');

            if (customDropdownOption) {
                await customDropdownOption.click();
                logger.debug(`Question: "${questionText}" | action: custom dropdown selected`);
                return;
            }

            try {
                await field.selectOption({ label: value });
                logger.debug(`Question: "${questionText}" | action: native select option selected`);
                return;
            } catch (error) {
                try {
                    await field.selectOption(value);
                    logger.debug(`Question: "${questionText}" | action: native select value selected`);
                    return;
                } catch (selectError) {
                    const option = field.locator('option').filter({ hasText: new RegExp(value, 'i') }).first();
                    if (await option.isVisible().catch(() => false)) {
                        await option.click();
                        logger.debug(`Question: "${questionText}" | action: option clicked inside current select`);
                        return;
                    }
                }
            }
        }

        if (fieldType === 'radio') {
            const scope = this.getQuestionScope(field);
            const radios = scope.locator('input[type="radio"]');
            const total = await radios.count();
            let matched = false;

            for (let i = 0; i < total; i += 1) {
                const radio = radios.nth(i);
                const labelText = this.normalizeText(await radio.locator('xpath=ancestor::label[1]').textContent().catch(() => '') || await radio.getAttribute('aria-label').catch(() => '') || await radio.getAttribute('value').catch(() => ''));
                const valueText = this.normalizeText(await radio.getAttribute('value').catch(() => ''));

                if (labelText.includes(normalizedValue) || valueText.includes(normalizedValue)) {
                    await radio.check({ force: true }).catch(() => radio.click());
                    matched = true;
                    logger.debug(`Question: "${questionText}" | action: radio option selected`);
                    break;
                }
            }

            if (!matched) {
                logger.warn(`Question: "${questionText}" | unresolved: radio answer not found in current question scope`);
            }
            return;
        }

        if (fieldType === 'checkbox') {
            const scope = this.getQuestionScope(field);
            const checkboxes = scope.locator('input[type="checkbox"]');
            const requestedValues = value.split(',').map((item) => item.trim()).filter(Boolean);
            const normalizedRequestedValues = requestedValues.map((item) => this.normalizeText(item));
            let matched = false;

            const total = await checkboxes.count();
            for (let i = 0; i < total; i += 1) {
                const checkbox = checkboxes.nth(i);
                const labelText = this.normalizeText(await checkbox.locator('xpath=ancestor::label[1]').textContent().catch(() => '') || await checkbox.getAttribute('aria-label').catch(() => '') || await checkbox.getAttribute('value').catch(() => ''));
                const valueText = this.normalizeText(await checkbox.getAttribute('value').catch(() => ''));

                const shouldCheck = normalizedRequestedValues.some((item) => labelText.includes(item) || valueText.includes(item));

                if (shouldCheck) {
                    await checkbox.check({ force: true }).catch(() => checkbox.click());
                    matched = true;
                }
            }

            if (!matched) {
                logger.warn(`Question: "${questionText}" | unresolved: checkbox answer not found in current question scope`);
            } else {
                logger.debug(`Question: "${questionText}" | action: checkbox option(s) selected`);
            }
            return;
        }

        if (fieldType === 'date') {
            await field.fill(value);
            logger.debug(`Question: "${questionText}" | action: date filled`);
            return;
        }

        if (fieldType === 'file') {
            logger.warn(`Question: "${questionText}" | unresolved: file upload requires explicit handling, no guessing`);
            throw new Error('File upload is not supported by the generic questionnaire handler yet.');
        }

        await field.fill(value);
        logger.debug(`Question: "${questionText}" | action: text field filled`);
    }

    async clickActionButton() {
        for (const buttonLabel of formActionLabels) {
            const button = this.page.getByRole('button', { name: new RegExp(buttonLabel, 'i') }).first();
            if (await button.isVisible().catch(() => false)) {
                logger.debug(`Questionnaire action: clicked button "${buttonLabel}"`);
                await button.click();
                return true;
            }

            const fallback = this.page.locator('button, input[type="submit"], input[type="button"]').filter({ hasText: new RegExp(buttonLabel, 'i') }).first();
            if (await fallback.isVisible().catch(() => false)) {
                logger.debug(`Questionnaire action: clicked fallback button "${buttonLabel}"`);
                await fallback.click();
                return true;
            }
        }

        return false;
    }

    async process({ maxIterations = 20 } = {}) {
        const unanswered = [];

        for (let iteration = 0; iteration < maxIterations; iteration += 1) {
            const visibleFields = await this.getVisibleFields();

            if (visibleFields.length === 0) {
                logger.debug(`Questionnaire iteration ${iteration}: no visible fields found`);
                const movedForward = await this.clickActionButton();
                if (!movedForward) {
                    break;
                }
                continue;
            }

            let answeredCount = 0;

            for (const field of visibleFields) {
                const questionText = await this.getQuestionText(field);
                const intent = this.resolveIntent(questionText);

                logger.debug(`Questionnaire field detected | question: "${questionText}" | intent: ${intent || 'unresolved'}`);

                if (!intent) {
                    unanswered.push(questionText || 'Unknown question');
                    logger.warn(`Questionnaire unresolved: "${questionText || 'Unknown question'}"`);
                    continue;
                }

                const answer = this.getAnswerForIntent(intent);
                if (!answer) {
                    unanswered.push(questionText || intent);
                    logger.warn(`Questionnaire missing answer: "${questionText || intent}"`);
                    continue;
                }

                const fieldType = await this.getFieldType(field);
                await this.fillFieldByType(field, answer, fieldType, questionText);
                answeredCount += 1;
            }

            const movedForward = await this.clickActionButton();
            if (!movedForward) {
                break;
            }

            if (answeredCount === 0) {
                logger.warn('Questionnaire iteration produced no valid answers; no guessing on unresolved fields.');
            }
        }

        const uniqueUnanswered = [...new Set(unanswered.filter(Boolean))];
        if (uniqueUnanswered.length > 0) {
            logger.warn(`Questionnaire unanswered questions: ${uniqueUnanswered.join(' | ')}`);
        }

        return {
            unanswered: uniqueUnanswered,
            processed: true
        };
    }
}

module.exports = { QuestionnaireHandler };
