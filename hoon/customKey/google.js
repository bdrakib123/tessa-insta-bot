module.exports = {
  API_KEY: String(process.env.GOOGLE_API_KEY || "").trim(),
  CX: String(process.env.GOOGLE_CX || "").trim()
};
