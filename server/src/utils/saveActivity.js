import { Activity } from "../models/activity.model.js";

// The work itself is already saved, so a problem with the log must not fail it
export const saveActivity = async (user, action, details) => {
    try {
        await Activity.create({ user: user._id, userName: user.name, action, ...details });
    } catch (error) {
        console.error("Activity was not saved:", error.message);
    }
};
