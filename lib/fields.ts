// Browser-side rules for the shop's forms. The server checks the same things again.
export const NAME = { required: true, minLength: 2, maxLength: 100, pattern: '.*\\S.*\\S.*', title: 'Enter your full name.' };
export const EMAIL = { required: true, maxLength: 200, pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', title: 'Enter an email address like name@example.com.' };
export const MOBILE = { required: true, maxLength: 16, pattern: '(\\+91[\\s\\-]?)?[6-9]\\d{4}[\\s\\-]?\\d{5}', title: 'Enter a 10-digit Indian mobile number.' };
export const PINCODE = { required: true, maxLength: 6, pattern: '[1-9]\\d{5}', title: 'Enter a 6-digit pincode.' };
/** For a required line of text that must not be only spaces. */
export const TEXT = { required: true, pattern: '.*\\S.*', title: 'Please fill in this field.' };
