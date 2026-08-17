const axios = require("axios");
const sharp = require("sharp");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

const Upscaler = require("upscaler/node").default;
const { ESRGAN_Slim } = require("@upscalerjs/esrgan-slim");

const upscaler = new Upscaler({
	model: ESRGAN_Slim
});

module.exports = {
	config: {
		name: "4k",
		aliases: ["enhance", "upscale", "uhd"],
		version: "3.0.0",
		author: "Rakib",
		countDown: 15,
		role: 0,
		description: {
			en: "AI enhance and upscale image to 4K using ESRGAN"
		},
		category: "image"
	},

	langs: {
		en: {
			noImage: "🖼️ Please reply to an image.",
			processing: "🤖 AI enhancing image with ESRGAN...",
			error: "❌ Failed: %1"
		}
	},

	onStart: async function ({ message, event, getLang }) {
		let tempFile = null;

		try {
			const reply = event.messageReply;

			if (
				!reply ||
				!reply.attachments ||
				!reply.attachments.length
			) {
				return message.reply(getLang("noImage"));
			}

			const attachment = reply.attachments.find(
				item =>
					item.type === "photo" ||
					item.type === "image"
			);

			if (!attachment) {
				return message.reply(getLang("noImage"));
			}

			const imageUrl =
				attachment.url ||
				attachment.previewUrl;

			if (!imageUrl) {
				return message.reply(getLang("noImage"));
			}

			const processing = await message.reply(
				getLang("processing")
			);

			// Download image
			const response = await axios.get(imageUrl, {
				responseType: "arraybuffer",
				timeout: 30000,
				maxContentLength: 20 * 1024 * 1024,
				maxBodyLength: 20 * 1024 * 1024,
				headers: {
					"User-Agent": "Mozilla/5.0"
				}
			});

			const input = Buffer.from(response.data);

			const metadata =
				await sharp(input).metadata();

			if (!metadata.width || !metadata.height) {
				throw new Error("Invalid image");
			}

			const originalWidth = metadata.width;
			const originalHeight = metadata.height;

			/*
			 * Keep AI input reasonable.
			 * ESRGAN 4x can use a lot of RAM.
			 */
			const MAX_INPUT_SIDE = 960;

			let aiInput = input;

			if (
				Math.max(
					originalWidth,
					originalHeight
				) > MAX_INPUT_SIDE
			) {
				aiInput = await sharp(input)
					.resize({
						width: MAX_INPUT_SIDE,
						height: MAX_INPUT_SIDE,
						fit: "inside",
						kernel: sharp.kernel.lanczos3
					})
					.png()
					.toBuffer();
			} else {
				aiInput = await sharp(input)
					.png()
					.toBuffer();
			}

			// Convert image to data URL
			const base64 =
				aiInput.toString("base64");

			const imageData =
				`data:image/png;base64,${base64}`;

			// ESRGAN AI 4x
			const enhancedData =
				await upscaler.upscale(imageData);

			let enhancedBuffer;

			if (
				typeof enhancedData === "string" &&
				enhancedData.startsWith("data:")
			) {
				const base64Data =
					enhancedData.split(",")[1];

				enhancedBuffer =
					Buffer.from(
						base64Data,
						"base64"
					);
			} else if (
				Buffer.isBuffer(enhancedData)
			) {
				enhancedBuffer = enhancedData;
			} else {
				throw new Error(
					"ESRGAN returned invalid image data"
				);
			}

			/*
			 * Final 4K processing
			 */

			const enhancedMeta =
				await sharp(enhancedBuffer)
					.metadata();

			let finalWidth =
				enhancedMeta.width ||
				originalWidth * 4;

			let finalHeight =
				enhancedMeta.height ||
				originalHeight * 4;

			const MAX_OUTPUT = 3840;

			if (
				Math.max(
					finalWidth,
					finalHeight
				) > MAX_OUTPUT
			) {
				const scale =
					MAX_OUTPUT /
					Math.max(
						finalWidth,
						finalHeight
					);

				finalWidth =
					Math.round(
						finalWidth * scale
					);

				finalHeight =
					Math.round(
						finalHeight * scale
					);
			}

			const output =
				await sharp(enhancedBuffer)
					.resize({
						width: finalWidth,
						height: finalHeight,
						fit: "inside",
						kernel: sharp.kernel.lanczos3
					})
					.sharpen({
						sigma: 0.8,
						m1: 0.7,
						m2: 2
					})
					.jpeg({
						quality: 95,
						mozjpeg: true,
						chromaSubsampling: "4:4:4"
					})
					.toBuffer();

			/*
			 * Save actual JPG file.
			 * This prevents .bin attachment issue.
			 */

			const tempDir = path.join(
				os.tmpdir(),
				"goat-4k"
			);

			await fs.ensureDir(tempDir);

			tempFile = path.join(
				tempDir,
				`4k_${Date.now()}.jpg`
			);

			await fs.writeFile(
				tempFile,
				output
			);

			// Send actual image file
			await message.reply({
				body:
					`✅ AI 4K Enhanced\n\n` +
					`📐 Original: ${originalWidth}×${originalHeight}\n` +
					`🤖 ESRGAN: 4× AI\n` +
					`✨ Output: ${finalWidth}×${finalHeight}`,

				attachment:
					fs.createReadStream(tempFile)
			});

			// Remove processing message
			try {
				if (
					processing &&
					processing.messageID &&
					message.unsend
				) {
					await message.unsend(
						processing.messageID
					);
				}
			} catch (e) {}

			// Cleanup temporary file
			setTimeout(() => {
				if (tempFile) {
					fs.remove(tempFile).catch(() => {});
				}
			}, 15000);

		} catch (error) {
			console.error(
				"[4K ESRGAN ERROR]",
				error
			);

			if (tempFile) {
				try {
					await fs.remove(tempFile);
				} catch (e) {}
			}

			return message.reply(
				getLang(
					"error",
					error.message || "Unknown error"
				)
			);
		}
	}
};
