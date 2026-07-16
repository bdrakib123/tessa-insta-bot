"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function addExternalModule(moduleObj) {
    const moduleType = utils.getType(moduleObj);
    
    if (moduleType !== "Object") {
      throw new Error(`moduleObj must be an object, not ${moduleType}!`);
    }
    
    Object.keys(moduleObj).forEach((apiName) => {
      const functionType = utils.getType(moduleObj[apiName]);

      if (functionType === "Function") {
        api[apiName] = moduleObj[apiName](defaultFuncs, api, ctx);
      } else {
        throw new Error(
          `Item "${apiName}" in moduleObj must be a function, not ${functionType}!`
        );
      }
    });
  };
};
