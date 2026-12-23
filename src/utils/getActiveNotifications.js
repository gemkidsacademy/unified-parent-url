import { centerNow } from "./centerTime.js";

// Notifications whose dates (YYYY-MM-DD) include today at the centre.
export const getActiveNotifications = (notifications, timeZone, now) => {
  const today = centerNow(timeZone, now).date;

  return notifications.filter(
    (notification) =>
      notification.active &&
      notification.startDate <= today &&
      today <= notification.endDate
  );
};
