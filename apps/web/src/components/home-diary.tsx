'use client';

import { useRouter } from 'next/navigation';
import { TimePicker } from './time-picker';

/** The home page starts with the real diary: choosing a time is the first step of booking. */
export function HomeDiary() {
  const router = useRouter();
  return <TimePicker onSelect={(slot, day) => router.push(`/book?day=${day}&slot=${slot.id}`)} />;
}
