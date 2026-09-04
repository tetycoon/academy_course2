import { registerDecorator, ValidationOptions, isURL } from 'class-validator';

/**
 * Accepts either a real URL (hosted media, e.g. YouTube) or the exact
 * origin-relative path the disk-upload endpoint returns for that kind
 * (e.g. `/uploads/videos/<filename>`). Recorded-video and material playback
 * gate access by recognizing that relative-path shape — storing an absolute
 * URL for locally-uploaded media would bypass that check.
 */
export function IsMediaUrl(localPathPrefix: string, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isMediaUrl',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          if (new RegExp(`^${localPathPrefix}[A-Za-z0-9._-]+$`).test(value)) return true;
          return isURL(value, { require_tld: false });
        },
        defaultMessage() {
          return `${propertyName} must be a URL address or an uploaded file reference`;
        },
      },
    });
  };
}
