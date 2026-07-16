"use strict";

module.exports = (defaultFuncs, api, ctx) => {
  return function getRegion() {
    return ctx?.region;
  };
};
