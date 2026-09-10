export type NotificationTemplate =
  | 'generic'
  | 'otp'
  | 'payment-success'
  | 'enrollment'
  | 'trainer-assigned'
  | 'slot-assigned'
  | 'session-reminder'
  | 'course-completed'
  | 'certificate'
  | 'new-course'
  | 'invitation';

export type EmailTemplateName = NotificationTemplate;

export type WhatsappTemplateName = Exclude<
  NotificationTemplate,
  'otp' | 'generic'
>;

export const EMAIL_TEMPLATE_FILE: Record<EmailTemplateName, string> = {
  generic: 'generic.html',
  otp: 'otp.html',
  'payment-success': 'payment-success.html',
  enrollment: 'enrollment.html',
  'trainer-assigned': 'trainer-assigned.html',
  'slot-assigned': 'slot-assigned.html',
  'session-reminder': 'session-reminder.html',
  'course-completed': 'course-completed.html',
  certificate: 'certificate.html',
  'new-course': 'new-course.html',
  invitation: 'invitation.html',
};

export const WHATSAPP_TEMPLATES: Record<WhatsappTemplateName, string> = {
  'payment-success':
    'Payment confirmed for {courseTitle} ({planName}) of {amount}. Access it from your dashboard anytime. {appName}',
  enrollment:
    'You are now enrolled in {courseTitle}. Start learning from your dashboard today. {appName}',
  'trainer-assigned':
    'Your trainer for {courseTitle} is {trainerName}. They will guide you through the course. {appName}',
  'slot-assigned':
    'You have been assigned to batch {batchName} ({slotTime}). Reach out for the live session link. {appName}',
  'session-reminder':
    'Reminder: "{sessionTitle}" for {courseTitle} starts at {sessionTime} on {sessionDate}. Join here: {meetingLink}',
  'course-completed':
    'Congratulations! You have completed {courseTitle}. Your certificate is on its way. {appName}',
  certificate:
    'Your certificate {certificateId} for {courseTitle} is ready. Verify it here: {verifyUrl}',
  'new-course':
    'New course alert: {courseTitle} is now live. Explore it here: {courseUrl}',
  invitation:
    'You are invited and enrolled in {courseTitle}. Log in at {portalUrl} to begin learning. {appName}',
};
