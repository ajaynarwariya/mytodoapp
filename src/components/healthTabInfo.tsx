import { Droplet, Footprints, Moon, Pill, Scale, Smile, Stethoscope, Utensils, type LucideIcon } from 'lucide-react-native';

import type { HealthTab } from '../lib/healthTabs';

/** Name, icon and a one-line description for each Health section. */
export const HEALTH_TAB_INFO: Record<HealthTab, { label: string; Icon: LucideIcon; about: string }> = {
  water: { label: 'Water', Icon: Droplet, about: 'Glasses and reminders' },
  medicine: { label: 'Medicine', Icon: Pill, about: 'Doses and refills' },
  meals: { label: 'Meals', Icon: Utensils, about: 'Meal-time reminders' },
  steps: { label: 'Steps', Icon: Footprints, about: 'Steps and stand-up nudges' },
  weight: { label: 'Weight', Icon: Scale, about: 'Weigh-ins and BMI' },
  doctor: { label: 'Doctor', Icon: Stethoscope, about: 'Appointments and notes' },
  sleep: { label: 'Sleep', Icon: Moon, about: 'Nights, weeks and months' },
  mood: { label: 'Mood', Icon: Smile, about: 'Mood and breathing' },
};
