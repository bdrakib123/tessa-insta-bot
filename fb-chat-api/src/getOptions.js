"use strict";

module.exports = (defaultFuncs, api, ctx) => {
  return (str) => ctx?.globalOptions?.[str];
};
