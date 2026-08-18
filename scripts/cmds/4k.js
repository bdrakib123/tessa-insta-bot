const axios = require("axios");
const sharp = require("sharp");
const fs = require("fs-extra");
const path = require("path");
const os = require("os");

const Upscaler = require("upscaler/node");
const { x8 } = require("@upscalerjs/esrgan-slim");

// ===============================
// ESRGAN UPSCALER
// ===============================
const upscaler = new Upscaler({
	model: x8
});

module.exports = {
	config: {
		name: "4k",
		aliases: ["enhance", "upscale", "uhd"],
		version: "4.0.0",
		author: "Rakib",
		countDown: 15,
		role: 0,

		description: {
			en: "AI enhance and upscale replied image using ESRGAN"
		},

		category: "image"
	},

	langs: {
		en: {
			noImage: "🖼️ Please reply to an image.",
			processing: "🤖 AI enhancing image with ESRGAN...\n⏳ Please wait.",
			error: "❌ Failed: %1"
		}
	},

	onStart: async function ({ message, event, getLang }) {

		let tempFile = null;

		try {

			// ==========================================
			// 1. CHECK REPLIED MESSAGE
			// ==========================================

			const reply = event.messageReply;

			if (
				!reply ||
				!Array.isArray(reply.attachments) ||
				reply.attachments.length === 0
			) {
				return message.reply(getLang("noImage"));
			}

			// ==========================================
			// 2. FIND IMAGE ATTACHMENT
			// ==========================================

			const attachment = reply.attachments.find(item => {

				return (
					item.type === "photo" ||
					item.type === "image" ||
					item.type === "animated_image"
				);

			});

			if (!attachment) {
				return message.reply(getLang("noImage"));
			}

			// ==========================================
			// 3. GET IMAGE URL
			// ==========================================

			const imageUrl =
				attachment.url ||
				attachment.previewUrl ||
				attachment.largePreviewUrl;

			if (!imageUrl) {
				return message.reply(getLang("noImage"));
			}

			console.log("[4K] Image URL:", imageUrl);

			// ==========================================
			// 4. PROCESSING MESSAGE
			// ==========================================

			const processing = await message.reply(
				getLang("processing")
			);

			// ==========================================
			// 5. DOWNLOAD IMAGE
			// ==========================================

			const response = await axios.get(imageUrl, {
				responseType: "arraybuffer",

				timeout: 60000,

				maxContentLength: 25 * 1024 * 1024,
				maxBodyLength: 25 * 1024 * 1024,

				headers: {
					"User-Agent":
						"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",

					"Accept":
						"image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
				}
			});

			const inputBuffer = Buffer.from(response.data);

			if (!inputBuffer.length) {
				throw new Error("Downloaded image is empty");
			}

			console.log(
				"[4K] Downloaded:",
				inputBuffer.length,
				"bytes"
			);

			// ==========================================
			// 6. READ ORIGINAL IMAGE
			// ==========================================

			const originalMeta =
				await sharp(inputBuffer).metadata();

			if (
				!originalMeta.width ||
				!originalMeta.height
			) {
				throw new Error("Invalid image");
			}

			const originalWidth = originalMeta.width;
			const originalHeight = originalMeta.height;

			console.log(
				`[4K] Original: ${originalWidth}x${originalHeight}`
			);

			// ==========================================
			// 7. LIMIT AI INPUT SIZE
			// ==========================================

			const MAX_INPUT_SIDE = 960;

			let aiBuffer;

			if (
				Math.max(
					originalWidth,
					originalHeight
				) > MAX_INPUT_SIDE
			) {

				aiBuffer = await sharp(inputBuffer)
					.resize({
						width: MAX_INPUT_SIDE,
						height: MAX_INPUT_SIDE,
						fit: "inside",
						withoutEnlargement: true,
						kernel: sharp.kernel.lanczos3
					})
					.png({
						compressionLevel: 6
					})
					.toBuffer();

			} else {

				aiBuffer = await sharp(inputBuffer)
					.png({
						compressionLevel: 6
					})
					.toBuffer();

			}

			// ==========================================
			// 8. AI ESRGAN
			// ==========================================

			console.log("[4K] Starting ESRGAN...");

			/*
			 * IMPORTANT:
			 *
			 * Don't convert Buffer to:
			 * data:image/png;base64,...
			 *
			 * Node UpscalerJS accepts Buffer directly.
			 */

			const enhancedData =
				await upscaler.upscale(aiBuffer, {

					// Prevent huge memory usage
					patchSize: 64,
					padding: 4

				});

			console.log("[4K] ESRGAN completed.");

			// ==========================================
			// 9. CONVERT RESULT TO BUFFER
			// ==========================================

			let enhancedBuffer;

			if (Buffer.isBuffer(enhancedData)) {

				enhancedBuffer = enhancedData;

			} else if (
				enhancedData &&
				typeof enhancedData === "object" &&
				enhancedData.data
			) {

				enhancedBuffer = Buffer.from(
					enhancedData.data
				);

			} else if (
				typeof enhancedData === "string"
			) {

				/*
				 * Some UpscalerJS versions may return
				 * base64/src output.
				 */

				if (
					enhancedData.startsWith("data:")
				) {

					const commaIndex =
						enhancedData.indexOf(",");

					if (commaIndex === -1) {
						throw new Error(
							"Invalid ESRGAN base64 output"
						);
					}

					const base64 =
						enhancedData.slice(
							commaIndex + 1
						);

					enhancedBuffer =
						Buffer.from(
							base64,
							"base64"
						);

				} else {

					throw new Error(
						"ESRGAN returned unsupported string output"
					);

				}

			} else {

				throw new Error(
					"ESRGAN returned invalid image data"
				);

			}

			if (
				!enhancedBuffer ||
				!enhancedBuffer.length
			) {
				throw new Error(
					"Enhanced image is empty"
				);
			}

			// ==========================================
			// 10. READ ENHANCED IMAGE
			// ==========================================

			const enhancedMeta =
				await sharp(enhancedBuffer)
					.metadata();

			let enhancedWidth =
				enhancedMeta.width;

			let enhancedHeight =
				enhancedMeta.height;

			if (
				!enhancedWidth ||
				!enhancedHeight
			) {
				throw new Error(
					"Could not read enhanced image dimensions"
				);
			}

			console.log(
				`[4K] ESRGAN output: ${enhancedWidth}x${enhancedHeight}`
			);

			// ==========================================
			// 11. TARGET 4K
			// ==========================================

			const TARGET_4K = 3840;

			let finalWidth = enhancedWidth;
			let finalHeight = enhancedHeight;

			/*
			 * Never make an already larger image smaller
			 * unless it exceeds MAX_OUTPUT.
			 */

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

			// If ESRGAN output is smaller than 4K,
			// resize to maximum 4K while preserving ratio.

			if (
				Math.max(
					finalWidth,
					finalHeight
				) < TARGET_4K
			) {

				const scale =
					TARGET_4K /
					Math.max(
						finalWidth,
						finalHeight
					);

				const possibleWidth =
					Math.round(
						finalWidth * scale
					);

				const possibleHeight =
					Math.round(
						finalHeight * scale
					);

				if (
					possibleWidth <= MAX_OUTPUT &&
					possibleHeight <= MAX_OUTPUT
				) {

					finalWidth =
						possibleWidth;

					finalHeight =
						possibleHeight;

				}

			}

			console.log(
				`[4K] Final: ${finalWidth}x${finalHeight}`
			);

			// ==========================================
			// 12. FINAL SHARPEN + JPEG
			// ==========================================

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

			// ==========================================
			// 13. TEMP DIRECTORY
			// ==========================================

			const tempDir =
				path.join(
					os.tmpdir(),
					"goat-4k"
				);

			await fs.ensureDir(tempDir);

			// ==========================================
			// 14. CREATE REAL JPG FILE
			// ==========================================

			tempFile =
				path.join(
					tempDir,
					`4k_${Date.now()}_${Math.random()
						.toString(36)
						.slice(2)}.jpg`
				);

			await fs.writeFile(
				tempFile,
				output
			);

			console.log(
				"[4K] Saved:",
				tempFile
			);

			// ==========================================
			// 15. SEND IMAGE
			// ==========================================

			await message.reply({

				body:
					`✅ AI 4K Enhanced\n\n` +
					`📐 Original: ${originalWidth}×${originalHeight}\n` +
					`🤖 Model: ESRGAN x8\n` +
					`✨ Output: ${finalWidth}×${finalHeight}`,

				attachment:
					fs.createReadStream(tempFile)

			});

			// ==========================================
			// 16. REMOVE PROCESSING MESSAGE
			// ==========================================

			try {

				if (
					processing &&
					processing.messageID &&
					typeof message.unsend === "function"
				) {

					await message.unsend(
						processing.messageID
					);

				}

			} catch (e) {
				console.log(
					"[4K] Could not remove processing message"
				);
			}

			// ==========================================
			// 17. CLEANUP
			// ==========================================

			setTimeout(() => {

				if (tempFile) {

					fs.remove(tempFile)
						.catch(() => {});

				}

			}, 15000);

		} catch (error) {

			console.error(
				"[4K ESRGAN ERROR]",
				error
			);

			// ==========================================
			// CLEAN TEMP FILE
			// ==========================================

			if (tempFile) {

				try {
					await fs.remove(tempFile);
				} catch (e) {}

			}

			// ==========================================
			// ERROR MESSAGE
			// ==========================================

			let errorMessage =
				error &&
				error.message
					? error.message
					: "Unknown error";

			// Don't send extremely long errors
			if (errorMessage.length > 300) {

				errorMessage =
					errorMessage.slice(0, 300) +
					"...";

			}

			return message.reply(
				getLang(
					"error",
					errorMessage
				)
			);

		}
	}
};