import { describe, expect, it } from 'vitest';
import { isSwitch, SETTING_DEFAULTS, SETTING_FIELDS, SETTING_TABS } from '../lib/settings';

describe('admin settings', () => {
  it('shows every field in exactly one tab', () => {
    expect(SETTING_TABS.flatMap(([, keys]) => keys).sort()).toEqual(SETTING_FIELDS.map(([k]) => k as string).sort());
  });
  it('keeps WhatsApp off until switched on, and treats on/off fields as switches', () => {
    expect(SETTING_DEFAULTS.whatsappEnabled).toBe('false');
    expect(['whatsappEnabled', 'goldFreeShipping', 'taxInclusive', 'shippingFee'].map(isSwitch)).toEqual([true, true, true, false]);
  });
});
