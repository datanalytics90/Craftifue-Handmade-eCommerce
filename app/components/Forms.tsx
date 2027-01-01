'use client';
import { validateContact, validateCustom } from '@/lib/validate';
import Form, { type Field } from './Form';

const who: Field[] = [
  { name: 'name', label: 'Full name', auto: 'name' },
  { name: 'email', label: 'Email', type: 'email', auto: 'email' },
  { name: 'phone', label: 'Mobile number', type: 'tel', auto: 'tel-national' },
];
const sent = <><h2>Received</h2><p>Your message has been saved for our team.</p></>;
const post = (kind: string) => async (values: Record<string, string>) =>
  (await fetch('/api/message', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, values }) })).ok;

export const CustomForm = () => (
  <Form submit="Send request" send={post('custom')} validate={validateCustom} done={sent} consent="You may contact me about this request."
    fields={[...who,
      { name: 'productType', label: 'What would you like made?' },
      { name: 'details', label: 'Describe your idea', area: true },
      { name: 'dimensions', label: 'Size', optional: true },
      { name: 'colour', label: 'Colours or material', optional: true },
      { name: 'budget', label: 'Budget in ₹', type: 'number', optional: true },
      { name: 'date', label: 'Needed by', type: 'date', optional: true },
    ]} />
);

export const ContactForm = () => (
  <Form submit="Send message" send={post('contact')} validate={validateContact} done={sent} consent="You may reply to me by email."
    fields={[who[0], who[1], { name: 'message', label: 'Message', area: true }]} />
);
