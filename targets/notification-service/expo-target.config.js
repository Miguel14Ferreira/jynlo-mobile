/** Shows the sender's profile photo on iPhone message notifications (like WhatsApp). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'notification-service',
  name: 'JynloNotificationService',
  bundleIdentifier: '.notification-service',
  deploymentTarget: '16.4',
  frameworks: ['UserNotifications'],
});
