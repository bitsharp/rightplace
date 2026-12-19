import { useTranslation } from 'react-i18next';

import { SearchField } from '@/components/ui/SearchField';
import { TourAnchor } from '@/features/tour/components/TourAnchor';

type Props = { text: string; onChangeText: (text: string) => void };

// Search people by @tag: on the venue grid and on the People screen.
export function PeopleSearchField({ text, onChangeText }: Props) {
  const { t } = useTranslation('friends');
  return (
    <TourAnchor id="friends.search">
      <SearchField
        label={t('searchLabel')}
        prefix="handle"
        placeholder={t('searchPlaceholder')}
        value={text}
        onChangeText={onChangeText}
      />
    </TourAnchor>
  );
}
