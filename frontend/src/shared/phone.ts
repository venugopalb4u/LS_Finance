// Phone-only features of the Android app: fingerprint (or screen-lock) lock and a daily reminder.
// On the website none of these exist; every function then does nothing.
import { Capacitor } from '@capacitor/core';
import { api } from './api';

export const onPhone = Capacitor.isNativePlatform();
const LOCK = 'lsf_lock';
const REMIND = 'lsf_remind';

export const lockOn = () => onPhone && localStorage.getItem(LOCK) === '1';
export const remindersOn = () => onPhone && localStorage.getItem(REMIND) === '1';

/** True when the phone has a fingerprint, face or screen lock set up. */
export async function canLock(): Promise<boolean> {
  if (!onPhone) return false;
  const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
  const info = await BiometricAuth.checkBiometry();
  return info.isAvailable || info.deviceIsSecure;
}

/** Asks the phone to check the person. Returns false when they cancel or fail. */
export async function unlock(reason: string): Promise<boolean> {
  const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
  try {
    await BiometricAuth.authenticate({ reason, allowDeviceCredential: true, androidTitle: 'LS Finance', cancelTitle: 'Cancel' });
    return true;
  } catch {
    return false;
  }
}

export async function setLock(on: boolean): Promise<boolean> {
  if (on && !(await unlock('Turn on the app lock'))) return false;
  localStorage.setItem(LOCK, on ? '1' : '0');
  return true;
}

const REMINDER_ID = 9001;

/** A notification every day at 9 am, saying how many things need attention (counted when the app was last opened). */
export async function refreshReminder(text: (count: number) => string) {
  if (!remindersOn()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
  const items = await api<unknown[]>('/attention').catch(() => []);
  if (!items.length) return;
  await LocalNotifications.schedule({ notifications: [{ id: REMINDER_ID, title: 'LS Finance', body: text(items.length), schedule: { on: { hour: 9, minute: 0 }, allowWhileIdle: true } }] });
}

export async function setReminders(on: boolean, text: (count: number) => string): Promise<boolean> {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if (on) {
    const asked = await LocalNotifications.requestPermissions();
    if (asked.display !== 'granted') return false;
    localStorage.setItem(REMIND, '1');
    await refreshReminder(text);
  } else {
    localStorage.setItem(REMIND, '0');
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
  }
  return true;
}
