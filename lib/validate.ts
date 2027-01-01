export type Errors = Record<string, string>;
type Values = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[6-9]\d{9}$/;

function check(values: Values, rules: Record<string, [RegExp, string]>): Errors {
  const errors: Errors = {};
  for (const [field, [pattern, message]] of Object.entries(rules)) {
    if (!pattern.test((values[field] ?? '').trim())) errors[field] = message;
  }
  return errors;
}

const person: Record<string, [RegExp, string]> = {
  name: [/\S{1}.+/, 'Enter your full name.'],
  email: [EMAIL, 'Enter an email address like name@example.com.'],
  phone: [PHONE, 'Enter a 10-digit Indian mobile number.'],
  consent: [/^on$/, 'Tick the box to continue.'],
};

export const validateCheckout = (v: Values) => check(v, {
  ...person,
  line1: [/\S+/, 'Enter your address.'],
  city: [/\S+/, 'Enter your city.'],
  state: [/\S+/, 'Enter your state.'],
  pin: [/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code.'],
});

export const validateCustom = (v: Values) => check(v, {
  ...person,
  productType: [/\S+/, 'Tell us what you want made.'],
  details: [/[\s\S]{10,}/, 'Describe your idea in at least 10 characters.'],
});

export const validateContact = (v: Values) => check(v, {
  name: person.name, email: person.email, consent: person.consent,
  message: [/[\s\S]{10,}/, 'Write at least 10 characters.'],
});
