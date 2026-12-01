const logger = require('./logger');
const chatbotAnswers = require('../config/chatbotAnswers');

class ChatbotAnswerEngine {
    constructor(page) {
        this.page = page;
    }

    normalize(value) {
        return String(value || '')
            .toLowerCase()
            .replace(/[^a-z0-9%s.\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    resolve(questionText) {
        const text = this.normalize(questionText);
        const skillAnswer = this.resolveSkillQuestion(questionText);
        if (skillAnswer) return skillAnswer;

        const rules = [
            ['name', /your (name|full name)|candidate name|what is your name/],
            ['email', /email (id|address)|your email|e mail/],
            ['phone', /mobile (number|phone)|phone number|contact number/],
            ['age', /your age|how old|age in years|age is/],
            ['pincode', /pin ?code|postal code|zip code/],
            ['ctcHike', /20 to 25% hike|hike.*ctc|current ctc.*hike|comfortable.*hike|hike.*comfortable/],
            ['relocation', /relocat|moving to|change.*location|willing.*location/],
            ['willingToWorkRemote', /work from home|work remotely|remote work|willing.*remote|remote.*willing/],
            ['eligibleToWork', /eligible to work|authorized to work|work authorization|visa|work permit/],
            ['workAuthorization', /authorization|work permit|eligible.*country/],
            ['noticePeriod', /notice period|joining in|join.*notice|how soon.*join|available to join|when.*join/],
            ['noticePeriodInDays', /notice.*days|days.*notice/],
            ['joinImmediately', /immediate join|join immediately|immediate availability|can you join.*immediate/],
            ['availability', /when.*available|availability.*join|join.*available/],
            ['automationExperience', /automation (testing )?experience|experience.*automation|test automation.*experience|selenium.*experience|playwright.*experience|cypress.*experience|appium.*experience/],
            ['seleniumExperience', /selenium.*(experience|years)|experience.*selenium/],
            ['playwrightExperience', /playwright.*(experience|years)|experience.*playwright/],
            ['apiTestingExperience', /api testing.*(experience|years)|experience.*api testing|rest assured.*experience/],
            ['totalExperience', /total.*experience|years of experience|overall.*experience/],
            ['currentLocation', /current (city|location)|where.*currently.*(live|located)|present (city|location)/],
            ['preferredLocation', /preferred (city|location)|location.*preference|where.*want.*work/],
            ['employmentType', /employment type|full time|part time|contract|permanent/],
            ['jobType', /job type|type of employment|looking for.*full time/],
            ['shift', /shift|general shift|day shift|morning shift/],
            ['nightShift', /night shift|evening shift|work.*night|shift.*night/],
            ['currentCtc', /current (salary|ctc)|current.*package|existing.*ctc/],
            ['expectedCtc', /expected (salary|ctc)|salary.*expect|desired.*ctc|expected.*package/],
            ['workMode', /work mode|office|hybrid|remote.*preference/],
            ['highestEducation', /highest.*education|qualification|degree|pg degree/],
            ['graduation', /graduation|graduate|b tech|b.e|bachelor/],
            ['gender', /gender|male or female|sex/],
            ['backgroundVerification', /background (check|verification)|bgv|criminal record/],
            ['bondAgreement', /bond|service agreement|sign.*agreement/],
            ['offerInHand', /offer in hand|other offer|existing offer/],
            ['skills', /key skills|technical skills|skills.*have|have.*skills/],
            ['programmingLanguages', /programming language|coding language|language.*programming/],
            ['automationTools', /automation tools|testing tools|tools.*automation/],
            ['contactConsent', /contact.*you|call.*you|reach.*you|consent.*contact|allow.*contact/],
            ['profileSummary', /tell.*about (yourself|you)|introduce yourself|brief (about|of) yourself|career summary|describe yourself/],
            ['reasonToHire', /why.*(hire|join|select|consider).*you|why.*suitable|why.*candidate|reason.*hire|strength.*for.*role/],
            ['motivation', /what.*motivate|motivation|why.*job|why.*role|why.*apply/],
            ['communication', /communication skill|team player|collaborat|work.*team|stakeholder|clear.*communicat/],
            ['interviewAvailability', /availability for an interview|available for (interview|discussion)|interview.*next few days|schedule.*interview/],
            ['collegeTier', /tier 1 (institution|college)|college.*tier 1|tier.?1.*college/],
            ['relocationLocations', /which.*locations.*willing to relocate|locations.*relocate to|willing.*relocate.*which/],
            ['jobChangeReason', /reason.*(job|career).*change|seeking.*job change|change.*current (job|role)|why.*leave|why.*looking.*change/]
        ];

        for (const [intent, pattern] of rules) {
            if (pattern.test(text)) {
                const answer = chatbotAnswers[intent];
                if (answer !== undefined && answer !== null && String(answer).trim()) {
                    return { intent, answer: String(answer) };
                }
            }
        }

        return this.resolveByProfile(questionText);
    }

    resolveByProfile(questionText) {
        const text = this.normalize(questionText);
        const candidates = {
            name: ['name', 'full name', 'candidate name'],
            email: ['email', 'mail id', 'e mail'],
            phone: ['phone', 'mobile', 'contact number'],
            age: ['age', 'years old'],
            pincode: ['pincode', 'pin code', 'postal code', 'zip code'],
            noticePeriod: ['notice', 'joining period', 'available join', 'joining date'],
            interviewAvailability: ['interview', 'availability', 'next few days', 'schedule'],
            totalExperience: ['total experience', 'overall experience', 'years experience'],
            automationExperience: ['automation experience', 'test automation', 'qa automation'],
            seleniumExperience: ['selenium', 'selenium experience'],
            playwrightExperience: ['playwright', 'playwright experience'],
            apiTestingExperience: ['api testing', 'rest assured', 'postman'],
            currentLocation: ['current location', 'currently located', 'current city', 'live'],
            preferredLocation: ['preferred location', 'location preference', 'desired location'],
            relocationLocations: ['relocate', 'relocation', 'moving location'],
            willingToWorkRemote: ['remote', 'work from home', 'wfh'],
            workMode: ['work mode', 'office mode', 'hybrid', 'work arrangement'],
            shift: ['shift', 'general shift', 'day shift'],
            nightShift: ['night shift', 'evening shift'],
            currentCtc: ['current ctc', 'current salary', 'existing package'],
            expectedCtc: ['expected ctc', 'expected salary', 'salary expectation', 'desired package'],
            ctcHike: ['ctc hike', 'hike', 'current compensation'],
            employmentType: ['employment type', 'full time', 'part time', 'contract'],
            highestEducation: ['highest education', 'qualification', 'degree'],
            graduation: ['graduation', 'bachelor', 'b tech', 'graduate'],
            gender: ['gender', 'male', 'female'],
            workAuthorization: ['work authorization', 'authorized', 'visa', 'work permit'],
            backgroundVerification: ['background verification', 'bgv', 'criminal'],
            bondAgreement: ['bond', 'service agreement'],
            offerInHand: ['offer in hand', 'existing offer'],
            skills: ['skills', 'key skills', 'technical skills'],
            programmingLanguages: ['programming language', 'coding language', 'java'],
            automationTools: ['automation tools', 'testing tools', 'selenium', 'playwright'],
            profileSummary: ['tell about yourself', 'describe yourself', 'career summary', 'brief profile', 'about yourself'],
            reasonToHire: ['why hire', 'why select', 'why consider', 'strength', 'suitable'],
            motivation: ['motivation', 'motivated', 'why apply', 'why this role'],
            communication: ['communication', 'team player', 'collaboration', 'stakeholder'],
            jobChangeReason: ['job change', 'career change', 'leave current', 'looking for change', 'seeking opportunity']
        };

        let best = null;

        for (const [intent, aliases] of Object.entries(candidates)) {
            let score = 0;

            for (const alias of aliases) {
                const normalizedAlias = this.normalize(alias);
                if (text.includes(normalizedAlias)) {
                    score += normalizedAlias.split(' ').length * 2;
                }

                const words = normalizedAlias.split(' ').filter((word) => word.length > 2);
                for (const word of words) {
                    if (text.split(' ').includes(word)) score += 1;
                }
            }

            if (score > 0 && (!best || score > best.score)) {
                best = { intent, score };
            }
        }

        if (best && best.score >= 2) {
            const answer = chatbotAnswers[best.intent];
            if (answer !== undefined && answer !== null && String(answer).trim()) {
                return { intent: best.intent, answer: String(answer), dynamic: true };
            }
        }

        if (/tell|describe|share|brief|yourself|candidate|profile|strength/i.test(text)) {
            return { intent: 'profileSummary', answer: chatbotAnswers.profileSummary, dynamic: true };
        }

        return null;
    }

    resolveSkillQuestion(questionText) {
        const text = this.normalize(questionText);
        const skillMap = {
            java: ['java'],
            javascript: ['javascript', 'js'],
            python: ['python'],
            selenium: ['selenium'],
            playwright: ['playwright'],
            cypress: ['cypress'],
            appium: ['appium'],
            api: ['api testing', 'api automation', 'rest api'],
            restAssured: ['rest assured'],
            postman: ['postman'],
            testng: ['testng'],
            cucumber: ['cucumber', 'bdd'],
            junit: ['junit'],
            jenkins: ['jenkins'],
            git: ['git'],
            github: ['github'],
            sql: ['sql'],
            jira: ['jira'],
            manualTesting: ['manual testing', 'manual test'],
            automationTesting: ['automation testing', 'test automation', 'automated testing']
        };

        const mentioned = [];
        for (const [key, aliases] of Object.entries(skillMap)) {
            if (aliases.some((alias) => text.includes(this.normalize(alias)))) {
                mentioned.push(key);
            }
        }

        if (mentioned.length === 0) {
            if (/programming language|coding language/.test(text)) {
                return { intent: 'programmingLanguages', answer: 'Java, JavaScript, Python', dynamic: true };
            }
            if (/automation (framework|tool)|testing (framework|tool)|selenium|playwright|cypress|appium/.test(text)) {
                return { intent: 'automationTools', answer: 'Selenium, Java, Playwright, Cypress, Appium', dynamic: true };
            }
            if (/which (skill|skills)|key skills|technical skills/.test(text)) {
                return { intent: 'skills', answer: chatbotAnswers.skills, dynamic: true };
            }
            return null;
        }

        const isExperienceQuestion = /years?|experience|worked with|working with|hands on|hands-on|exposure|proficient|knowledge/.test(text);

        if (/how many|years/.test(text) && mentioned.length === 1) {
            const skill = chatbotAnswers.skillProfile[mentioned[0]];
            return { intent: `${mentioned[0]}Experience`, answer: skill.years, dynamic: true };
        }

        if (/how many|years/.test(text) && mentioned.length > 1) {
            return { intent: 'skillsExperience', answer: '3', dynamic: true };
        }

        if (/yes or no|do you|can you|are you|have you|comfortable|knowledge|work with|worked with|experience in/.test(text)) {
            return {
                intent: 'skillsKnowledge',
                answer: 'Yes',
                dynamic: true
            };
        }

        if (isExperienceQuestion && mentioned.length === 1) {
            const skill = chatbotAnswers.skillProfile[mentioned[0]];
            return { intent: `${mentioned[0]}Experience`, answer: skill.years, dynamic: true };
        }

        const labels = mentioned.map((key) => chatbotAnswers.skillProfile[key].label);
        return {
            intent: mentioned.length === 1 ? `${mentioned[0]}Knowledge` : 'skills',
            answer: mentioned.length === 1 ? 'Yes' : labels.join(', '),
            dynamic: true
        };
    }

    async fillTextInput(input, answer) {
        await input.fill(answer);
        await input.press('Enter').catch(() => null);
        await input.dispatchEvent('input').catch(() => null);
    }

    async selectOption(answer) {
        const normalizedAnswer = this.normalize(answer);
        const answerParts = String(answer)
            .split(/[,|]/)
            .map((item) => this.normalize(item))
            .filter(Boolean);

        const inputs = this.page.locator(
            '.chatbot_DrawerContentWrapper input:not([type="hidden"]), ' +
            '.chatbot_DrawerContentWrapper [role="radio"], ' +
            '.chatbot_DrawerContentWrapper [role="checkbox"]'
        );

        const inputCount = await inputs.count();
        let selected = false;

        for (let index = 0; index < inputCount; index += 1) {
            const input = inputs.nth(index);
            if (!await input.isVisible().catch(() => false)) continue;

            const tag = await input.evaluate((element) => element.tagName.toLowerCase()).catch(() => '');
            const id = await input.getAttribute('id').catch(() => '');
            const value = await input.getAttribute('value').catch(() => '');
            const ariaLabel = await input.getAttribute('aria-label').catch(() => '');

            let labelText = ariaLabel || '';
            if (id) {
                labelText = await this.page.locator(`label[for="${id}"]`).first().innerText().catch(() => labelText);
            }
            if (!labelText) {
                labelText = await input.locator('xpath=ancestor::label[1]').innerText().catch(() => '');
            }

            const candidates = [labelText, value]
                .map((item) => this.normalize(item))
                .filter(Boolean);

            const matched = candidates.some((item) => {
                if (item === normalizedAnswer || item.includes(normalizedAnswer) || normalizedAnswer.includes(item)) return true;
                return answerParts.some((part) =>
                    part.length > 1 && (
                        item === part ||
                        item.includes(part) ||
                        part.includes(item)
                    )
                );
            });

            if (matched) {
                if (tag === 'input') {
                    await input.check({ force: true }).catch(async () => {
                        if (id) await this.page.locator(`label[for="${id}"]`).first().click();
                        else await input.click({ force: true });
                    });
                } else {
                    await input.click({ force: true });
                }

                const type = await input.getAttribute('type').catch(() => '');
                selected = true;
                if (type !== 'checkbox') return true;
            }
        }

        if (selected) return true;

        const labels = this.page.locator('.chatbot_DrawerContentWrapper label, .chatbot_DrawerContentWrapper [role="option"]')
            .filter({ hasText: new RegExp(answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });

        const labelCount = await labels.count();
        for (let index = 0; index < labelCount; index += 1) {
            const label = labels.nth(index);
            if (await label.isVisible().catch(() => false)) {
                await label.click();
                return true;
            }
        }

        const customOptions = this.page.locator(
            '.chatbot_DrawerContentWrapper button, ' +
            '.chatbot_DrawerContentWrapper li, ' +
            '.chatbot_DrawerContentWrapper [role="radio"], ' +
            '.chatbot_DrawerContentWrapper [role="option"]'
        ).filter({ hasText: new RegExp(answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });

        if (await customOptions.count()) {
            const option = customOptions.first();
            if (await option.isVisible().catch(() => false)) {
                await option.click();
                return true;
            }
        }

        return false;
    }

    async answerQuestion(questionText) {
        let resolved = this.resolve(questionText);

        if (!resolved) {
            resolved = this.resolveByProfile(questionText);
        }

        if (!resolved) {
            resolved = await this.inferRuntimeAnswer(questionText);
        }

        if (!resolved) {
            logger.warn(`Chatbot unresolved question: ${questionText}`);
            return { answered: false, unresolved: true, questionText };
        }

        const textInputs = this.page.locator(
            '.chatbot_DrawerContentWrapper [contenteditable="true"], ' +
            '.chatbot_DrawerContentWrapper input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), ' +
            '.chatbot_DrawerContentWrapper textarea, ' +
            '.chatbot_DrawerContentWrapper select'
        );

        const textInputCount = await textInputs.count();
        for (let index = 0; index < textInputCount; index += 1) {
            const visibleTextInput = textInputs.nth(index);
            if (!await visibleTextInput.isVisible().catch(() => false)) continue;

            const tag = await visibleTextInput.evaluate((element) => element.tagName.toLowerCase()).catch(() => '');

            if (tag === 'select') {
                await visibleTextInput.selectOption({ label: resolved.answer }).catch(async () => {
                    await visibleTextInput.selectOption(resolved.answer).catch(() => null);
                });
            } else {
                await this.fillTextInput(visibleTextInput, resolved.answer);
            }

            return { answered: true, intent: resolved.intent, answer: resolved.answer, type: 'text' };
        }

        const optionSelected = await this.selectOption(resolved.answer);
        return {
            answered: optionSelected,
            unresolved: !optionSelected,
            intent: resolved.intent,
            answer: resolved.answer,
            type: 'option',
        };
    }

    async inferRuntimeAnswer(questionText) {
        const text = this.normalize(questionText);
        const optionLabels = [];

        const options = this.page.locator(
            '.chatbot_DrawerContentWrapper label, ' +
            '.chatbot_DrawerContentWrapper [role="option"], ' +
            '.chatbot_DrawerContentWrapper button, ' +
            '.chatbot_DrawerContentWrapper li'
        );

        const count = await options.count();
        for (let index = 0; index < count; index += 1) {
            const option = options.nth(index);
            if (!await option.isVisible().catch(() => false)) continue;
            const label = await option.innerText().catch(() => '');
            if (label) optionLabels.push(this.normalize(label));
        }

        if (/tier 1|tier.?1|college.*tier/i.test(text)) {
            return { intent: 'collegeTier', answer: chatbotAnswers.collegeTier };
        }

        if (/interview|availability.*next|next few days|schedule/i.test(text)) {
            const profileAnswer = this.normalize(chatbotAnswers.interviewAvailability);
            const matchingLabel = optionLabels.find((label) =>
                label.includes(profileAnswer) || profileAnswer.includes(label)
            );

            if (matchingLabel) {
                return { intent: 'interviewAvailability', answer: matchingLabel };
            }

            return { intent: 'interviewAvailability', answer: chatbotAnswers.interviewAvailability };
        }

        if (/relocat|which.*locations|locations.*relocate/i.test(text)) {
            return { intent: 'relocationLocations', answer: chatbotAnswers.relocationLocations };
        }

        const yesNoLabels = optionLabels.join(' ');
        const yesNo = /\byes\b/.test(yesNoLabels) && /\bno\b/.test(yesNoLabels);

        if (yesNo) {
            if (/can you|are you|do you|is your|will you|willing|eligible|authorized|comfortable|interested|relocat|work from home|remote/i.test(text)) {
                return { intent: 'runtimeYesNo', answer: 'Yes' };
            }
            if (/not interested|unable|cannot|do not/i.test(text)) {
                return { intent: 'runtimeYesNo', answer: 'No' };
            }
        }

        if (/notice period|joining|available to join|when.*join/i.test(text)) {
            return { intent: 'noticePeriod', answer: chatbotAnswers.noticePeriod };
        }

        if (/total.*experience|years of experience|overall.*experience/i.test(text)) {
            return { intent: 'totalExperience', answer: chatbotAnswers.totalExperience };
        }

        if (/automation.*experience|experience.*automation|selenium.*experience|playwright.*experience/i.test(text)) {
            return { intent: 'automationExperience', answer: chatbotAnswers.automationExperience };
        }

        if (/current.*ctc|salary.*current|existing.*ctc/i.test(text)) {
            return { intent: 'currentCtc', answer: chatbotAnswers.currentCtc };
        }

        if (/expected.*ctc|salary.*expect|desired.*ctc/i.test(text)) {
            return { intent: 'expectedCtc', answer: chatbotAnswers.expectedCtc };
        }

        if (/current.*location|where.*live|current.*city/i.test(text)) {
            return { intent: 'currentLocation', answer: chatbotAnswers.currentLocation };
        }

        if (/describe|tell|share|brief|experience|strength|candidate|profile|about yourself/i.test(text)) {
            return { intent: 'profileSummary', answer: chatbotAnswers.profileSummary };
        }

        return null;
    }
}

module.exports = { ChatbotAnswerEngine };
