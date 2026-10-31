const bcrypt = require("bcrypt");
const expres = require("express");
const router = expres.Router();

module.exports = function ({
	unAuthenticated, isWaitVerifyAccount, isVerifyRecaptcha,
	validateEmail, randomNumberApikey, transporter,
	generateEmailVerificationCode, dashBoardData, expireVerifyCode,
	createLimiter
}) {
	router
		.get("/", unAuthenticated, (req, res) => {
			res.render("register");
		})
		.get("/submit-code", [unAuthenticated, isWaitVerifyAccount], (req, res) => {
			res.render("register-submit-code");
		})
		.get("/resend-code", [unAuthenticated, isWaitVerifyAccount], async (req, res) => {
			res.render("register-resend-code");
		})

		.post("/", unAuthenticated, async (req, res) => {
			if (!await isVerifyRecaptcha(req.body["g-recaptcha-response"]))
				return res.status(400).send({
					status: "error",
					message: "Captcha không hợp lệ"
				});
			const { name, email, password, password_confirmation } = req.body;
			const errors = [];
			if (![name, email, password, password_confirmation].every(value => typeof value === "string" && value.length > 0))
				errors.push({ msg: "Bạn chưa điền đủ thông tin" });
			if (typeof email !== "string" || !validateEmail(email))
				errors.push({ msg: "Địa chỉ email không hợp lệ" });
			if (typeof email === "string" && (email.length > 100 || email.length < 5))
				errors.push({ msg: "Địa chỉ email phải có độ dài từ 5 đến 100 ký tự" });
			if (typeof email === "string" && await dashBoardData.get(email))
				errors.push({ msg: `Địa chỉ email ${email} đã được sử dụng` });
			if (typeof password === "string" && typeof password_confirmation === "string" && password !== password_confirmation)
				errors.push({ msg: "Mật khẩu không khớp" });
			if (typeof password === "string" && password.length < 6)
				errors.push({ msg: "Mật khẩu phải có ít nhất 6 ký tự" });
			if (errors.length > 0) {
				return res.status(400).send({
					status: "error",
					errors
				});
			}

			const code = randomNumberApikey(6);
			await transporter.sendMail({
				from: "Goat-Bot",
				to: email,
				subject: "Verify your account",
				html: generateEmailVerificationCode(code)
			});

			// if you want better security, you can use hash password before saving to database
			const hashPassword = await bcrypt.hash(password, 10);
			const user = {
				email,
				name,
				password: hashPassword,
				code,
				expiresAt: Date.now() + expireVerifyCode
			};
			req.session.waitVerifyAccount = user;
			res.redirect("/register/submit-code");
		})
		.post("/resend-code", [unAuthenticated, isWaitVerifyAccount], async (req, res) => {
			const email = req.body.email;
			if (!validateEmail(email)) {
				req.flash("errors", { msg: "Địa chỉ email không hợp lệ" });
				return res.status(400).send({ status: "error", message: "Địa chỉ email không hợp lệ" });
			}

			if (await dashBoardData.get(email)) {
				req.flash("errors", { msg: "Địa chỉ email này đã được sử dụng" });
				return res.redirect("/register/resend-code");
			}

			req.session.waitVerifyAccount.email = email;
			const code = randomNumberApikey(6);

			try {
				await transporter.sendMail({
					from: "Goat-Bot",
					to: email,
					subject: "Verify your account",
					html: generateEmailVerificationCode(code)
				});
			}
			catch (err) {
				req.flash("errors", { msg: "Có lỗi xảy ra, vui lòng thử lại sau" });
				return res.redirect("/register/resend-code");
			}

			req.session.waitVerifyAccount.code = code;
			res.redirect("/register/submit-code");
		})
		.post("/submit-code", [unAuthenticated, isWaitVerifyAccount, createLimiter(1000 * 60 * 5, 20)], async (req, res, next) => {
			const { code } = req.body;
			const { waitVerifyAccount } = req.session;
			if (!waitVerifyAccount)
				return res.redirect("/register");
			if (code !== waitVerifyAccount.code) {
				req.flash("errors", { msg: "Code is not correct" });
				return res.redirect("/register/submit-code");
			}
			delete waitVerifyAccount.code;
			delete waitVerifyAccount.expiresAt;
			const user = await dashBoardData.create(waitVerifyAccount);
			const redirectLink = req.session.redirectTo || "/";
			delete req.session.waitVerifyAccount;

			req.logIn(user, (err) => {
				if (err) {
					return next(err);
				}
				delete req.session.redirectTo;
				req.flash("success", { msg: "Bạn đã đăng ký thành công" });
				res.redirect(redirectLink);
			});
		});

	return router;
};