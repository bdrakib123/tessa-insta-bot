const { existsSync, writeJsonSync, readJSONSync } = require("fs-extra");
const moment = require("moment-timezone");
const path = require("path");
const axios = require("axios");
const _ = require("lodash");
const { CustomError, TaskQueue, getType } = global.utils;

const optionsWriteJSON = {
	spaces: 2,
	EOL: "\n"
};

const taskQueue = new TaskQueue(function (task, callback) {
	if (getType(task) === "AsyncFunction") {
		task()
			.then(result => callback(null, result))
			.catch(err => callback(err));
	}
	else {
		try {
			const result = task();
			callback(null, result);
		}
		catch (err) {
			callback(err);
		}
	}
});


const { creatingUserData } = global.client.database;

function normalizeGender(gender) {
        if (typeof gender === "number") {
                if ([1, 3, 8].includes(gender)) return 1; // Female
                if ([2, 4, 9].includes(gender)) return 2; // Male
                return 0; // Unknown / neuter / mixed
        }

        if (typeof gender === "string") {
                const value = gender.trim().toUpperCase();

                if (["FEMALE", "FEMALE_SINGULAR", "FEMALE_SINGULAR_GUESS", "FEMALE_PLURAL"].includes(value))
                        return 1;

                if (["MALE", "MALE_SINGULAR", "MALE_SINGULAR_GUESS", "MALE_PLURAL"].includes(value))
                        return 2;

                const number = Number(value);

                if ([1, 3, 8].includes(number)) return 1;
                if ([2, 4, 9].includes(number)) return 2;
        }

        return 0;
}


module.exports = async function (databaseType, userModel, api, fakeGraphql) {
	let Users = [];
	const pathUsersData = path.join(__dirname, "..", "data/usersData.json");

	switch (databaseType) {
		case "mongodb":
                case "postgresql": {
                        // MongoDB-style flow for MongoDB + PostgreSQL
                        Users = (await userModel.find({}).lean())
                                .map(user => _.omit(user, ["_id", "__v"]));
                        break;
                }

                case "sqlite": {
			Users = (await userModel.findAll()).map(user => user.get({ plain: true }));
			break;
		}
		case "json": {
			if (!existsSync(pathUsersData))
				writeJsonSync(pathUsersData, [], optionsWriteJSON);
			Users = readJSONSync(pathUsersData);
			break;
		}
	}
	global.db.allUserData = Users;

	async function save(userID, userData, mode, path) {
		try {
			let index = _.findIndex(global.db.allUserData, { userID });
			if (index === -1 && mode === "update") {
				try {
					await create_(userID);
					index = _.findIndex(global.db.allUserData, { userID });
				}
				catch (err) {
					throw new CustomError({
						name: "USER_NOT_FOUND",
						message: `Can't find user with userID: ${userID} in database`
					});
				}
			}


			switch (mode) {
				case "create": {
					switch (databaseType) {
						case "mongodb":
            case "postgresql":
						case "sqlite": {
							let dataCreated = await userModel.create(userData);
							dataCreated = databaseType === "mongodb" ?
								_.omit(dataCreated._doc, ["_id", "__v"]) :
								dataCreated.get({ plain: true });
							global.db.allUserData.push(dataCreated);
							return _.cloneDeep(dataCreated);
						}
						case "json": {
							const timeCreate = moment.tz().format();
							userData.createdAt = timeCreate;
							userData.updatedAt = timeCreate;
							global.db.allUserData.push(userData);
							writeJsonSync(pathUsersData, global.db.allUserData, optionsWriteJSON);
							return _.cloneDeep(userData);
						}
						default: {
							break;
						}
					}
					break;
				}
				case "update": {
					const oldUserData = global.db.allUserData[index];
					const dataWillChange = {};

					if (Array.isArray(path) && Array.isArray(userData)) {
						path.forEach((p, index) => {
							const key = p.split(".")[0];
							dataWillChange[key] = oldUserData[key];
							_.set(dataWillChange, p, userData[index]);
						});
					}
					else
						if (path && typeof path === "string" || Array.isArray(path)) {
							const key = Array.isArray(path) ? path[0] : path.split(".")[0];
							dataWillChange[key] = oldUserData[key];
							_.set(dataWillChange, path, userData);
						}
						else
							for (const key in userData)
								dataWillChange[key] = userData[key];

					switch (databaseType) {
						case "mongodb":
            case "postgresql": {
                                                    if (Object.prototype.hasOwnProperty.call(dataWillChange, "gender")) {
                                                            dataWillChange.gender = normalizeGender(dataWillChange.gender);
                                                    }

							let dataUpdated = await userModel.findOneAndUpdate({ userID }, dataWillChange, { returnDocument: 'after' });
							dataUpdated = _.omit(dataUpdated._doc, ["_id", "__v"]);
							global.db.allUserData[index] = dataUpdated;
							return _.cloneDeep(dataUpdated);
						}
						case "sqlite": {
							const user = await userModel.findOne({ where: { userID } });
							const dataUpdated = (await user.update(dataWillChange)).get({ plain: true });
							global.db.allUserData[index] = dataUpdated;
							return _.cloneDeep(dataUpdated);
						}
						case "json": {
							dataWillChange.updatedAt = moment.tz().format();
							global.db.allUserData[index] = {
								...oldUserData,
								...dataWillChange
							};
							writeJsonSync(pathUsersData, global.db.allUserData, optionsWriteJSON);
							return _.cloneDeep(global.db.allUserData[index]);
						}
					}
					break;
				}
				case "remove": {
					if (index != -1) {
						switch (databaseType) {
							case "mongodb":
            case "postgresql":
								await userModel.deleteOne({ userID });
								break;
							case "sqlite":
								await userModel.destroy({ where: { userID } });
								break;
							case "json":
								writeJsonSync(
									pathUsersData,
									global.db.allUserData.filter((_, itemIndex) => itemIndex !== index),
									optionsWriteJSON
								);
								break;
						}
						global.db.allUserData.splice(index, 1);
					}
					break;
				}
				default: {
					break;
				}
			}
			return null;
		}
		catch (err) {
			throw err;
		}
	}

	function getNameInDB(userID) {
		const userData = global.db.allUserData.find(u => u.userID == userID);
		if (userData)
			return userData.name;
		else
			return null;
	}

    async function getName(userID, checkData = true) {
            if (isNaN(userID)) {
                    throw new CustomError({
                            name: "INVALID_USER_ID",
                            message: `The first argument (userID) must be a number, not ${typeof userID}`
                    });
            }

            userID = String(userID);

            const cachedName = getNameInDB(userID);
            if (cachedName)
                    return cachedName;

            try {
                    if (api && typeof api.getUserInfo === "function") {
                            const info = await api.getUserInfo(userID);
                            const user = info?.[userID];

                            if (user?.name) {
                                    try {
                                            await save(userID, { name: user.name }, "update");
                                    }
                                    catch {}

                                    return user.name;
                            }
                    }
            }
            catch (error) {}

            return getNameInDB(userID);
    }

	async function getAvatarUrl(userID) {
		if (isNaN(userID)) {
			throw new CustomError({
				name: "INVALID_USER_ID",
				message: `The first argument (userID) must be a number, not ${typeof userID}`
			});
		}
		try {
			const user = await axios.post(`https://www.facebook.com/api/graphql/`, null, {
				params: {
					doc_id: "5341536295888250",
					variables: JSON.stringify({ height: 500, scale: 1, userID, width: 500 })
				}
			});
			return user.data.data.profile.profile_picture.uri;
		}
		catch (err) {
			return "https://i.ibb.co/bBSpr5v/143086968-2856368904622192-1959732218791162458-n.png";
		}
	}

	async function create_(userID, userInfo) {
        const findInCreatingData = creatingUserData.find(u => u.userID == userID);
        if (findInCreatingData)
                return findInCreatingData.promise;

        const queue = new Promise(async function (resolve_, reject_) {
                try {
                        userID = String(userID);

                        // Check memory cache first
                        const existingUser = global.db.allUserData.find(
                                u => String(u.userID) === userID
                        );

                        if (existingUser) {
                                resolve_(_.cloneDeep(existingUser));
                                return;
                        }

                        if (isNaN(userID)) {
                                throw new CustomError({
                                        name: "INVALID_USER_ID",
                                        message: `The first argument (userID) must be a number, not ${typeof userID}`
                                });
                        }

                        /*
                         * MongoDB may already contain this user while
                         * global.db.allUserData is temporarily out of sync.
                         */
                        if (databaseType === "mongodb") {
                                const existingMongoUser =
                                        await userModel.findOne({ userID });

                                if (existingMongoUser) {
                                        const existingData = _.omit(
                                                existingMongoUser._doc,
                                                ["_id", "__v"]
                                        );

                                        const cacheIndex =
                                                global.db.allUserData.findIndex(
                                                        u => String(u.userID) === userID
                                                );

                                        if (cacheIndex === -1) {
                                                global.db.allUserData.push(existingData);
                                        }

                                        resolve_(_.cloneDeep(existingData));
                                        return;
                                }
                        }

                        userInfo =
                                userInfo ||
                                (await api.getUserInfo(userID))[userID];

                        if (!userInfo) {
                                throw new CustomError({
                                        name: "USER_INFO_NOT_FOUND",
                                        message: `Can't get Facebook information for userID: ${userID}`
                                });
                        }

                        let userData = {
                                userID,
                                name: userInfo.name,
                                gender: normalizeGender(userInfo.gender),
                                vanity: userInfo.vanity,
                                exp: 0,
                                money: 0,
                                banned: {},
                                settings: {},
                                data: {}
                        };

                        try {
                                userData = await save(
                                        userID,
                                        userData,
                                        "create"
                                );
                        }
                        catch (err) {
                                /*
                                 * Race-condition protection:
                                 * another request may have created this user
                                 * between findOne() and create().
                                 */
                                if (
                                        databaseType === "mongodb" &&
                                        err?.code === 11000
                                ) {
                                        const duplicateUser =
                                                await userModel.findOne({ userID });

                                        if (duplicateUser) {
                                                const duplicateData = _.omit(
                                                        duplicateUser._doc,
                                                        ["_id", "__v"]
                                                );

                                                const cacheIndex =
                                                        global.db.allUserData.findIndex(
                                                                u => String(u.userID) === userID
                                                        );

                                                if (cacheIndex === -1) {
                                                        global.db.allUserData.push(
                                                                duplicateData
                                                        );
                                                }

                                                resolve_(
                                                        _.cloneDeep(duplicateData)
                                                );
                                                return;
                                        }
                                }

                                throw err;
                        }

                        resolve_(_.cloneDeep(userData));
                }
                catch (err) {
                        reject_(err);
                }
                finally {
                        const index = creatingUserData.findIndex(
                                u => String(u.userID) === String(userID)
                        );

                        if (index !== -1)
                                creatingUserData.splice(index, 1);
                }
        });

        creatingUserData.push({
                userID,
                promise: queue
        });

        return queue;
}

async function create(userID, userInfo) {
		return new Promise(function (resolve, reject) {
			taskQueue.push(function () {
				create_(userID, userInfo)
					.then(resolve)
					.catch(reject);
			});
		});
	}


	async function refreshInfo(userID, updateInfoUser) {
	    return new Promise(function (resolve, reject) {
	        taskQueue.push(async function () {
	            try {
	                if (isNaN(userID)) {
	                    throw new CustomError({
	                        name: "INVALID_USER_ID",
	                        message:
	                            `The first argument (userID) must be a number, not ${typeof userID}`
	                    });
	                }

	                userID = String(userID);

	                const infoUser = await get_(userID);

	                updateInfoUser =
	                    updateInfoUser ||
	                    (await api.getUserInfo(userID))[userID];

	                if (!updateInfoUser) {
	                    throw new CustomError({
	                        name: "USER_INFO_NOT_FOUND",
	                        message:
	                            `Could not fetch Facebook information for user ${userID}`
	                    });
	                }

	                const userData = {
	                    ...infoUser,

	                    name:
	                        updateInfoUser.name ||
	                        infoUser.name,

	                    vanity:
	                        updateInfoUser.vanity ??
	                        infoUser.vanity,

	                    gender:
	                        normalizeGender(
	                            updateInfoUser.gender
	                        )
	                };

	                const savedData = await save(
	                    userID,
	                    userData,
	                    "update"
	                );

	                resolve(
	                    _.cloneDeep(savedData)
	                );

	            } catch (err) {
	                reject(err);
	            }
	        });
	    });
	}

	function getAll(path, defaultValue, query) {
		return new Promise((resolve, reject) => {
			taskQueue.push(function () {
				try {
					let dataReturn = _.cloneDeep(global.db.allUserData);

					if (query)
						if (typeof query !== "string")
							throw new CustomError({
								name: "INVALID_QUERY",
								message: `The third argument (query) must be a string, not ${typeof query}`
							});
						else
							dataReturn = dataReturn.map(uData => fakeGraphql(query, uData));

					if (path)
						if (!["string", "object"].includes(typeof path))
							throw new CustomError({
								name: "INVALID_PATH",
								message: `The first argument (path) must be a string or object, not ${typeof path}`
							});
						else
							if (typeof path === "string")
								return resolve(dataReturn.map(uData => _.get(uData, path, defaultValue)));
							else
								return resolve(dataReturn.map(uData => _.times(path.length, i => _.get(uData, path[i], defaultValue[i]))));

					return resolve(dataReturn);
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function get_(userID, path, defaultValue, query) {
		if (isNaN(userID)) {
			throw new CustomError({
				name: "INVALID_USER_ID",
				message: `The first argument (userID) must be a number, not ${typeof userID}`
			});
		}
		let userData;

		const index = global.db.allUserData.findIndex(u => u.userID == userID);
		if (index === -1)
			userData = await create_(userID);
		else
			userData = global.db.allUserData[index];

		if (query)
			if (typeof query !== "string")
				throw new CustomError({
					name: "INVALID_QUERY",
					message: `The fourth argument (query) must be a string, not ${typeof query}`
				});

			else
				userData = fakeGraphql(query, userData);

		if (path)
			if (!["string", "array"].includes(typeof path))
				throw new CustomError({
					name: "INVALID_PATH",
					message: `The second argument (path) must be a string or array, not ${typeof path}`
				});
			else
				if (typeof path === "string")
					return _.cloneDeep(_.get(userData, path, defaultValue));
				else
					return _.cloneDeep(_.times(path.length, i => _.get(userData, path[i], defaultValue[i])));

		return _.cloneDeep(userData);
	}

	async function get(userID, path, defaultValue, query) {
		return new Promise((resolve, reject) => {
			taskQueue.push(function () {
				get_(userID, path, defaultValue, query)
					.then(resolve)
					.catch(reject);
			});
		});
	}

	async function set(userID, updateData, path, query) {
		return new Promise((resolve, reject) => {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not ${typeof userID}`
						});
					}

					if (!path && (typeof updateData != "object" || typeof updateData == "object" && Array.isArray(updateData)))
						throw new CustomError({
							name: "INVALID_UPDATE_DATA",
							message: `The second argument (updateData) must be an object, not ${typeof updateData}`
						});

					const userData = await save(userID, updateData, "update", path);
					if (query)
						if (typeof query !== "string")
							throw new CustomError({
								name: "INVALID_QUERY",
								message: `The fourth argument (query) must be a string, not ${typeof query}`
							});
						else
							return resolve(_.cloneDeep(fakeGraphql(query, userData)));

					return resolve(_.cloneDeep(userData));
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function deleteKey(userID, path, query) {
		return new Promise(async function (resolve, reject) {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not a ${typeof userID}`
						});
					}
					if (typeof path !== "string")
						throw new CustomError({
							name: "INVALID_PATH",
							message: `The second argument (path) must be a string, not a ${typeof path}`
						});
					const spitPath = path.split(".");
					if (spitPath.length == 1)
						throw new CustomError({
							name: "INVALID_PATH",
							message: `Can't delete key "${path}" because it's a root key`
						});
					const parent = spitPath.slice(0, spitPath.length - 1).join(".");
					const parentData = await get_(userID, parent);
					if (!parentData)
						throw new CustomError({
							name: "INVALID_PATH",
							message: `Can't find key "${parent}" in user with userID: ${userID}`
						});

					_.unset(parentData, spitPath[spitPath.length - 1]);
					const setData = await save(userID, parentData, "update", parent);
					if (query)
						if (typeof query !== "string")
							throw new CustomError({
								name: "INVALID_QUERY",
								message: `The fourth argument (query) must be a string, not a ${typeof query}`
							});
						else
							return resolve(_.cloneDeep(fakeGraphql(query, setData)));
					return resolve(_.cloneDeep(setData));
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function getMoney(userID) {
		return new Promise((resolve, reject) => {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not ${typeof userID}`
						});
					}
					const money = await get_(userID, "money");
					resolve(money);
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function addMoney(userID, money, query) {
		return new Promise((resolve, reject) => {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not ${typeof userID}`
						});
					}
					if (isNaN(money)) {
						throw new CustomError({
							name: "INVALID_MONEY",
							message: `The second argument (money) must be a number, not ${typeof money}`
						});
					}
					if (!global.db.allUserData.some(u => u.userID == userID))
						await create_(userID);
					const currentMoney = await get_(userID, "money");
					const newMoney = currentMoney + money;
					const userData = await save(userID, newMoney, "update", "money");
					if (query)
						if (typeof query !== "string")
							throw new CustomError({
								name: "INVALID_QUERY",
								message: `The third argument (query) must be a string, not ${typeof query}`
							});
						else
							return resolve(_.cloneDeep(fakeGraphql(query, userData)));

					return resolve(_.cloneDeep(userData));
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function subtractMoney(userID, money, query) {
		return new Promise((resolve, reject) => {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not ${typeof userID}`
						});
					}
					if (isNaN(money)) {
						throw new CustomError({
							name: "INVALID_MONEY",
							message: `The second argument (money) must be a number, not ${typeof money}`
						});
					}
					if (!global.db.allUserData.some(u => u.userID == userID))
						await create_(userID);
					const currentMoney = await get_(userID, "money");
					const newMoney = currentMoney - money;
					const userData = await save(userID, newMoney, "update", "money");
					if (query)
						if (typeof query !== "string")
							throw new CustomError({
								name: "INVALID_QUERY",
								message: `The third argument (query) must be a string, not ${typeof query}`
							});
						else
							return resolve(_.cloneDeep(fakeGraphql(query, userData)));
					return resolve(_.cloneDeep(userData));
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	async function remove(userID) {
		return new Promise((resolve, reject) => {
			taskQueue.push(async function () {
				try {
					if (isNaN(userID)) {
						throw new CustomError({
							name: "INVALID_USER_ID",
							message: `The first argument (userID) must be a number, not ${typeof userID}`
						});
					}
					await save(userID, { userID }, "remove");
					return resolve(true);
				}
				catch (err) {
					reject(err);
				}
			});
		});
	}

	return {
	        save,
		existsSync: function existsSync(userID) {
			return global.db.allUserData.some(u => u.userID == userID);
		},
		getName,
		getNameInDB,
		getAvatarUrl,
		create,
		refreshInfo,
		getAll,
		get,
		set,
		deleteKey,
		getMoney,
		addMoney,
		subtractMoney,
		remove
	};
};
