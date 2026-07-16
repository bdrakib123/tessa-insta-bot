"use strict";

module.exports = function () {
  return function getEmojiUrl(c, size, pixelRatio = "1.0") {
    const codePointHex = c.codePointAt(0).toString(16);
    
    const ending = `${pixelRatio}/${size}/${codePointHex}.png`;
    
    let base = 317426846;
    for (let i = 0; i < ending.length; i++) {
      base = (((base << 5) - base) + ending.charCodeAt(i)) | 0;
    }

    const hashed = ((base & 255) >>> 0).toString(16);
    
    return `https://static.xx.fbcdn.net/images/emoji.php/v8/z${hashed}/${ending}`;
  };
};
