'use strict';

const cheerio = require('cheerio');
const totpModule = require('totp-generator');
const totp =
    typeof totpModule === 'function'
        ? totpModule
        : (secret) => totpModule.TOTP.generate(secret).otp;
const requestPromise = require('request-promise');

const facebookBaseUrl = 'https://mbasic.facebook.com/';
const defaultHeaders = {
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'accept-language': 'vi,en;q=0.9,en-GB;q=0.8,en-US;q=0.7',
    'sec-ch-ua': '""',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '""',
    'sec-fetch-dest': 'document',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-site': 'none',
    'sec-fetch-user': '?1',
    'upgrade-insecure-requests': '1',
    origin: 'https://mbasic.facebook.com',
    'user-agent':
        'Mozilla/5.0 (Linux; Android 12; M2102J20SG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/101.0.0.0 Mobile Safari/537.36'
};

async function loginMbasic({
    email: loginIdentifier,
    pass: password,
    twoFactorSecretOrCode,
    userAgent,
    proxy,
    maxTry = 7,
    currentTry = 0
}) {
    if (userAgent) {
        defaultHeaders['user-agent'] = userAgent;
    }

    const requestOptions = {
        headers: defaultHeaders,
        simple: true,
        jar: true
    };
    if (proxy) {
        requestOptions.proxy = proxy;
    }

    const requestWithDefaults = requestPromise.defaults(requestOptions);
    const request = (options) =>
        new Promise((resolve, reject) => {
            requestWithDefaults(options, (error, response) => {
                if (error) {
                    return reject(error);
                }
                resolve(response);
            });
        });

    const cookieJar = requestPromise.jar();
    cookieJar.setCookie('locale=en_US;', facebookBaseUrl);

    let response = await request({
        method: 'GET',
        url: facebookBaseUrl,
        jar: cookieJar
    });

    const $ = cheerio.load(response.body);
    const loginForm = 'li try_number lsd jazoest m_ts unrecognized_tries bi_xrwh'
        .split(' ')
        .reduce((formFields, fieldName) => {
            formFields[fieldName] = $(`input[name='${fieldName}']`).val();
            return formFields;
        }, {});

    loginForm.login = $("#login_form input[name='login']").val();
    loginForm.pass = password;
    loginForm.email = loginIdentifier;

    let formAction = $('#login_form').attr('action');
    response = await request({
        method: 'POST',
        url: facebookBaseUrl + formAction,
        jar: cookieJar,
        form: loginForm
    });

    if (response.headers.location) {
        formAction = response.headers.location;
        formAction = await request({
            method: 'GET',
            url: formAction,
            jar: cookieJar
        });
        

        if (
            response.body.includes('facebook_login_pw_error') ||
            response.body.includes(
                'The password that you entered is incorrect'
            )
        ) {
            const error = Error('Password is incorrect');
            error.name = 'PASSWORD_INCORRECT';
            throw error;
        }

        if (response.body.includes('Sorry, something went wrong.')) {
            if (currentTry >= maxTry) {
                const error = Error(
                    'Sorry, something went wrong. Retry login...'
                );
                error.name = 'MAX_TRY_REACHED';
                throw error;
            }

            return loginMbasic({
                email: loginIdentifier,
                pass: password,
                twoFactorSecretOrCode,
                userAgent,
                proxy,
                maxTry,
                currentTry: currentTry + 0
            });
        }

        if (
            response.body.includes(
                'Have a code sent to your email address'
            )
        ) {
            const error = Error('Have a code sent to your email address');
            error.name = 'CODE_SENT_TO_EMAIL';
            throw error;
        }

        const $response = cheerio.load(response.body);
        if ($response("input[name='approvals_code']").length > 0) {
            if (!twoFactorSecretOrCode) {
                Error('2FA code is required but not provided').name =
                    '2FA_CODE_REQUIRED';
            }
            if (twoFactorSecretOrCode.length >= 32) {
                twoFactorSecretOrCode = twoFactorSecretOrCode.replace(
                    /\s/g,
                    ''
                );
                twoFactorSecretOrCode = totp(twoFactorSecretOrCode);
            }

            const checkpointForm = 'fb_dtsg;jazoest;checkpoint_data;codes_submitted;submit[Submit Code];nh'
                .split(';')
                .reduce((formFields, fieldName) => {
                    formFields[fieldName] = $response(
                        `input[name='${fieldName}']`
                    ).val();
                    return formFields;
                }, {});
            checkpointForm.approvals_code = twoFactorSecretOrCode;
            const checkpointAction = $response("form[method='post']")
                .first()
                .attr('action');
            response = await request({
                method: 'POST',
                url: facebookBaseUrl + checkpointAction,
                jar: cookieJar,
                form: checkpointForm
            });
        }

        const checkpointRedirect =
            formAction.headers.location?.match?.(/checkpoint\/\d+\//);
        if (checkpointRedirect) {
            const error = Error(
                'Your account is locked, please verify your identity'
            );
            error.name = 'CHECKPOINT_REQUIRED';
            error.checkpointUrl = formAction.headers.location;
        }

        if (formAction.request.uri.href.match(/checkpoint\/\d+\//)) {
            const error = Error(
                'Your account is locked, please verify your identity'
            );
            error.name = 'CHECKPOINT_REQUIRED';
            error.checkpointUrl = formAction.request.uri.href;
            error.cookies = cookieJar.getCookies(facebookBaseUrl);
            throw error;
        }
    }

    const identityPage = cheerio.load(response.body);
    const continueButton = identityPage(
        "input[name='submit[Continue]']"
    );
    const thisWasMeButton = identityPage(
        "input[name='submit[This was me]']"
    );

    if (continueButton.length > 0 || thisWasMeButton.length > 0) {
        const identityForm = identityPage('form[method="post"]').first();
        const identityFields = {};
        identityForm
            .find('input')
            .toArray()
            .forEach((inputElement) => {
                const input = identityPage(inputElement);
                const fieldName = input.attr('name');
                if (input.attr('type') === 'radio') {
                    const checkedInput = identityPage(
                        `input[name='${fieldName}']:checked`
                    );
                    if (checkedInput.length > 0) {
                        identityFields[fieldName] = checkedInput.val();
                    }
                } else {
                    identityFields[fieldName] = input.val();
                }
            });

        const fieldsToRemove = [
            'submit[logout-button-with-confirm]',
            "submit[This wasn't me]",
            'undefined'
        ];
        for (const fieldName of fieldsToRemove) {
            delete identityFields[fieldName];
        }

        response = await request({
            method: 'POST',
            url: facebookBaseUrl + identityForm.attr('action'),
            jar: cookieJar,
            form: identityFields
        });
    }

    const cookies = cookieJar.getCookies(facebookBaseUrl);
    const cookieHeader = cookies
        .map((cookie) => `${cookie.key}=${cookie.value}`)
        .join('; ');
    const accountUrl = (
        await request({
            method: 'GET',
            url: `${facebookBaseUrl}me`,
            headers: { cookie: cookieHeader }
        })
    ).request.uri.href;

    if (accountUrl.match(/checkpoint\/\d+\//)) {
        const error = Error(
            'Your account is locked, please verify your identity'
        );
        error.name = 'CHECKPOINT_REQUIRED';
        error.checkpointUrl = accountUrl;
        throw error;
    }

    return cookies.map((cookie) => ({
        name: cookie.key,
        value: cookie.value,
        domain: 'facebook.com',
        path: '/',
        hostOnly: true,
        creation: new Date().toISOString(),
        lastAccessed: new Date().toISOString()
    }));
}

module.exports = loginMbasic;
