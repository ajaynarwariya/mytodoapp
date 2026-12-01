import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FocusSection, HabitsSection, MoodSection, TasksSection } from '../../components/PlanSections';
import { Chips, Screen, T } from '../../components/ui';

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
    <Screen>
      <T v="display" accessibilityRole="header">
        Plan
      </T>
      <Chips<Section>
        options={[
          { label: 'Tasks', value: 'tasks' },
          { label: 'Habits', value: 'habits' },
          { label: 'Focus', value: 'focus' },
          { label: 'Mood', value: 'mood' },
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
