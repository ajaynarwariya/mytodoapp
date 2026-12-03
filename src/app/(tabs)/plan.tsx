import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FocusSection, HabitsSection, MoodSection, TasksSection } from '../../components/PlanSections';
import { Flame, ListChecks, Smile, Timer } from 'lucide-react-native';

import { Screen, Segmented, T } from '../../components/ui';

type Section = 'tasks' | 'habits' | 'focus' | 'mood';

export default function Plan() {
  const params = useLocalSearchParams<{ section?: Section }>();
  const [section, setSection] = useState<Section>(params.section ?? 'tasks');
  const [lastParam, setLastParam] = useState(params.section);
  if (params.section !== lastParam) {
    setLastParam(params.section);
    if (params.section) setSection(params.section);
  }

  return (
    <Screen sticky={1}>
      <T v="display" accessibilityRole="header">
        Plan
      </T>
      <Segmented<Section>
        options={[
          { label: 'Tasks', value: 'tasks', icon: (c) => <ListChecks color={c} size={20} strokeWidth={1.75} /> },
          { label: 'Habits', value: 'habits', icon: (c) => <Flame color={c} size={20} strokeWidth={1.75} /> },
          { label: 'Focus', value: 'focus', icon: (c) => <Timer color={c} size={20} strokeWidth={1.75} /> },
          { label: 'Mood', value: 'mood', icon: (c) => <Smile color={c} size={20} strokeWidth={1.75} /> },
        ]}
        value={section}
        onChange={setSection}
      />
      {section === 'tasks' ? <TasksSection /> : null}
      {section === 'habits' ? <HabitsSection /> : null}
      {section === 'focus' ? <FocusSection /> : null}
      {section === 'mood' ? <MoodSection /> : null}
    </Screen>
  );
}
