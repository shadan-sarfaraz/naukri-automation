module.exports = {
    homePage: {
        loginButton: '//a[@id="login_Layer"]',
        searchKeywordInput: '//button[@aria-label="Search jobs here"]',
        jobInput: "//input[@placeholder='Enter keyword / designation / companies']",
        experienceDropdown: "//div[@class='dropdownMainContainer']",
        locationInput: '//input[@placeholder=\'Enter location\']',
        searchButton: '//button[@aria-label="Search"]',
        userName: '.info__heading',
    },
    loginPage: {
        usernameInput: '//input[@placeholder="Enter your active Email ID / Username"]',
        passwordInput: '//input[@placeholder="Enter your password"]',
        loginSubmitButton: '//button[normalize-space()="Login"]',
        errorMessage: '.error-txt, .otp-error',
    },
    jobSearchResultsPage: {
        jobCards: '//div[contains(@class, "srp-jobtuple-wrapper")]',
        jobTitleFirst: '//div[contains(@class, "srp-jobtuple-wrapper")]//a[contains(@class, "title")]',
    },
    jobDetailPage: {
        applyButton: '(//button[@id=\'apply-button\'])[1]',
        companySiteButton: '#company-site-button, button.company-site-button',
        inputField: '//div[@class="chatbot_InputContainer"]',
        previousEmployedRadio: '//div[@id=\'ssrc__gffrdpkccSingleSelectRadioButton\']//div',
        formWrapper: 'form, [role="form"], .application-form, .questionnaire-form',
        nextButton: 'button:has-text("Next"), button:has-text("Continue"), button:has-text("Save & Continue"), button:has-text("Save and Continue")',
        submitButton: 'button:has-text("Submit"), button:has-text("Apply")',
        successContainer: '.acp-header-container, .acp-container',
        successText: '.job-title-text, [class*="applied-job-content"]',
        appliedJobTitle: '.job-title-text .job-title',
        chatbotDrawer: '.chatbot_DrawerContentWrapper',
        chatbotMessages: '.chatbot_MessageContainer',
        chatbotCheckbox: 'input.mcc__checkbox',
        chatbotTextInput: '[contenteditable="true"][id*="userInput"]',
        chatbotSaveButton: '#sendMsgbtn_container__m697scosoInputBox .sendMsg, .sendMsgbtn_container .sendMsg'
    },
};
