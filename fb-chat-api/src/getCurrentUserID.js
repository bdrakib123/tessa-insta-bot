"use strict";

module.exports = (defaultFuncs, api, ctx) => {
  return () => ctx?.userID;
};
