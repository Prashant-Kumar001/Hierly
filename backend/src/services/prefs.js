// Users opt out per channel; missing preference means "on"
export const wants = (user, key) => user?.preferences?.[key] !== false;
