import * as Notifications from 'expo-notifications';

/**
 * Service for managing and testing notifications in the mobile app
 */
export const notificationService = {
  /**
   * Send a test local notification immediately
   */
  async sendTestNotification(): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Test Notification 📬',
        body: 'This is a test notification from ColdChains Mobile',
        sound: 'default',
        data: { type: 'TEST' },
      },
      trigger: null, // null = immediate
    });
  },

  /**
   * Simulate a weather alert notification
   */
  async sendWeatherAlertTest(riskLevel: 'Y' | 'O' | 'R' = 'Y'): Promise<void> {
    const riskColors = {
      Y: { emoji: '⚠️', level: 'Yellow', message: 'Caution advised on your route' },
      O: { emoji: '🟠', level: 'Orange', message: 'Moderate risk detected on your route' },
      R: { emoji: '🔴', level: 'Red', message: 'High risk! Consider alternate route' },
    };

    const alert = riskColors[riskLevel];

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${alert.emoji} Weather Alert - ${alert.level} Risk`,
        body: alert.message,
        sound: 'default',
        data: { type: 'WEATHER_ALERT', riskLevel },
      },
      trigger: null,
    });
  },

  /**
   * Simulate a route update notification
   */
  async sendRouteUpdateTest(): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🗺️ Route Update',
        body: 'You are approaching a high-risk weather zone',
        sound: 'default',
        data: { type: 'ROUTE_UPDATE' },
      },
      trigger: null,
    });
  },

  /**
   * Send a scheduled notification (for testing delays)
   */
  async sendDelayedNotification(seconds: number = 5): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Scheduled Notification',
        body: `This was scheduled ${seconds} seconds ago`,
        sound: 'default',
        data: { type: 'SCHEDULED_TEST' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
      },
    });
  },

  /**
   * Send multiple notifications in sequence
   */
  async sendNotificationBurst(): Promise<void> {
    const notifications = [
      { title: '1️⃣ First Alert', body: 'Weather conditions changing' },
      { title: '2️⃣ Second Alert', body: 'Approaching risk zone' },
      { title: '3️⃣ Third Alert', body: 'Risk level elevated' },
    ];

    for (let i = 0; i < notifications.length; i++) {
      setTimeout(async () => {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: notifications[i].title,
            body: notifications[i].body,
            sound: 'default',
            data: { type: 'BURST_TEST', index: i },
          },
          trigger: null,
        });
      }, i * 1000); // 1 second apart
    }
  },

  /**
   * Get notification permissions status
   */
  async checkPermissions(): Promise<string> {
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  },

  /**
   * Request notification permissions
   */
  async requestPermissions(): Promise<boolean> {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  },
};
